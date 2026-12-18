const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectDB = require('../config/db');
const Medicine = require('../models/Medicine');
const Sale = require('../models/Sale');
const StockAdjustment = require('../models/StockAdjustment');

let baseUrl = process.env.TEST_API_URL || 'http://localhost:5000/api';

const resolveBaseUrl = async () => {
  if (process.env.TEST_API_URL) return process.env.TEST_API_URL;
  const candidates = [
    'http://localhost:5000/api',
    'http://127.0.0.1:5000/api',
    'http://[::1]:5000/api',
  ];
  for (const candidate of candidates) {
    try {
      const res = await fetch(`${candidate}/health`);
      if (res.ok) return candidate;
    } catch {
      // Try next candidate
    }
  }
  return candidates[0];
};

const apiRequest = async (endpoint, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, data: json };
};

describe('Pharmacy POS End-to-End API Suite', () => {
  let token = '';
  let supplierId = '';
  let createdMedicineId = '';
  let createdSaleId = '';

  before(async () => {
    await connectDB();
    baseUrl = await resolveBaseUrl();

    const email = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@pharmacy.com').toLowerCase();
    const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    assert.equal(loginRes.status, 200, `Admin login failed: ${JSON.stringify(loginRes.data)}`);
    assert.ok(loginRes.data?.token, 'Expected JWT token on login');
    token = loginRes.data.token;

    const supRes = await apiRequest('/suppliers?page=1&limit=1', { token });
    assert.equal(supRes.status, 200);
    supplierId = supRes.data?.data?.[0]?._id;
    assert.ok(supplierId, 'Expected at least 1 supplier in database');
  });

  after(async () => {
    try {
      if (createdSaleId) {
        await Sale.deleteOne({ _id: createdSaleId });
      }
      if (createdMedicineId) {
        await StockAdjustment.deleteMany({ medicineId: createdMedicineId });
        await Medicine.deleteOne({ _id: createdMedicineId });
      }
      if (token) {
        await apiRequest('/sales/sync-counter', { method: 'POST', token });
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  it('enforces security headers, NoSQL sanitization, and auth protection', async () => {
    const health = await apiRequest('/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.ok(health.headers.get('ratelimit-limit'));
    assert.equal(health.headers.get('x-powered-by'), null);

    const nosql = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: { $ne: '' }, password: 'bad' },
    });
    assert.ok([400, 401].includes(nosql.status));

    const unauth = await apiRequest('/medicines');
    assert.equal(unauth.status, 401);
  });

  it('verifies authenticated profile via /auth/me', async () => {
    const me = await apiRequest('/auth/me', { token });
    assert.equal(me.status, 200);
    assert.equal(me.data.role, 'admin');
  });

  it('supports Medicine CRUD, genericSalt search, FEFO sorting, and Stock Adjustment Log', async () => {
    const uniqueSuffix = Date.now();
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 180);

    const createRes = await apiRequest('/medicines', {
      method: 'POST',
      token,
      body: {
        name: `Test Cefixime ${uniqueSuffix}`,
        genericSalt: `TestSalt-${uniqueSuffix} 200mg`,
        category: 'Antibiotics',
        batchNumber: `TST-${uniqueSuffix}`,
        supplier: supplierId,
        purchasePrice: 70,
        price: 100,
        mrp: 110,
        quantity: 20,
        reorderLevel: 5,
        gstRate: 12,
        hsnCode: '30042099',
        rackLocation: 'Z-99',
        manufacturer: 'Test Pharma',
        scheduleType: 'H',
        expiryDate: expiryDate.toISOString().split('T')[0],
      },
    });

    assert.equal(createRes.status, 201, `Create medicine failed: ${JSON.stringify(createRes.data)}`);
    createdMedicineId = createRes.data._id;
    assert.equal(createRes.data.genericSalt, `TestSalt-${uniqueSuffix} 200mg`);
    assert.equal(createRes.data.purchasePrice, 70);

    const searchRes = await apiRequest(
      `/medicines?search=${encodeURIComponent(`TestSalt-${uniqueSuffix}`)}&sort=fefo&page=1&limit=5`,
      { token }
    );
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data?.data?.length, 1);
    assert.equal(searchRes.data.data[0]._id, createdMedicineId);

    const adjRes = await apiRequest(`/medicines/${createdMedicineId}/adjust-stock`, {
      method: 'POST',
      token,
      body: { type: 'damage', quantity: 2, reason: 'Integration test breakage' },
    });
    assert.equal(adjRes.status, 201);
    assert.equal(adjRes.data.medicine.quantity, 18);
    assert.equal(adjRes.data.adjustment.delta, -2);

    const logsRes = await apiRequest(`/medicines/${createdMedicineId}/adjustments`, { token });
    assert.equal(logsRes.status, 200);
    assert.equal(logsRes.data.length, 1);
    assert.equal(logsRes.data[0].reason, 'Integration test breakage');
  });

  it('processes POS checkout, partial return, and safe cancellation without double stock restore', async () => {
    assert.ok(createdMedicineId, 'Medicine must exist from prior step');

    // 4 units * 100 + 12% GST (48) = 448; stock 18 -> 14
    const saleRes = await apiRequest('/sales', {
      method: 'POST',
      token,
      body: {
        items: [{ medicineId: createdMedicineId, quantity: 4 }],
        paymentMethod: 'cash',
        discount: 0,
        customerName: 'Integration Test Patient',
        doctorName: 'Dr. Test Sharma',
        prescriptionNumber: 'RX-TEST-01',
      },
    });
    assert.equal(saleRes.status, 201, `Create sale failed: ${JSON.stringify(saleRes.data)}`);
    createdSaleId = saleRes.data._id;
    assert.equal(saleRes.data.totalAmount, 448);
    assert.equal(saleRes.data.doctorName, 'Dr. Test Sharma');

    const medAfterSale = await apiRequest(`/medicines/${createdMedicineId}`, { token });
    assert.equal(medAfterSale.data.quantity, 14);

    // Partial return 1 unit: refund 112 (100 + 12 GST), net total 336, stock 14 -> 15
    const returnRes = await apiRequest(`/sales/${createdSaleId}/return`, {
      method: 'PUT',
      token,
      body: {
        items: [{ medicineId: createdMedicineId, quantity: 1 }],
        reason: 'Partial strip return test',
      },
    });
    assert.equal(returnRes.status, 200, `Partial return failed: ${JSON.stringify(returnRes.data)}`);
    assert.equal(returnRes.data.refundedAmount, 112);
    assert.equal(returnRes.data.totalAmount, 336);
    assert.equal(returnRes.data.status, 'completed');

    const medAfterReturn = await apiRequest(`/medicines/${createdMedicineId}`, { token });
    assert.equal(medAfterReturn.data.quantity, 15);

    // Partial-return bill cannot be cancelled directly (business rule)
    const blockedCancelRes = await apiRequest(`/sales/${createdSaleId}/cancel`, {
      method: 'PUT',
      token,
    });
    assert.equal(blockedCancelRes.status, 400);

    // Return remaining 3 units via /return: stock 15 -> 18 (not 19!)
    const returnRestRes = await apiRequest(`/sales/${createdSaleId}/return`, {
      method: 'PUT',
      token,
      body: {
        items: [{ medicineId: createdMedicineId, quantity: 3 }],
        reason: 'Remaining units return',
      },
    });
    assert.equal(returnRestRes.status, 200);

    const medAfterReturnAll = await apiRequest(`/medicines/${createdMedicineId}`, { token });
    assert.equal(medAfterReturnAll.data.quantity, 18);
  });

  it('returns consistent analytics and customer segment filters', async () => {
    const [dash, profit, gst, repeatCustomers] = await Promise.all([
      apiRequest('/reports/dashboard', { token }),
      apiRequest('/reports/profit-analytics', { token }),
      apiRequest('/reports/gst-summary', { token }),
      apiRequest('/customers?page=1&limit=10&segment=repeatBuyers', { token }),
    ]);

    assert.equal(dash.status, 200);
    assert.equal(typeof dash.data.totalInventoryValue, 'number');

    assert.equal(profit.status, 200);
    assert.equal(typeof profit.data.itemWiseProfit, 'number');
    assert.ok(profit.data.itemWiseMargin !== undefined);

    assert.equal(gst.status, 200);
    assert.ok(Array.isArray(gst.data.slabs));
    assert.equal(typeof gst.data.totals?.totalGST, 'number');

    assert.equal(repeatCustomers.status, 200);
    assert.ok(Array.isArray(repeatCustomers.data?.data));
  });
});
