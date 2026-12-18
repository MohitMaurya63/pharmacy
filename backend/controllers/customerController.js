const Customer = require('../models/Customer');
const Sale = require('../models/Sale');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Search customers by name/email/phone
// @route   GET /api/customers/search?q=
// @access  Private
const searchCustomers = async (req, res) => {
  try {
    const query = String(req.query.q || '').trim();
    if (!query) {
      return res.json([]);
    }

    const regex = new RegExp(escapeRegex(query), 'i');
    const customers = await Customer.find({
      $or: [{ name: regex }, { email: regex }, { phone: regex }],
    })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json(customers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get customers (optional search)
// @route   GET /api/customers
// @access  Private
const getCustomers = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const { contact, sort, segment, customerType } = req.query;
    const conditions = [];

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      conditions.push({ $or: [{ name: regex }, { email: regex }, { phone: regex }, { gstin: regex }] });
    }

    if (customerType === 'retail' || customerType === 'wholesale') {
      conditions.push({ customerType });
    }

    if (contact === 'phone') {
      conditions.push({ phone: { $exists: true, $nin: ['', null] } });
    } else if (contact === 'email') {
      conditions.push({ email: { $exists: true, $nin: ['', null] } });
    } else if (contact === 'none') {
      conditions.push({
        $and: [
          { $or: [{ phone: { $exists: false } }, { phone: '' }, { phone: null }] },
          { $or: [{ email: { $exists: false } }, { email: '' }, { email: null }] },
        ],
      });
    }

    if (segment === 'newThisMonth') {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      conditions.push({ createdAt: { $gte: startOfMonth } });
    } else if (segment === 'repeatBuyers') {
      const repeatRows = await Sale.aggregate([
        { $match: { customerId: { $ne: null }, status: 'completed' } },
        { $group: { _id: '$customerId', count: { $sum: 1 } } },
        { $match: { count: { $gte: 2 } } },
      ]);
      const repeatIds = repeatRows.map((row) => row._id);
      conditions.push({ _id: { $in: repeatIds } });
    } else if (segment === 'withOrders') {
      const buyerIds = await Sale.distinct('customerId', {
        customerId: { $ne: null },
        status: 'completed',
      });
      conditions.push({ _id: { $in: buyerIds } });
    } else if (segment === 'withDue') {
      conditions.push({ creditBalance: { $gt: 0 } });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};
    const sortOption =
      sort === 'oldest'
        ? { createdAt: 1 }
        : sort === 'name'
          ? { name: 1 }
          : sort === 'due'
            ? { creditBalance: -1, createdAt: -1 }
            : { createdAt: -1 };

    const { isPaginated, page, limit, skip } = parsePagination(req.query, 10);

    if (isPaginated) {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const [total, customers, allCustomers, linkedSales] = await Promise.all([
        Customer.countDocuments(filter),
        Customer.find(filter).sort(sortOption).skip(skip).limit(limit),
        Customer.find({}).select('email phone createdAt creditBalance customerType'),
        Sale.find({ customerId: { $ne: null }, status: 'completed' }).select('customerId totalAmount'),
      ]);

      let newThisMonth = 0;
      let withContact = 0;
      let totalOutstandingCredit = 0;
      let dueCustomersCount = 0;
      let wholesaleCount = 0;
      allCustomers.forEach((c) => {
        if (c.createdAt && new Date(c.createdAt) >= startOfMonth) newThisMonth += 1;
        if (c.email || c.phone) withContact += 1;
        const bal = Number(c.creditBalance || 0);
        if (bal > 0) {
          totalOutstandingCredit += bal;
          dueCustomersCount += 1;
        }
        if (c.customerType === 'wholesale') wholesaleCount += 1;
      });

      const customerOrders = {};
      let totalCustomerRevenue = 0;
      linkedSales.forEach((s) => {
        const cid = String(s.customerId);
        customerOrders[cid] = (customerOrders[cid] || 0) + 1;
        totalCustomerRevenue += s.totalAmount || 0;
      });
      const repeatBuyers = Object.values(customerOrders).filter((count) => count >= 2).length;

      return res.json({
        data: customers,
        pagination: buildPaginationMeta(total, page, limit),
        summary: {
          totalCustomers: allCustomers.length,
          newThisMonth,
          withContact,
          repeatBuyers,
          totalCustomerRevenue,
          totalOutstandingCredit: Number(totalOutstandingCredit.toFixed(2)),
          dueCustomersCount,
          wholesaleCount,
        },
      });
    }

    const nonPaginatedLimit = Number(req.query.limit || 50);
    const customers = await Customer.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number.isNaN(nonPaginatedLimit) ? 50 : nonPaginatedLimit);

    res.json(customers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get customer by ID with purchase history
// @route   GET /api/customers/:id
// @access  Private
const getCustomerById = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const sales = await Sale.find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .limit(20);

    const completedSales = sales.filter((s) => s.status === 'completed');
    const totalSpent = completedSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);

    res.json({
      customer,
      sales,
      stats: {
        totalOrders: completedSales.length,
        totalSpent,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a customer
// @route   POST /api/customers
// @access  Private
const createCustomer = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const address = String(req.body.address || '').trim();

    if (!name) {
      return res.status(400).json({ message: 'Customer name is required' });
    }

    const lookup = [];
    if (email) lookup.push({ email });
    if (phone) lookup.push({ phone });

    if (lookup.length > 0) {
      const existing = await Customer.findOne({ $or: lookup });
      if (existing) {
        return res.status(200).json(existing);
      }
    }

    const customer = new Customer({
      name,
      email: email || undefined,
      phone: phone || undefined,
      address: address || '',
      chronicConditions: String(req.body.chronicConditions || '').trim(),
      refillIntervalDays:
        req.body.refillIntervalDays && Number(req.body.refillIntervalDays) >= 1
          ? Number(req.body.refillIntervalDays)
          : 30,
      customerType: req.body.customerType === 'wholesale' ? 'wholesale' : 'retail',
      gstin: String(req.body.gstin || '').trim().toUpperCase(),
      drugLicenseNumber: String(req.body.drugLicenseNumber || '').trim().toUpperCase(),
      creditLimit:
        req.body.creditLimit !== undefined && req.body.creditLimit !== '' && Number(req.body.creditLimit) >= 0
          ? Number(req.body.creditLimit)
          : 0,
    });

    const createdCustomer = await customer.save();
    res.status(201).json(createdCustomer);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Customer already exists' });
    }
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a customer
// @route   PUT /api/customers/:id
// @access  Private
const updateCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const address = String(req.body.address || '').trim();

    if (name) customer.name = name;
    customer.email = email || undefined;
    customer.phone = phone || undefined;
    customer.address = address || '';
    if (req.body.chronicConditions !== undefined) {
      customer.chronicConditions = String(req.body.chronicConditions || '').trim();
    }
    if (req.body.refillIntervalDays !== undefined && req.body.refillIntervalDays !== '') {
      const interval = Number(req.body.refillIntervalDays);
      if (!Number.isNaN(interval) && interval >= 1 && interval <= 365) {
        customer.refillIntervalDays = interval;
      }
    }
    if (req.body.customerType === 'retail' || req.body.customerType === 'wholesale') {
      customer.customerType = req.body.customerType;
    }
    if (req.body.gstin !== undefined) {
      customer.gstin = String(req.body.gstin || '').trim().toUpperCase();
    }
    if (req.body.drugLicenseNumber !== undefined) {
      customer.drugLicenseNumber = String(req.body.drugLicenseNumber || '').trim().toUpperCase();
    }
    if (req.body.creditLimit !== undefined && req.body.creditLimit !== '') {
      const limitVal = Number(req.body.creditLimit);
      if (!Number.isNaN(limitVal) && limitVal >= 0) {
        customer.creditLimit = limitVal;
      }
    }

    const lookup = [];
    if (email) lookup.push({ email });
    if (phone) lookup.push({ phone });

    if (lookup.length > 0) {
      const existing = await Customer.findOne({
        _id: { $ne: customer._id },
        $or: lookup,
      });
      if (existing) {
        return res.status(409).json({ message: 'Customer with same email or phone already exists' });
      }
    }

    const updatedCustomer = await customer.save();
    res.json(updatedCustomer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a customer
// @route   DELETE /api/customers/:id
// @access  Private
const deleteCustomer = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    await Customer.deleteOne({ _id: req.params.id });
    res.json({ message: 'Customer deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get chronic/repeat patient refill reminders based on last completed sale
// @route   GET /api/customers/refill-reminders
// @access  Private
const getRefillReminders = async (req, res) => {
  try {
    const latestSales = await Sale.aggregate([
      { $match: { status: 'completed', customerId: { $ne: null } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$customerId',
          lastPurchaseAt: { $first: '$createdAt' },
          lastBillNumber: { $first: '$billNumber' },
          lastTotalAmount: { $first: '$totalAmount' },
          lastItems: { $first: '$items' },
          totalOrders: { $sum: 1 },
        },
      },
    ]);

    const customerIds = latestSales.map((s) => s._id);
    const customers = await Customer.find({ _id: { $in: customerIds } })
      .select('name phone email chronicConditions refillIntervalDays')
      .lean();
    const customerMap = new Map(customers.map((c) => [String(c._id), c]));

    const now = Date.now();
    const reminders = latestSales
      .map((sale) => {
        const cust = customerMap.get(String(sale._id));
        if (!cust) return null;
        const intervalDays = Number(cust.refillIntervalDays || 30);
        const daysSinceLastVisit = Math.max(
          0,
          Math.floor((now - new Date(sale.lastPurchaseAt).getTime()) / (1000 * 60 * 60 * 24))
        );
        const dueInDays = intervalDays - daysSinceLastVisit;
        let status = 'upcoming';
        if (dueInDays <= 0) status = 'overdue';
        else if (dueInDays <= 5) status = 'due_soon';

        const lastMedicines = (sale.lastItems || []).map((it) => ({
          medicineName: it.medicineName,
          quantity: it.quantity,
        }));

        return {
          customerId: cust._id,
          name: cust.name,
          phone: cust.phone || '',
          email: cust.email || '',
          chronicConditions: cust.chronicConditions || '',
          refillIntervalDays: intervalDays,
          lastPurchaseAt: sale.lastPurchaseAt,
          lastBillNumber: sale.lastBillNumber,
          lastTotalAmount: sale.lastTotalAmount,
          totalOrders: sale.totalOrders,
          daysSinceLastVisit,
          dueInDays,
          status,
          lastMedicines,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.dueInDays - b.dueInDays);

    const summary = {
      totalTracked: reminders.length,
      overdue: reminders.filter((r) => r.status === 'overdue').length,
      dueSoon: reminders.filter((r) => r.status === 'due_soon').length,
      upcoming: reminders.filter((r) => r.status === 'upcoming').length,
    };

    res.json({ data: reminders, summary });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Collect udhaar / credit payment from customer and settle oldest due sales
// @route   POST /api/customers/:id/payments
// @access  Private
const collectCustomerPayment = async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const amount = Number(Number(req.body.amount || 0).toFixed(2));
    if (Number.isNaN(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0' });
    }

    const currentBalance = Number(customer.creditBalance || 0);
    if (currentBalance <= 0) {
      return res.status(400).json({ message: 'This customer has no pending credit balance' });
    }
    if (amount > currentBalance + 0.05) {
      return res.status(400).json({
        message: `Payment amount (${amount.toFixed(2)}) exceeds pending due (${currentBalance.toFixed(2)})`,
      });
    }

    const method = ['cash', 'card', 'cheque', 'digital'].includes(String(req.body.method || '').toLowerCase())
      ? String(req.body.method).toLowerCase()
      : 'cash';
    const reference = String(req.body.reference || '').trim();
    const note = String(req.body.note || '').trim();

    // Settle oldest due sales FIFO
    let remainingToApply = amount;
    const dueSales = await Sale.find({
      customerId: customer._id,
      status: 'completed',
      dueAmount: { $gt: 0 },
    }).sort({ createdAt: 1 });

    for (const sale of dueSales) {
      if (remainingToApply <= 0.009) break;
      const saleDue = Number(sale.dueAmount || 0);
      const applyAmt = Math.min(saleDue, remainingToApply);
      sale.amountPaid = Number((Number(sale.amountPaid || 0) + applyAmt).toFixed(2));
      sale.dueAmount = Math.max(0, Number((saleDue - applyAmt).toFixed(2)));
      sale.paymentStatus = sale.dueAmount <= 0.01 ? 'paid' : 'partial';
      await sale.save();
      remainingToApply = Number((remainingToApply - applyAmt).toFixed(2));
    }

    customer.creditBalance = Math.max(0, Number((currentBalance - amount).toFixed(2)));
    customer.khataEntries.push({
      type: 'credit',
      amount,
      method,
      reference,
      note: note || 'Udhaar payment received',
      recordedBy: req.user._id,
      recordedAt: new Date(),
    });

    const updatedCustomer = await customer.save();
    res.json(updatedCustomer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  searchCustomers,
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getRefillReminders,
  collectCustomerPayment,
};
