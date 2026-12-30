const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Medicine = require('../models/Medicine');
const Settings = require('../models/Settings');
const OnlineOrder = require('../models/OnlineOrder');
const Sale = require('../models/Sale');
const Customer = require('../models/Customer');
const Counter = require('../models/Counter');
const { generateInvoicePDF } = require('../utils/pdfGenerator');
const { deductStockFromBatches } = require('../utils/batchInventory');

const escapeRegex = (val) => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PUBLIC_MEDICINE_FIELDS =
  'name category genericSalt compositions manufacturer packType unitsPerPack price mrp gstRate quantity scheduleType imageUrl description expiryDate';

const generateOrderNumber = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'onlineOrderNumber' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `ORD${String(counter.seq).padStart(6, '0')}`;
};

const generateBillNumber = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'billNumber' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `BILL${String(counter.seq).padStart(6, '0')}`;
};

const DEFAULT_COUPONS = [
  { code: 'FIRST10', type: 'percent', value: 10, maxDiscount: 100, minOrder: 199, label: '10% OFF (up to 100) on orders 199+' },
  { code: 'HEALTH50', type: 'flat', value: 50, maxDiscount: 50, minOrder: 399, label: 'Flat 50 OFF on orders 399+' },
];

const getStoreInfo = async () => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
  }
  const configuredCoupons =
    Array.isArray(settings.storeCoupons) && settings.storeCoupons.length > 0
      ? settings.storeCoupons
          .filter((c) => c.active !== false && c.code)
          .map((c) => ({
            code: String(c.code).toUpperCase(),
            type: c.type === 'flat' ? 'flat' : 'percent',
            value: Number(c.value || 0),
            maxDiscount: Number(c.maxDiscount || 0),
            minOrder: Number(c.minOrder || 0),
          }))
      : DEFAULT_COUPONS;

  return {
    settings,
    store: {
      pharmacyName: settings.pharmacyName || 'Pharmacy',
      phone: settings.phone || '',
      email: settings.email || '',
      address: settings.address || '',
      logoUrl: settings.logoUrl || '',
      currency: settings.currency || 'INR',
      gstMode: settings.gstMode || 'exclusive',
      gstin: settings.gstin || '',
      drugLicenseNumber: settings.drugLicenseNumber || '',
      licenseHolderName: settings.licenseHolderName || '',
      retailLicenseNumbers: settings.retailLicenseNumbers || '',
      wholesaleLicenseNumbers: settings.wholesaleLicenseNumbers || '',
      competentPersonName: settings.competentPersonName || '',
      pharmacistName: settings.pharmacistName || '',
      pharmacistRegNo: settings.pharmacistRegNo || '',
      pharmacistPhotoUrl: settings.pharmacistPhotoUrl || '',
      businessHours: settings.businessHours || { opening: '09:00', closing: '21:00' },
      onlineStoreEnabled: Boolean(settings.onlineStoreEnabled),
      labTestsEnabled: Boolean(settings.labTestsEnabled),
      storeBannerTitle: settings.storeBannerTitle || '',
      storeBannerSubtitle: settings.storeBannerSubtitle || '',
      freeDeliveryThreshold: Number(settings.freeDeliveryThreshold ?? 499),
      deliveryFee: Number(settings.deliveryFee ?? 30),
      storeUpiId: settings.storeUpiId || '',
      storeUpiName: settings.storeUpiName || settings.pharmacyName || '',
      coupons: configuredCoupons,
      deliveryZones: Array.isArray(settings.deliveryZones)
        ? settings.deliveryZones.filter((z) => z.active !== false && z.pincode)
        : [],
    },
  };
};

// @desc    Public storefront catalog
// @route   GET /api/storefront/catalog
// @access  Public
const getPublicCatalog = async (req, res) => {
  try {
    const { store } = await getStoreInfo();
    if (!store.onlineStoreEnabled) {
      return res.json({ store, categories: [], products: [] });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const filterMode = String(req.query.filter || 'all').trim();
    const sortBy = String(req.query.sort || 'name').trim();
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || (hasPagination ? 12 : 120)));

    const baseActiveFilter = {
      itemType: { $ne: 'service' },
      quantity: { $gte: 0 },
      isExpired: { $ne: true },
      expiryDate: { $gte: today },
    };

    const filter = { ...baseActiveFilter };

    if (category) filter.category = category;
    if (filterMode === 'otc') {
      filter.$or = [{ scheduleType: 'OTC' }, { scheduleType: { $exists: false } }, { scheduleType: '' }];
    } else if (filterMode === 'rx') {
      filter.scheduleType = { $nin: ['OTC', ''] };
    } else if (filterMode === 'discount') {
      filter.$expr = { $gt: ['$mrp', '$price'] };
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const searchOr = [
        { name: regex },
        { genericSalt: regex },
        { manufacturer: regex },
        { category: regex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    let sortObj = { name: 1 };
    if (sortBy === 'price_asc') sortObj = { price: 1, name: 1 };
    else if (sortBy === 'price_desc') sortObj = { price: -1, name: 1 };

    const [allMatching, categories, labTests, discountCandidates, visitorCounter, salesCount, onlineCount, customersCount, latestMedicineDoc] = await Promise.all([
      Medicine.find(filter)
        .select(PUBLIC_MEDICINE_FIELDS)
        .sort(sortBy === 'discount' ? { name: 1 } : sortObj)
        .lean(),
      Medicine.distinct('category', baseActiveFilter),
      store.labTestsEnabled
        ? Medicine.find({ itemType: 'service' })
            .select('name category sampleType turnaroundTime normalRange price isCombo description imageUrl')
            .sort({ isCombo: -1, name: 1 })
            .limit(30)
            .lean()
        : Promise.resolve([]),
      Medicine.find({ ...baseActiveFilter, quantity: { $gt: 0 }, $expr: { $gt: ['$mrp', '$price'] } })
        .select(PUBLIC_MEDICINE_FIELDS)
        .limit(40)
        .lean(),
      req.query.visit === '1'
        ? Counter.findOneAndUpdate(
            { _id: 'storefrontVisitors' },
            { $inc: { seq: 1 } },
            { new: true, upsert: true }
          ).lean()
        : Counter.findById('storefrontVisitors').lean(),
      Sale.countDocuments(),
      OnlineOrder.countDocuments(),
      Customer.countDocuments(),
      Medicine.findOne({ itemType: { $ne: 'service' } }).sort({ updatedAt: -1 }).select('updatedAt').lean(),
    ]);

    if (sortBy === 'discount') {
      const getOff = (p) => (Number(p.mrp || 0) > Number(p.price || 0) ? (p.mrp - p.price) / p.mrp : 0);
      allMatching.sort((a, b) => {
        const stockDiff = Number(Number(b.quantity || 0) > 0) - Number(Number(a.quantity || 0) > 0);
        if (stockDiff !== 0) return stockDiff;
        return getOff(b) - getOff(a);
      });
    } else {
      allMatching.sort((a, b) => Number(Number(b.quantity || 0) > 0) - Number(Number(a.quantity || 0) > 0));
    }

    const totalProducts = allMatching.length;
    const products = allMatching.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    const topDeals = discountCandidates
      .sort((a, b) => {
        const offA = Number(a.mrp) > 0 ? (a.mrp - a.price) / a.mrp : 0;
        const offB = Number(b.mrp) > 0 ? (b.mrp - b.price) / b.mrp : 0;
        return offB - offA;
      })
      .slice(0, 6);

    let categoryShelves = [];
    if (!search && !category && filterMode === 'all' && pageNum === 1) {
      const grouped = new Map();
      for (const item of allMatching) {
        if (Number(item.quantity || 0) <= 0 || !item.category) continue;
        if (!grouped.has(item.category)) grouped.set(item.category, []);
        const list = grouped.get(item.category);
        if (list.length < 6) list.push(item);
      }
      categoryShelves = Array.from(grouped.entries())
        .filter(([, items]) => items.length >= 2)
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, 12)
        .map(([cat, items]) => ({ category: cat, items }));
    }

    res.json({
      store,
      stockLastUpdated: latestMedicineDoc?.updatedAt || new Date().toISOString(),
      categories: categories.filter(Boolean).sort(),
      products,
      totalProducts,
      page: pageNum,
      totalPages: Math.max(1, Math.ceil(totalProducts / limitNum)),
      topDeals,
      categoryShelves,
      labTests,
      storeStats: {
        visitorsCount: Number(visitorCounter?.seq || 1),
        medicinesCount: totalProducts,
        ordersServedCount: Number(salesCount || 0) + Number(onlineCount || 0),
        customersCount: Number(customersCount || 0),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Public single product detail + same-salt alternatives
// @route   GET /api/storefront/products/:id
// @access  Public
const getPublicProduct = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [{ store }, product] = await Promise.all([
      getStoreInfo(),
      Medicine.findOne({
        _id: req.params.id,
        itemType: { $ne: 'service' },
        isExpired: { $ne: true },
        expiryDate: { $gte: today },
      })
        .select(PUBLIC_MEDICINE_FIELDS)
        .lean(),
    ]);

    if (!store.onlineStoreEnabled) {
      return res.status(403).json({ message: 'Online storefront is currently disabled' });
    }
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const salt = String(product.genericSalt || '').trim();
    const primaryToken = salt ? salt.split(/[+,/(]/)[0].trim() : '';

    const [alternatives, sameCategory] = await Promise.all([
      primaryToken.length >= 4
        ? Medicine.find({
            _id: { $ne: product._id },
            itemType: { $ne: 'service' },
            quantity: { $gt: 0 },
            isExpired: { $ne: true },
            expiryDate: { $gte: today },
            genericSalt: { $regex: escapeRegex(primaryToken), $options: 'i' },
          })
            .select(PUBLIC_MEDICINE_FIELDS)
            .sort({ price: 1 })
            .limit(6)
            .lean()
        : Promise.resolve([]),
      Medicine.find({
        _id: { $ne: product._id },
        category: product.category,
        itemType: { $ne: 'service' },
        quantity: { $gt: 0 },
        isExpired: { $ne: true },
        expiryDate: { $gte: today },
      })
        .select(PUBLIC_MEDICINE_FIELDS)
        .sort({ name: 1 })
        .limit(8)
        .lean(),
    ]);

    const altIds = new Set(alternatives.map((a) => String(a._id)));
    const relatedProducts = sameCategory.filter((r) => !altIds.has(String(r._id))).slice(0, 6);

    res.json({ store, product, alternatives, relatedProducts });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Place public online order
// @route   POST /api/storefront/orders
// @access  Public
const createPublicOrder = async (req, res) => {
  try {
    const { settings, store } = await getStoreInfo();
    if (!store.onlineStoreEnabled) {
      return res.status(403).json({ message: 'Online storefront is currently disabled' });
    }

    const {
      customerName,
      customerPhone,
      customerEmail,
      fulfillmentType = 'delivery',
      deliveryAddress = '',
      paymentPreference = 'cod',
      upiTransactionId = '',
      notes = '',
      prescriptionImageUrl = '',
      labBooking = null,
      couponCode = '',
      isRefillSubscribed = false,
      items = [],
    } = req.body;

    if (!String(customerName || '').trim() || !String(customerPhone || '').trim()) {
      return res.status(400).json({ message: 'Name and phone number are required' });
    }
    if (fulfillmentType === 'delivery' && !String(deliveryAddress || '').trim()) {
      return res.status(400).json({ message: 'Delivery address is required for home delivery' });
    }
    if ((!Array.isArray(items) || items.length === 0) && !String(prescriptionImageUrl || '').trim()) {
      return res.status(400).json({ message: 'Cart is empty or upload a prescription' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const processedItems = [];
    let totalAmount = 0;

    for (const rawItem of items || []) {
      const qty = Math.max(1, Math.floor(Number(rawItem.quantity || 1)));
      const med = await Medicine.findById(rawItem.medicineId);
      if (!med) {
        return res.status(404).json({ message: 'Item not found' });
      }
      const isService = med.itemType === 'service';
      if (!isService && (med.isExpired || (med.expiryDate && new Date(med.expiryDate) < today))) {
        return res.status(400).json({ message: `${med.name} is currently unavailable` });
      }
      if (!isService && Number(med.quantity || 0) < qty) {
        return res.status(400).json({ message: `Only ${med.quantity} packs available for ${med.name}` });
      }

      const unitPrice = Number(med.price || 0);
      const gstRate = isService ? 0 : Number(med.gstRate ?? settings.defaultGSTRate ?? 12);
      const baseSub = Number((unitPrice * qty).toFixed(2));
      const gstAmt = settings.gstMode === 'inclusive' || isService ? 0 : Number(((baseSub * gstRate) / 100).toFixed(2));
      const lineTotal = Number((baseSub + gstAmt).toFixed(2));
      totalAmount += lineTotal;

      processedItems.push({
        medicineId: med._id,
        medicineName: med.name,
        packType: isService ? 'Test' : med.packType || 'Strip',
        unitsPerPack: isService ? 1 : Number(med.unitsPerPack || 1),
        quantity: qty,
        price: unitPrice,
        mrp: Number(med.mrp || unitPrice),
        gstRate,
        subtotal: baseSub,
      });
    }

    const deliveryCharge =
      fulfillmentType === 'delivery' && processedItems.length > 0 && totalAmount < store.freeDeliveryThreshold
        ? store.deliveryFee
        : 0;

    let discountAmount = 0;
    const normalizedCoupon = String(couponCode || '').trim().toUpperCase();
    if (normalizedCoupon && processedItems.length > 0) {
      const matched = (store.coupons || DEFAULT_COUPONS).find((c) => c.code === normalizedCoupon);
      if (matched && totalAmount >= matched.minOrder) {
        if (matched.type === 'percent') {
          discountAmount = Math.min(matched.maxDiscount, (totalAmount * matched.value) / 100);
        } else {
          discountAmount = Math.min(matched.value, totalAmount);
        }
        discountAmount = Number(discountAmount.toFixed(2));
      }
    }

    const finalTotal = Math.max(0, Number((totalAmount + deliveryCharge - discountAmount).toFixed(2)));

    const orderNumber = await generateOrderNumber();
    const order = await OnlineOrder.create({
      orderNumber,
      customerName: String(customerName).trim(),
      customerPhone: String(customerPhone).trim(),
      customerEmail: customerEmail ? String(customerEmail).trim().toLowerCase() : '',
      fulfillmentType: fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
      deliveryAddress: String(deliveryAddress || '').trim(),
      paymentPreference: ['cod', 'upi', 'upi_qr', 'pay_at_store'].includes(paymentPreference) ? paymentPreference : 'cod',
      upiTransactionId: String(upiTransactionId || '').trim(),
      paymentStatus:
        paymentPreference === 'upi_qr' && String(upiTransactionId || '').trim()
          ? 'pending_verification'
          : 'unpaid',
      notes: String(notes || '').trim(),
      prescriptionImageUrl: String(prescriptionImageUrl || '').trim(),
      labBooking:
        labBooking && typeof labBooking === 'object'
          ? {
              collectionType: ['home_collection', 'lab_visit'].includes(labBooking.collectionType)
                ? labBooking.collectionType
                : '',
              preferredDate: String(labBooking.preferredDate || '').trim(),
              timeSlot: String(labBooking.timeSlot || '').trim(),
            }
          : undefined,
      items: processedItems,
      deliveryCharge,
      discountAmount,
      couponCode: discountAmount > 0 ? normalizedCoupon : '',
      isRefillSubscribed: Boolean(isRefillSubscribed),
      nextRefillDate: isRefillSubscribed ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : undefined,
      totalAmount: finalTotal,
      status: 'pending',
    });

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Admin/Staff: Get all online orders
// @route   GET /api/storefront/orders
// @access  Private
const getOnlineOrders = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    const q = String(search || '').trim();
    if (q) {
      const regex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { orderNumber: regex },
        { customerName: regex },
        { customerPhone: regex },
        { billNumber: regex },
      ];
    }

    const [orders, allCounts] = await Promise.all([
      OnlineOrder.find(filter).sort({ createdAt: -1 }).limit(200),
      OnlineOrder.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const summary = { pending: 0, confirmed: 0, packed: 0, completed: 0, cancelled: 0 };
    allCounts.forEach((c) => {
      if (c._id && summary[c._id] !== undefined) summary[c._id] = c.count;
    });

    res.json({ data: orders, summary });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Admin/Staff: Update online order status (and auto-generate Sale + deduct stock on 'completed')
// @route   PUT /api/storefront/orders/:id/status
// @access  Private
const updateOnlineOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'packed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    const order = await OnlineOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Online order not found' });
    }
    if (order.status === 'completed' || order.status === 'cancelled') {
      return res.status(400).json({ message: `Order is already ${order.status}` });
    }

    if (status === 'completed') {
      const settings = (await Settings.findOne()) || { gstMode: 'exclusive', defaultGSTRate: 12 };
      const gstMode = settings.gstMode === 'inclusive' ? 'inclusive' : 'exclusive';
      const saleItems = [];
      let subtotalSum = 0;
      let totalGst = 0;

      for (const item of order.items) {
        const med = await Medicine.findById(item.medicineId);
        if (!med) {
          return res.status(404).json({ message: `Medicine ${item.medicineName} not found` });
        }
        if (med.itemType !== 'service') {
          await deductStockFromBatches({
            medicine: med,
            packQtyRequired: Number(item.quantity || 0),
            method: settings.inventoryMethod || 'FEFO',
            referenceType: 'OnlineOrder',
            referenceNumber: order.orderNumber,
            performedBy: req.user?._id,
          });
        }

        const lineSub = Number((Number(item.price) * Number(item.quantity)).toFixed(2));
        const gstRate = Number(item.gstRate ?? med.gstRate ?? 0);
        const lineGst =
          gstMode === 'inclusive'
            ? Number(((lineSub * gstRate) / (100 + gstRate)).toFixed(2))
            : Number(((lineSub * gstRate) / 100).toFixed(2));
        subtotalSum += lineSub;
        totalGst += lineGst;

        saleItems.push({
          medicineId: med._id,
          medicineName: med.name,
          quantity: item.quantity,
          price: item.price,
          subtotal: lineSub,
          gstRate,
          gstAmount: lineGst,
          hsnCode: med.hsnCode || '',
          saleUnit: 'pack',
          packType: med.itemType === 'service' ? 'Test' : med.packType || 'Strip',
          unitsPerPack: med.itemType === 'service' ? 1 : Number(med.unitsPerPack || 1),
          itemType: med.itemType === 'service' ? 'service' : 'medicine',
        });
      }

      // Find or create customer by phone
      let customer = await Customer.findOne({ phone: order.customerPhone });
      if (!customer) {
        customer = await Customer.create({
          name: order.customerName,
          phone: order.customerPhone,
          email: order.customerEmail || undefined,
          address: order.deliveryAddress || '',
        });
      }

      const baseTotal =
        gstMode === 'inclusive'
          ? subtotalSum
          : subtotalSum + totalGst;
      const deliveryCharge = Number(order.deliveryCharge || 0);
      const discountAmount = Number(order.discountAmount || 0);
      const finalTotal = Math.max(
        0,
        Number((baseTotal + deliveryCharge - discountAmount).toFixed(2))
      );
      const billNumber = await generateBillNumber();
      const payMethod =
        order.paymentPreference === 'upi' || order.paymentPreference === 'upi_qr'
          ? 'digital'
          : 'cash';

      const sale = await Sale.create({
        billNumber,
        items: saleItems,
        totalAmount: finalTotal,
        paymentMethod: payMethod,
        paymentBreakdown: [{ method: payMethod, amount: finalTotal }],
        paymentStatus: 'paid',
        amountPaid: finalTotal,
        dueAmount: 0,
        discount: discountAmount,
        tax: Number(totalGst.toFixed(2)),
        gstAmount: Number(totalGst.toFixed(2)),
        gstMode,
        customerId: customer._id,
        customerName: order.customerName,
        customerEmail: order.customerEmail || '',
        customerPhone: order.customerPhone,
        staffId: req.user._id,
        prescriptionImageUrl: order.prescriptionImageUrl || '',
        saleChannel: 'online',
        onlineOrderNumber: order.orderNumber,
        status: 'completed',
      });

      order.saleId = sale._id;
      order.billNumber = sale.billNumber;
      order.paymentStatus = 'paid';
    }

    order.status = status;
    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Public: Track online order by orderNumber or phone
// @route   GET /api/storefront/orders/track?q=
// @access  Public
const trackPublicOrders = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json([]);
    }
    const regex = new RegExp(escapeRegex(q), 'i');
    const orders = await OnlineOrder.find({
      $or: [{ orderNumber: regex }, { customerPhone: regex }],
    })
      .select('orderNumber customerName fulfillmentType totalAmount status billNumber items createdAt')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const signCustomerToken = (customerId) =>
  jwt.sign(
    { customerId, role: 'store_customer' },
    process.env.JWT_SECRET || 'pharmacy_storefront_secret',
    { expiresIn: '30d' }
  );

const sanitizeCustomer = (c) => ({
  _id: c._id,
  name: c.name,
  phone: c.phone || '',
  email: c.email || '',
  address: c.address || '',
  savedAddresses: c.savedAddresses || [],
});

const protectStoreCustomer = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Please login to continue' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'pharmacy_storefront_secret');
    if (!decoded?.customerId || decoded.role !== 'store_customer') {
      return res.status(401).json({ message: 'Invalid customer session' });
    }
    const customer = await Customer.findById(decoded.customerId);
    if (!customer) {
      return res.status(401).json({ message: 'Customer account not found' });
    }
    req.storeCustomer = customer;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired, please login again' });
  }
};

// @desc    Register online store customer
// @route   POST /api/storefront/auth/register
// @access  Public
const registerStoreCustomer = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const address = String(req.body.address || '').trim();

    if (!name || !phone || !password) {
      return res.status(400).json({ message: 'Name, phone number and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const orQuery = [{ phone }];
    if (email) orQuery.push({ email });
    let customer = await Customer.findOne({ $or: orQuery }).select('+password');

    const hashedPassword = await bcrypt.hash(password, 10);

    if (customer) {
      if (customer.password) {
        return res.status(400).json({ message: 'An account with this phone or email already exists. Please login.' });
      }
      customer.name = name || customer.name;
      if (email && !customer.email) customer.email = email;
      if (address && !customer.address) customer.address = address;
      customer.password = hashedPassword;
      if (address && (!customer.savedAddresses || customer.savedAddresses.length === 0)) {
        customer.savedAddresses = [{ label: 'Home', address, pincode: '' }];
      }
      await customer.save();
    } else {
      const payload = {
        name,
        phone,
        address,
        password: hashedPassword,
        savedAddresses: address ? [{ label: 'Home', address, pincode: '' }] : [],
      };
      if (email) payload.email = email;
      customer = await Customer.create(payload);
    }

    const token = signCustomerToken(customer._id);
    res.status(201).json({ token, customer: sanitizeCustomer(customer) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Login online store customer
// @route   POST /api/storefront/auth/login
// @access  Public
const loginStoreCustomer = async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.phone || req.body.email || '').trim();
    const password = String(req.body.password || '');
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Phone/Email and password are required' });
    }

    const customer = await Customer.findOne({
      $or: [{ phone: identifier }, { email: identifier.toLowerCase() }],
    }).select('+password');

    if (!customer || !customer.password) {
      return res.status(401).json({ message: 'Invalid phone/email or password' });
    }

    const isMatch = await bcrypt.compare(password, customer.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid phone/email or password' });
    }

    const token = signCustomerToken(customer._id);
    res.json({ token, customer: sanitizeCustomer(customer) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Request password reset OTP (phone or email)
// @route   POST /api/storefront/auth/forgot-password
// @access  Public
const forgotStoreCustomerPassword = async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.phone || req.body.email || '').trim();
    if (!identifier) {
      return res.status(400).json({ message: 'Phone number or email is required' });
    }

    const customer = await Customer.findOne({
      $or: [{ phone: identifier }, { email: identifier.toLowerCase() }],
    });

    if (!customer) {
      return res.status(404).json({ message: 'No customer account found with this phone or email' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    customer.resetOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    customer.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await customer.save();

    res.json({
      message: 'Verification OTP sent! Valid for 10 minutes.',
      demoOtp: otp,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Reset customer password with OTP
// @route   POST /api/storefront/auth/reset-password
// @access  Public
const resetStoreCustomerPassword = async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.phone || req.body.email || '').trim();
    const otp = String(req.body.otp || '').trim();
    const newPassword = String(req.body.newPassword || '');

    if (!identifier || !otp || !newPassword) {
      return res.status(400).json({ message: 'Phone/Email, OTP, and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const customer = await Customer.findOne({
      $or: [{ phone: identifier }, { email: identifier.toLowerCase() }],
    }).select('+resetOtpHash +resetOtpExpires +password');

    if (!customer || !customer.resetOtpHash || !customer.resetOtpExpires) {
      return res.status(400).json({ message: 'No active reset OTP found. Please request a new OTP.' });
    }
    if (customer.resetOtpExpires.getTime() < Date.now()) {
      return res.status(400).json({ message: 'OTP expired. Please request a new OTP.' });
    }

    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    if (otpHash !== customer.resetOtpHash) {
      return res.status(400).json({ message: 'Invalid OTP. Please check and try again.' });
    }

    customer.password = await bcrypt.hash(newPassword, 10);
    customer.resetOtpHash = undefined;
    customer.resetOtpExpires = undefined;
    await customer.save();

    res.json({ message: 'Password reset successful! Please login with your new password.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get logged-in customer profile + order history
// @route   GET /api/storefront/auth/me
// @access  Customer Private
const getStoreCustomerMe = async (req, res) => {
  try {
    const customer = req.storeCustomer;
    const orderQuery = [{ customerId: customer._id }];
    if (customer.phone) orderQuery.push({ customerPhone: customer.phone });

    const orders = await OnlineOrder.find({ $or: orderQuery })
      .populate('items.medicineId', 'imageUrl packType category')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    res.json({ customer: sanitizeCustomer(customer), orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update logged-in customer profile / saved addresses
// @route   PUT /api/storefront/auth/me
// @access  Customer Private
const updateStoreCustomerMe = async (req, res) => {
  try {
    const customer = req.storeCustomer;
    if (req.body.name !== undefined) customer.name = String(req.body.name).trim() || customer.name;
    if (req.body.email !== undefined) customer.email = String(req.body.email).trim().toLowerCase();
    if (req.body.address !== undefined) customer.address = String(req.body.address).trim();
    if (Array.isArray(req.body.savedAddresses)) {
      customer.savedAddresses = req.body.savedAddresses
        .filter((a) => String(a?.address || '').trim())
        .map((a) => ({
          label: String(a.label || 'Home').trim(),
          address: String(a.address).trim(),
          pincode: String(a.pincode || '').trim(),
        }));
    }
    await customer.save();
    res.json({ customer: sanitizeCustomer(customer) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Cancel logged-in customer pending order
// @route   PUT /api/storefront/auth/orders/:id/cancel
// @access  Customer Private
const cancelStoreCustomerOrder = async (req, res) => {
  try {
    const customer = req.storeCustomer;
    const order = await OnlineOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const ownsOrder =
      (order.customerId && String(order.customerId) === String(customer._id)) ||
      (customer.phone && order.customerPhone === customer.phone);
    if (!ownsOrder) {
      return res.status(403).json({ message: 'Not authorized to cancel this order' });
    }
    if (order.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending orders can be cancelled' });
    }
    order.status = 'cancelled';
    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Download PDF invoice for completed customer order
// @route   GET /api/storefront/auth/orders/:id/invoice
// @access  Customer Private
const downloadStoreCustomerInvoice = async (req, res) => {
  try {
    const customer = req.storeCustomer;
    const order = await OnlineOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const ownsOrder =
      (order.customerId && String(order.customerId) === String(customer._id)) ||
      (customer.phone && order.customerPhone === customer.phone);
    if (!ownsOrder) {
      return res.status(403).json({ message: 'Not authorized to access this invoice' });
    }
    if (!order.saleId) {
      return res.status(400).json({ message: 'Invoice is generated once the order is billed/completed' });
    }
    const [sale, settings] = await Promise.all([
      Sale.findById(order.saleId).populate('customerId', 'name phone email address').lean(),
      Settings.findOne().lean(),
    ]);
    if (!sale) {
      return res.status(404).json({ message: 'Invoice record not found' });
    }
    const pdfBuffer = await generateInvoicePDF(sale, settings || {});
    const filename = `Invoice-${sale.billNumber || order.orderNumber}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Public: Dynamic PWA Web App Manifest from store settings
// @route   GET /api/storefront/manifest.webmanifest
// @access  Public
const getPublicManifest = async (req, res) => {
  try {
    const { store } = await getStoreInfo();
    const name = store.pharmacyName || 'Pharmacy Online Store';
    const shortName = name.split(' ').slice(0, 2).join(' ').slice(0, 16) || 'Pharmacy';
    res.setHeader('Content-Type', 'application/manifest+json');
    res.json({
      name,
      short_name: shortName,
      description: `Order genuine medicines & lab tests from ${name}`,
      start_url: '/',
      display: 'standalone',
      background_color: '#f8fafc',
      theme_color: '#0f766e',
      icons: [
        {
          src: '/icon.svg',
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any maskable',
        },
      ],
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Public: Check delivery pincode against Admin deliveryZones
// @route   GET /api/storefront/check-pincode?pincode=
// @access  Public
const checkDeliveryPincode = async (req, res) => {
  try {
    const pin = String(req.query.pincode || '').trim();
    if (!/^\d{6}$/.test(pin)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit pincode' });
    }
    const { store } = await getStoreInfo();
    const zones = store.deliveryZones || [];
    if (zones.length === 0) {
      return res.json({
        serviceable: true,
        pincode: pin,
        areaName: store.address ? 'Local Delivery Area' : 'Standard Delivery',
        etaText: 'Same Day / Next Day Delivery',
        extraFee: 0,
        configuredZonesCount: 0,
      });
    }
    const matched = zones.find((z) => String(z.pincode).trim() === pin);
    if (!matched) {
      return res.json({
        serviceable: false,
        pincode: pin,
        areaName: '',
        etaText: 'Not serviceable yet — Store Pickup available',
        extraFee: 0,
        configuredZonesCount: zones.length,
      });
    }
    return res.json({
      serviceable: true,
      pincode: pin,
      areaName: matched.areaName || `Pincode ${pin}`,
      etaText: matched.etaText || 'Same Day Delivery',
      extraFee: Number(matched.extraFee || 0),
      configuredZonesCount: zones.length,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Admin/Staff: Quote Rx-only or pending online order with medicines
// @route   PUT /api/storefront/orders/:id/quote
// @access  Private
const quoteOnlineOrder = async (req, res) => {
  try {
    const { items = [] } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Please add at least one medicine to quote' });
    }
    const order = await OnlineOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Online order not found' });
    }
    if (order.status === 'completed' || order.status === 'cancelled') {
      return res.status(400).json({ message: `Cannot quote an order that is already ${order.status}` });
    }

    const { settings, store } = await getStoreInfo();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const processedItems = [];
    let totalAmount = 0;

    for (const rawItem of items) {
      const qty = Math.max(1, Math.floor(Number(rawItem.quantity || 1)));
      const med = await Medicine.findById(rawItem.medicineId);
      if (!med) {
        return res.status(404).json({ message: 'Medicine not found' });
      }
      const isService = med.itemType === 'service';
      if (!isService && Number(med.quantity || 0) < qty) {
        return res.status(400).json({ message: `Only ${med.quantity} packs available for ${med.name}` });
      }
      const unitPrice = Number(med.price || 0);
      const gstRate = isService ? 0 : Number(med.gstRate ?? settings.defaultGSTRate ?? 12);
      const baseSub = Number((unitPrice * qty).toFixed(2));
      const gstAmt = settings.gstMode === 'inclusive' || isService ? 0 : Number(((baseSub * gstRate) / 100).toFixed(2));
      totalAmount += Number((baseSub + gstAmt).toFixed(2));

      processedItems.push({
        medicineId: med._id,
        medicineName: med.name,
        packType: isService ? 'Test' : med.packType || 'Strip',
        unitsPerPack: isService ? 1 : Number(med.unitsPerPack || 1),
        quantity: qty,
        price: unitPrice,
        mrp: Number(med.mrp || unitPrice),
        gstRate,
        subtotal: baseSub,
      });
    }

    const deliveryCharge =
      order.fulfillmentType === 'delivery' && totalAmount < store.freeDeliveryThreshold
        ? store.deliveryFee
        : 0;
    const discountAmount = Number(order.discountAmount || 0);
    const finalTotal = Math.max(0, Number((totalAmount + deliveryCharge - discountAmount).toFixed(2)));

    order.items = processedItems;
    order.deliveryCharge = deliveryCharge;
    order.totalAmount = finalTotal;
    order.quoteStatus = 'quoted';
    order.quotedAt = new Date();
    if (order.status === 'pending') {
      order.status = 'confirmed';
    }
    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Customer: Toggle 30-day refill reminder on an order
// @route   PUT /api/storefront/auth/orders/:id/refill
// @access  Customer Private
const toggleOrderRefill = async (req, res) => {
  try {
    const customer = req.storeCustomer;
    const order = await OnlineOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const ownsOrder =
      (order.customerId && String(order.customerId) === String(customer._id)) ||
      (customer.phone && order.customerPhone === customer.phone);
    if (!ownsOrder) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    order.isRefillSubscribed = !order.isRefillSubscribed;
    order.nextRefillDate = order.isRefillSubscribed
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      : undefined;
    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Customer: Accept quoted Rx order
// @route   PUT /api/storefront/auth/orders/:id/accept-quote
// @access  Customer Private
const acceptStoreCustomerQuote = async (req, res) => {
  try {
    const customer = req.storeCustomer;
    const order = await OnlineOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    const ownsOrder =
      (order.customerId && String(order.customerId) === String(customer._id)) ||
      (customer.phone && order.customerPhone === customer.phone);
    if (!ownsOrder) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    order.quoteStatus = 'accepted';
    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getPublicManifest,
  checkDeliveryPincode,
  getPublicCatalog,
  getPublicProduct,
  createPublicOrder,
  trackPublicOrders,
  getOnlineOrders,
  updateOnlineOrderStatus,
  quoteOnlineOrder,
  protectStoreCustomer,
  registerStoreCustomer,
  loginStoreCustomer,
  forgotStoreCustomerPassword,
  resetStoreCustomerPassword,
  getStoreCustomerMe,
  updateStoreCustomerMe,
  cancelStoreCustomerOrder,
  downloadStoreCustomerInvoice,
  toggleOrderRefill,
  acceptStoreCustomerQuote,
};
