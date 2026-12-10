const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const Medicine = require('../models/Medicine');
const StockAdjustment = require('../models/StockAdjustment');
const SupplierReturn = require('../models/SupplierReturn');
const Counter = require('../models/Counter');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all suppliers
// @route   GET /api/suppliers
// @access  Private
const getSuppliers = async (req, res) => {
  try {
    const { isActive, search, hasGst } = req.query;
    const conditions = [];

    if (isActive !== undefined && isActive !== '') {
      conditions.push({ isActive: isActive === 'true' });
    }

    if (hasGst === 'true') {
      conditions.push({ gstNumber: { $exists: true, $nin: ['', null] } });
    } else if (hasGst === 'false') {
      conditions.push({
        $or: [{ gstNumber: { $exists: false } }, { gstNumber: '' }, { gstNumber: null }],
      });
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      conditions.push({
        $or: [
          { supplierName: regex },
          { phone: regex },
          { email: regex },
          { city: regex },
          { gstNumber: regex },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const { isPaginated, page, limit, skip } = parsePagination(req.query, 10);

    if (isPaginated) {
      const [total, suppliers, allSuppliers, receivedPurchases] = await Promise.all([
        Supplier.countDocuments(filter),
        Supplier.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        Supplier.find({}).select('isActive gstNumber'),
        Purchase.find({ status: 'received' }).select('totalCost'),
      ]);

      let activeSuppliers = 0;
      let inactiveSuppliers = 0;
      let gstRegistered = 0;
      allSuppliers.forEach((s) => {
        if (s.isActive) activeSuppliers += 1;
        else inactiveSuppliers += 1;
        if (s.gstNumber && String(s.gstNumber).trim()) gstRegistered += 1;
      });

      const totalPurchaseVolume = receivedPurchases.reduce((sum, p) => sum + (p.totalCost || 0), 0);

      return res.json({
        data: suppliers,
        pagination: buildPaginationMeta(total, page, limit),
        summary: {
          totalSuppliers: allSuppliers.length,
          activeSuppliers,
          inactiveSuppliers,
          gstRegistered,
          totalPurchaseVolume,
        },
      });
    }

    const suppliers = await Supplier.find(filter).sort({ createdAt: -1 });
    res.json(suppliers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get supplier by ID (with live purchase, payment, SKU, and debit note analytics)
// @route   GET /api/suppliers/:id
// @access  Private
const getSupplierById = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    const [allPurchases, recentPurchases, medicinesCount, recentReturns] = await Promise.all([
      Purchase.find({ supplier: supplier._id })
        .select('totalCost amountPaid status paymentStatus')
        .lean(),
      Purchase.find({ supplier: supplier._id })
        .select('purchaseNumber totalCost amountPaid paymentStatus status createdAt medicines')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Medicine.countDocuments({ supplier: supplier._id, quantity: { $gt: 0 } }),
      SupplierReturn.find({ supplier: supplier._id })
        .select('debitNoteNumber totalAmount status reason createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    let receivedSpend = 0;
    let pendingDue = 0;
    allPurchases.forEach((p) => {
      if (p.status === 'received') {
        receivedSpend += Number(p.totalCost || 0);
      }
      if (p.status !== 'cancelled') {
        pendingDue += Math.max(0, Number(p.totalCost || 0) - Number(p.amountPaid || 0));
      }
    });

    const debitNotesTotal = recentReturns.reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);

    res.json({
      ...supplier.toObject(),
      stats: {
        totalOrders: allPurchases.length,
        receivedSpend: Number(receivedSpend.toFixed(2)),
        pendingDue: Number(pendingDue.toFixed(2)),
        medicinesCount,
        debitNotesTotal: Number(debitNotesTotal.toFixed(2)),
      },
      recentPurchases,
      recentReturns,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a supplier
// @route   POST /api/suppliers
// @access  Private
const createSupplier = async (req, res) => {
  try {
    const {
      supplierName,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      gstNumber,
      contactPerson,
      bankDetails,
    } = req.body;

    if (!supplierName || !phone || !address) {
      return res.status(400).json({
        message: 'Please provide supplierName, phone, and address',
      });
    }

    if (email && String(email).trim()) {
      const supplierExists = await Supplier.findOne({ email: String(email).trim().toLowerCase() });
      if (supplierExists) {
        return res.status(400).json({ message: 'Supplier with this email already exists' });
      }
    }

    const supplier = new Supplier({
      supplierName,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      gstNumber,
      contactPerson,
      bankDetails,
      isActive: true,
    });

    const createdSupplier = await supplier.save();
    res.status(201).json(createdSupplier);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update supplier
// @route   PUT /api/suppliers/:id
// @access  Private
const updateSupplier = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);

    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    if (req.body.supplierName) supplier.supplierName = req.body.supplierName;
    if (req.body.phone) supplier.phone = req.body.phone;
    if (req.body.email) supplier.email = req.body.email;
    if (req.body.address) supplier.address = req.body.address;
    if (req.body.city) supplier.city = req.body.city;
    if (req.body.state) supplier.state = req.body.state;
    if (req.body.pincode) supplier.pincode = req.body.pincode;
    if (req.body.gstNumber) supplier.gstNumber = req.body.gstNumber;
    if (req.body.contactPerson) supplier.contactPerson = req.body.contactPerson;
    if (req.body.bankDetails) supplier.bankDetails = req.body.bankDetails;
    if (req.body.isActive !== undefined) supplier.isActive = req.body.isActive;

    const updatedSupplier = await supplier.save();
    res.json(updatedSupplier);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete supplier
// @route   DELETE /api/suppliers/:id
// @access  Private
const deleteSupplier = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id);

    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    // Instead of completely deleting, mark as inactive
    supplier.isActive = false;
    await supplier.save();

    res.json({ message: 'Supplier deactivated' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const generateDebitNoteNumber = async () => {
  const counter = await Counter.findByIdAndUpdate(
    'debitNoteNumber',
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `DN${String(counter.seq).padStart(6, '0')}`;
};

// @desc    Get supplier expiry/damage returns (Debit Notes)
// @route   GET /api/suppliers/returns
// @access  Private
const getSupplierReturns = async (req, res) => {
  try {
    const returns = await SupplierReturn.find({})
      .populate('supplier', 'supplierName phone gstNumber')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(returns);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create supplier expiry/damage return (Debit Note) & deduct stock
// @route   POST /api/suppliers/returns
// @access  Private/Admin
const createSupplierReturn = async (req, res) => {
  try {
    const { supplierId, items, reason, notes } = req.body;
    if (!supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Please select a supplier and at least one medicine to return' });
    }

    const supplierDoc = await Supplier.findById(supplierId);
    if (!supplierDoc) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    const processedItems = [];
    let totalAmount = 0;

    for (const row of items) {
      const qty = Number(row.quantity);
      if (!row.medicineId || Number.isNaN(qty) || qty < 1) {
        return res.status(400).json({ message: 'Each return item must have a valid medicine and quantity >= 1' });
      }
      const medicine = await Medicine.findById(row.medicineId);
      if (!medicine) {
        return res.status(404).json({ message: 'Medicine not found' });
      }
      if (medicine.quantity < qty) {
        return res.status(400).json({
          message: `Insufficient stock for ${medicine.name}. Available: ${medicine.quantity}`,
        });
      }

      const unitCost =
        row.unitCost !== undefined && row.unitCost !== '' && !Number.isNaN(Number(row.unitCost))
          ? Number(row.unitCost)
          : Number(medicine.purchasePrice || medicine.price || 0);
      const subtotal = Number((qty * unitCost).toFixed(2));
      totalAmount += subtotal;

      const previousQuantity = medicine.quantity;
      medicine.quantity -= qty;
      await medicine.save();

      await StockAdjustment.create({
        medicineId: medicine._id,
        medicineName: medicine.name,
        batchNumber: medicine.batchNumber || '',
        type: reason === 'damaged' ? 'damage' : reason === 'expired' || reason === 'near_expiry' ? 'expiry' : 'other',
        delta: -qty,
        previousQuantity,
        newQuantity: medicine.quantity,
        reason: `Supplier Debit Note (${supplierDoc.supplierName}): ${notes || reason || 'expiry return'}`,
        adjustedBy: req.user._id,
      });

      processedItems.push({
        medicineId: medicine._id,
        medicineName: medicine.name,
        batchNumber: medicine.batchNumber || '',
        expiryDate: medicine.expiryDate,
        quantity: qty,
        unitCost,
        subtotal,
      });
    }

    const debitNoteNumber = await generateDebitNoteNumber();
    const created = await SupplierReturn.create({
      debitNoteNumber,
      supplier: supplierDoc._id,
      items: processedItems,
      totalAmount: Number(totalAmount.toFixed(2)),
      reason: ['expired', 'near_expiry', 'damaged', 'excess_stock'].includes(reason) ? reason : 'expired',
      notes: String(notes || '').trim(),
      createdBy: req.user._id,
    });

    await created.populate('supplier', 'supplierName phone gstNumber');
    await created.populate('createdBy', 'name');
    res.status(201).json(created);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark a supplier debit note as settled
// @route   PUT /api/suppliers/returns/:id/settle
// @access  Private/Admin
const settleSupplierReturn = async (req, res) => {
  try {
    const doc = await SupplierReturn.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Debit note not found' });
    }
    doc.status = 'settled';
    doc.settledAt = new Date();
    await doc.save();
    await doc.populate('supplier', 'supplierName phone gstNumber');
    await doc.populate('createdBy', 'name');
    res.json(doc);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierReturns,
  createSupplierReturn,
  settleSupplierReturn,
};
