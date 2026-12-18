const Purchase = require('../models/Purchase');
const Medicine = require('../models/Medicine');
const Supplier = require('../models/Supplier');
const Sale = require('../models/Sale');
const Settings = require('../models/Settings');
const Counter = require('../models/Counter');
const { generateBarcodeString } = require('../utils/barcodeGenerator');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { receivePurchaseBatch, deductStockFromBatches } = require('../utils/batchInventory');

const getInitialPurchaseSequence = async () => {
  try {
    const result = await Purchase.aggregate([
      { $match: { purchaseNumber: /^PO\d+$/ } },
      {
        $project: {
          num: {
            $toInt: { $substr: ['$purchaseNumber', 2, -1] },
          },
        },
      },
      { $group: { _id: null, maxSeq: { $max: '$num' } } },
    ]);
    return result?.[0]?.maxSeq || 0;
  } catch (error) {
    return 0;
  }
};

const generatePurchaseNumber = async () => {
  const initialSeq = await getInitialPurchaseSequence();
  await Counter.updateOne(
    { _id: 'purchaseNumber' },
    { $setOnInsert: { seq: initialSeq } },
    { upsert: true }
  );
  await Counter.updateOne(
    { _id: 'purchaseNumber' },
    { $max: { seq: initialSeq } }
  );
  const counter = await Counter.findOneAndUpdate(
    { _id: 'purchaseNumber' },
    { $inc: { seq: 1 } },
    { returnDocument: 'after' }
  );
  return `PO${String(counter?.seq || 1).padStart(6, '0')}`;
};

// @desc    Get all purchases with filters
// @route   GET /api/purchases
// @access  Private
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getPurchases = async (req, res) => {
  try {
    const { status, supplier, search, startDate, endDate } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (supplier) filter.supplier = supplier;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      const matchingSuppliers = await Supplier.find({ supplierName: regex }).select('_id');
      const matchingSupplierIds = matchingSuppliers.map((s) => s._id);
      filter.$or = [
        { purchaseNumber: regex },
        { notes: regex },
        { 'medicines.medicineName': regex },
        ...(matchingSupplierIds.length > 0 ? [{ supplier: { $in: matchingSupplierIds } }] : []),
      ];
    }

    const { isPaginated, page, limit, skip } = parsePagination(req.query, 10);

    if (isPaginated) {
      const [total, purchases, allPurchases] = await Promise.all([
        Purchase.countDocuments(filter),
        Purchase.find(filter)
          .populate('supplier')
          .populate('medicines.medicineId')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Purchase.find({}).select('status totalCost'),
      ]);

      let pendingCount = 0;
      let pendingSpend = 0;
      let receivedCount = 0;
      let receivedSpend = 0;
      let cancelledCount = 0;

      allPurchases.forEach((p) => {
        if (p.status === 'pending') {
          pendingCount += 1;
          pendingSpend += p.totalCost || 0;
        } else if (p.status === 'received') {
          receivedCount += 1;
          receivedSpend += p.totalCost || 0;
        } else if (p.status === 'cancelled') {
          cancelledCount += 1;
        }
      });

      return res.json({
        data: purchases,
        pagination: buildPaginationMeta(total, page, limit),
        summary: {
          totalOrders: allPurchases.length,
          pendingCount,
          pendingSpend,
          receivedCount,
          receivedSpend,
          cancelledCount,
        },
      });
    }

    const purchases = await Purchase.find(filter)
      .populate('supplier')
      .populate('medicines.medicineId')
      .sort({ createdAt: -1 });
    res.json(purchases);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get purchase by ID
// @route   GET /api/purchases/:id
// @access  Private
const getPurchaseById = async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id)
      .populate('supplier')
      .populate('medicines.medicineId');

    if (purchase) {
      res.json(purchase);
    } else {
      res.status(404).json({ message: 'Purchase not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a purchase
// @route   POST /api/purchases
// @access  Private/Admin
const createPurchase = async (req, res) => {
  try {
    const { supplier, medicines, notes, status = 'pending', invoiceImageUrl = '' } = req.body;

    if (!supplier) {
      return res.status(400).json({ message: 'Supplier is required' });
    }

    if (!medicines || !Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ message: 'At least one medicine item is required' });
    }

    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
    }

    const processedMedicines = [];
    let computedTotalCost = 0;
    let computedTotalGst = 0;
    const schemeEnabled = Boolean(settings.purchaseSchemeEnabled);

    for (const item of medicines) {
      const qty = Number(item.quantity);
      const price = Number(item.price);

      if (Number.isNaN(qty) || qty < 1 || Number.isNaN(price) || price < 0) {
        return res.status(400).json({ message: 'Each item requires a valid quantity >= 1 and price >= 0' });
      }

      let medicine = null;

      if (item.medicineId) {
        medicine = await Medicine.findById(item.medicineId);
        if (!medicine) {
          return res.status(404).json({ message: `Medicine not found for ID ${item.medicineId}` });
        }
      } else {
        if (!item.medicineName || !item.batchNumber || !item.category || !item.expiryDate) {
          return res.status(400).json({
            message: 'New medicine items require name, category, batch number, and expiry date',
          });
        }
        // Check if batch+supplier already exists; reuse if so
        medicine = await Medicine.findOne({
          batchNumber: String(item.batchNumber).trim(),
          supplier,
        });

        if (!medicine) {
          const expiry = new Date(item.expiryDate);
          if (Number.isNaN(expiry.getTime())) {
            return res.status(400).json({ message: `Invalid expiry date for ${item.medicineName}` });
          }
          medicine = new Medicine({
            name: String(item.medicineName).trim(),
            category: String(item.category).trim(),
            batchNumber: String(item.batchNumber).trim(),
            price,
            quantity: 0,
            expiryDate: item.expiryDate,
            supplier,
            reorderLevel: settings.defaultReorderLevel ?? 10,
            gstRate:
              item.gstRate !== undefined && item.gstRate !== ''
                ? Number(item.gstRate)
                : settings.defaultGSTRate ?? 18,
            barcode: settings.barcodeEnabled ? generateBarcodeString(item.medicineName) : undefined,
          });
          await medicine.save();
        }
      }

      const freeQty = schemeEnabled && !Number.isNaN(Number(item.freeQuantity))
        ? Math.max(0, Number(item.freeQuantity || 0))
        : 0;
      const itemGstRate = schemeEnabled && !Number.isNaN(Number(item.gstRate))
        ? Math.max(0, Math.min(100, Number(item.gstRate || 0)))
        : 0;
      const baseSubtotal = Number((qty * price).toFixed(2));
      const itemGstAmount = Number(((baseSubtotal * itemGstRate) / 100).toFixed(2));
      const itemSubtotal = Number((baseSubtotal + itemGstAmount).toFixed(2));
      computedTotalCost += itemSubtotal;
      computedTotalGst += itemGstAmount;

      const packsPerPurchaseUnit = Math.max(1, Number(item.packsPerPurchaseUnit || 1));
      const purchaseUnit = String(item.purchaseUnit || medicine.packType || 'Strip').trim();
      const totalPacksAdded = Number(((qty + freeQty) * packsPerPurchaseUnit).toFixed(4));
      const lineBatchNumber = String(item.batchNumber || medicine.batchNumber || '').trim();
      const lineExpiryDate = item.expiryDate ? new Date(item.expiryDate) : medicine.expiryDate;

      processedMedicines.push({
        medicineId: medicine._id,
        medicineName: medicine.name,
        batchNumber: lineBatchNumber,
        expiryDate: lineExpiryDate,
        purchaseUnit,
        packsPerPurchaseUnit,
        quantity: qty,
        freeQuantity: freeQty,
        price,
        gstRate: itemGstRate,
        gstAmount: itemGstAmount,
        subtotal: itemSubtotal,
      });

      item._receiveMeta = {
        medicine,
        batchNumber: lineBatchNumber,
        expiryDate: lineExpiryDate,
        packsAdded: totalPacksAdded,
        purchaseUnit,
        packsPerPurchaseUnit,
        unitCost: packsPerPurchaseUnit > 1 ? Number((price / packsPerPurchaseUnit).toFixed(2)) : price,
      };
    }

    const purchaseNumber = await generatePurchaseNumber();
    const totalCost =
      req.body.totalCost !== undefined && Number(req.body.totalCost) > 0
        ? Number(req.body.totalCost)
        : computedTotalCost;

    const purchase = new Purchase({
      purchaseNumber,
      supplier,
      medicines: processedMedicines,
      totalGstAmount: Number(computedTotalGst.toFixed(2)),
      totalCost,
      notes: notes || '',
      invoiceImageUrl: invoiceImageUrl ? String(invoiceImageUrl).trim() : '',
      status: ['pending', 'received', 'cancelled'].includes(status) ? status : 'pending',
      inventoryAdjusted: status === 'received',
    });

    const createdPurchase = await purchase.save();
    if (status === 'received') {
      for (const rawItem of medicines) {
        if (rawItem._receiveMeta) {
          await receivePurchaseBatch({
            ...rawItem._receiveMeta,
            purchaseId: createdPurchase._id,
            supplierId: supplier,
            purchaseNumber,
            performedBy: req.user?._id,
          });
        }
      }
    }
    await createdPurchase.populate('supplier');
    await createdPurchase.populate('medicines.medicineId');

    res.status(201).json(createdPurchase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update purchase status
// @route   PUT /api/purchases/:id
// @access  Private/Admin
const updatePurchaseStatus = async (req, res) => {
  try {
    const { status, notes, invoiceImageUrl } = req.body;
    const purchase = await Purchase.findById(req.params.id);

    if (!purchase) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    const previousStatus = purchase.status;
    const nextStatus = status || purchase.status;

    if (notes !== undefined) {
      purchase.notes = notes;
    }
    if (invoiceImageUrl !== undefined) {
      purchase.invoiceImageUrl = String(invoiceImageUrl || '').trim();
    }

    if (previousStatus !== nextStatus) {
      if (nextStatus === 'received' && !purchase.inventoryAdjusted) {
        for (const item of purchase.medicines) {
          const medicine = await Medicine.findById(item.medicineId);
          if (!medicine) {
            return res.status(404).json({ message: 'Medicine not found for purchase item' });
          }
          const packsPerUnit = Math.max(1, Number(item.packsPerPurchaseUnit || 1));
          const addStockQty = Number(((Number(item.quantity || 0) + Number(item.freeQuantity || 0)) * packsPerUnit).toFixed(4));
          await receivePurchaseBatch({
            medicine,
            batchNumber: item.batchNumber || medicine.batchNumber,
            expiryDate: item.expiryDate || medicine.expiryDate,
            packsAdded: addStockQty,
            purchaseUnit: item.purchaseUnit || medicine.packType || 'Strip',
            packsPerPurchaseUnit: packsPerUnit,
            unitCost: packsPerUnit > 1 ? Number((Number(item.price || 0) / packsPerUnit).toFixed(2)) : Number(item.price || 0),
            purchaseId: purchase._id,
            supplierId: purchase.supplier,
            purchaseNumber: purchase.purchaseNumber,
            performedBy: req.user?._id,
          });
        }
        purchase.inventoryAdjusted = true;
      }

      if (previousStatus === 'received' && nextStatus !== 'received' && purchase.inventoryAdjusted) {
        for (const item of purchase.medicines) {
          const medicine = await Medicine.findById(item.medicineId);
          if (!medicine) {
            return res.status(404).json({ message: 'Medicine not found for purchase item' });
          }
          const packsPerUnit = Math.max(1, Number(item.packsPerPurchaseUnit || 1));
          const reverseStockQty = Number(((Number(item.quantity || 0) + Number(item.freeQuantity || 0)) * packsPerUnit).toFixed(4));
          await deductStockFromBatches({
            medicine,
            packQtyRequired: reverseStockQty,
            method: 'LIFO',
            referenceType: 'PurchaseReversal',
            referenceNumber: purchase.purchaseNumber,
            performedBy: req.user?._id,
          });
        }
        purchase.inventoryAdjusted = false;
      }
    }

    purchase.status = nextStatus;
    const updatedPurchase = await purchase.save();
    await updatedPurchase.populate('supplier');
    await updatedPurchase.populate('medicines.medicineId');

    res.json(updatedPurchase);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete purchase
// @route   DELETE /api/purchases/:id
// @access  Private/Admin
const deletePurchase = async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id);

    if (!purchase) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    if (purchase.status === 'received') {
      return res.status(400).json({
        message: 'Cannot delete received purchase. Please update status first.',
      });
    }

    await Purchase.deleteOne({ _id: req.params.id });
    res.json({ message: 'Purchase deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Record payment for a purchase order
// @route   POST /api/purchases/:id/payment
// @access  Private/Admin
const recordPurchasePayment = async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    const method = ['cash', 'bank', 'upi', 'cheque'].includes(req.body?.method)
      ? req.body.method
      : 'bank';
    const reference = String(req.body?.reference || '').trim();
    const note = String(req.body?.note || '').trim();

    if (Number.isNaN(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0' });
    }

    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) {
      return res.status(404).json({ message: 'Purchase not found' });
    }
    if (purchase.status === 'cancelled') {
      return res.status(400).json({ message: 'Cannot record payment for a cancelled purchase order' });
    }

    const totalCost = Number(purchase.totalCost || 0);
    const currentPaid = Number(purchase.amountPaid || 0);
    const remaining = Math.max(0, Number((totalCost - currentPaid).toFixed(2)));

    if (remaining <= 0) {
      return res.status(400).json({ message: 'This purchase order is already fully paid' });
    }
    if (amount > remaining + 0.01) {
      return res.status(400).json({ message: `Payment exceeds remaining due amount (${remaining.toFixed(2)})` });
    }

    const nextPaid = Math.min(totalCost, Number((currentPaid + amount).toFixed(2)));
    purchase.amountPaid = nextPaid;
    purchase.paymentStatus = nextPaid >= totalCost - 0.01 ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
    purchase.paymentHistory.push({
      amount,
      method,
      reference,
      note,
      paidAt: new Date(),
      recordedBy: req.user._id,
    });

    const updated = await purchase.save();
    await updated.populate('supplier');
    await updated.populate('medicines.medicineId');
    await updated.populate('paymentHistory.recordedBy', 'name');

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get smart reorder suggestions grouped by supplier (low stock + fast moving)
// @route   GET /api/purchases/reorder-suggestions
// @access  Private/Admin
const getReorderSuggestions = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [medicines, recentSales, pendingPurchases] = await Promise.all([
      Medicine.find({ itemType: { $ne: 'service' }, supplier: { $ne: null } })
        .populate('supplier', 'supplierName phone email')
        .sort({ quantity: 1 }),
      Sale.find({ status: 'completed', createdAt: { $gte: thirtyDaysAgo } }).select('items.medicineId items.quantity items.saleUnit items.unitsPerPack'),
      Purchase.find({ status: 'pending' }).select('medicines.medicineId'),
    ]);

    const sold30dMap = {};
    recentSales.forEach((sale) => {
      (sale.items || []).forEach((it) => {
        const mid = String(it.medicineId || '');
        if (!mid) return;
        const upp = Math.max(1, Number(it.unitsPerPack || 1));
        const packEq = it.saleUnit === 'loose' && upp > 1 ? Number(it.quantity || 0) / upp : Number(it.quantity || 0);
        sold30dMap[mid] = (sold30dMap[mid] || 0) + packEq;
      });
    });

    const pendingMedIds = new Set();
    pendingPurchases.forEach((p) => {
      (p.medicines || []).forEach((m) => {
        if (m.medicineId) pendingMedIds.add(String(m.medicineId));
      });
    });

    const groupsMap = {};
    medicines.forEach((med) => {
      if (!med.supplier?._id) return;
      const mid = String(med._id);
      const qty = Number(med.quantity || 0);
      const reorderLvl = Number(med.reorderLevel ?? 10);
      const sold30d = Number((sold30dMap[mid] || 0).toFixed(1));
      const dailyVelocity = sold30d / 30;
      const daysLeft = dailyVelocity > 0 ? qty / dailyVelocity : 999;

      const isLow = qty <= reorderLvl;
      const isFastMovingRisk = dailyVelocity > 0 && daysLeft <= 7;
      if (!isLow && !isFastMovingRisk) return;

      const targetStock = Math.max(reorderLvl * 2, Math.ceil(dailyVelocity * 15), 10);
      const suggestedQty = Math.max(1, Math.ceil(targetStock - qty));
      const unitCost = Number(med.purchasePrice || 0) > 0 ? Number(med.purchasePrice) : Number((Number(med.price || 0) * 0.7).toFixed(2));
      const sid = String(med.supplier._id);

      if (!groupsMap[sid]) {
        groupsMap[sid] = {
          supplierId: sid,
          supplierName: med.supplier.supplierName,
          phone: med.supplier.phone || '',
          items: [],
          estimatedCost: 0,
        };
      }

      groupsMap[sid].items.push({
        medicineId: mid,
        medicineName: med.name,
        batchNumber: med.batchNumber || '',
        currentQty: qty,
        reorderLevel: reorderLvl,
        sold30d,
        daysLeft: dailyVelocity > 0 ? Math.max(0, Math.round(daysLeft)) : null,
        hasPendingPo: pendingMedIds.has(mid),
        suggestedQty,
        unitCost,
        gstRate: Number(med.gstRate ?? 12),
      });
      groupsMap[sid].estimatedCost = Number(
        (groupsMap[sid].estimatedCost + suggestedQty * unitCost).toFixed(2)
      );
    });

    const groups = Object.values(groupsMap).sort((a, b) => b.items.length - a.items.length);
    const totalItems = groups.reduce((s, g) => s + g.items.length, 0);

    res.json({
      totalSuppliers: groups.length,
      totalItems,
      groups,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getPurchases,
  getPurchaseById,
  createPurchase,
  updatePurchaseStatus,
  deletePurchase,
  recordPurchasePayment,
  getReorderSuggestions,
};
