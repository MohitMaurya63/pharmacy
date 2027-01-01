const fs = require('fs');
const path = require('path');
const Medicine = require('../models/Medicine');
const Supplier = require('../models/Supplier');
const StockAdjustment = require('../models/StockAdjustment');
const Settings = require('../models/Settings');
const { generateBarcodeString } = require('../utils/barcodeGenerator');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { adjustStockBatches } = require('../utils/batchInventory');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getAppSettings = async () => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
  }
  return settings;
};

// @desc    Get all medicines with filters
// @route   GET /api/medicines
// @access  Private
const getMedicines = async (req, res) => {
  try {
    const { category, supplier, search, lowStock, expiring, expired, inStock, excludeExpired, sort, itemType } = req.query;
    const settings = await getAppSettings();
    const filter = {};
    const sortOption = sort === 'fefo' ? { expiryDate: 1, name: 1 } : { createdAt: -1 };

    if (itemType === 'service') {
      filter.itemType = 'service';
    } else if (itemType === 'medicine') {
      filter.itemType = { $ne: 'service' };
    }

    if (category) filter.category = category;
    if (supplier) filter.supplier = supplier;
    if (lowStock === 'true') {
      filter.itemType = { $ne: 'service' };
      filter.$expr = { $lte: ['$quantity', '$reorderLevel'] };
    }
    if (inStock === 'true' && itemType !== 'service') {
      if (itemType === 'medicine') {
        filter.quantity = { $gt: 0 };
      } else {
        filter.$and = filter.$and || [];
        filter.$and.push({
          $or: [{ itemType: 'service' }, { quantity: { $gt: 0 } }],
        });
      }
    }

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    if (expired === 'true') {
      filter.itemType = { $ne: 'service' };
      filter.expiryDate = { $lt: startOfToday };
    } else if (expiring === 'true') {
      filter.itemType = { $ne: 'service' };
      const daysAhead = settings.expiryAlertDays || 30;
      const expiryLimit = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
      filter.expiryDate = { $gte: startOfToday, $lte: expiryLimit };
    } else if (excludeExpired === 'true') {
      const endOfToday = new Date(now);
      endOfToday.setHours(23, 59, 59, 999);
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          {
            itemType: 'service',
            $and: [
              { $or: [{ validFrom: { $exists: false } }, { validFrom: null }, { validFrom: { $lte: endOfToday } }] },
              { $or: [{ validTo: { $exists: false } }, { validTo: null }, { validTo: { $gte: startOfToday } }] },
            ],
          },
          { itemType: { $ne: 'service' }, isExpired: { $ne: true }, expiryDate: { $gte: startOfToday } },
        ],
      });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: regex },
        { batchNumber: regex },
        { category: regex },
        { barcode: regex },
        { hsnCode: regex },
        { rackLocation: regex },
        { manufacturer: regex },
        { genericSalt: regex },
      ];
    }

    const { isPaginated, page, limit, skip } = parsePagination(req.query, 10);

    if (isPaginated) {
      const expiryAlertDays = settings.expiryAlertDays || 30;
      const alertLimit = new Date(startOfToday.getTime() + expiryAlertDays * 24 * 60 * 60 * 1000);

      const [total, medicines, allMedicines] = await Promise.all([
        Medicine.countDocuments(filter),
        Medicine.find(filter)
          .populate('supplier')
          .sort(sortOption)
          .skip(skip)
          .limit(limit),
        Medicine.find({}).select('itemType quantity price reorderLevel expiryDate isExpired'),
      ]);

      let totalStockUnits = 0;
      let totalInventoryValue = 0;
      let lowStockCount = 0;
      let outOfStockCount = 0;
      let expiringCount = 0;
      let expiredCount = 0;
      let totalServices = 0;
      let totalMedicineSkus = 0;

      allMedicines.forEach((m) => {
        if (m.itemType === 'service') {
          totalServices += 1;
          return;
        }
        totalMedicineSkus += 1;
        const qty = Number(m.quantity || 0);
        const price = Number(m.price || 0);
        const reorder = Number(m.reorderLevel ?? 10);
        totalStockUnits += qty;
        totalInventoryValue += qty * price;
        if (qty <= 0) outOfStockCount += 1;
        if (qty <= reorder) lowStockCount += 1;
        const exp = new Date(m.expiryDate);
        if (exp < startOfToday || m.isExpired) {
          expiredCount += 1;
        } else if (exp <= alertLimit) {
          expiringCount += 1;
        }
      });

      return res.json({
        data: medicines,
        pagination: buildPaginationMeta(total, page, limit),
        summary: {
          totalMedicines: totalMedicineSkus,
          totalServices,
          totalStockUnits,
          totalInventoryValue,
          lowStockCount,
          outOfStockCount,
          expiringCount,
          expiredCount,
          expiryAlertDays,
        },
      });
    }

    const medicines = await Medicine.find(filter).populate('supplier').sort(sortOption);
    res.json(medicines);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get medicine by ID
// @route   GET /api/medicines/:id
// @access  Private
const getMedicineById = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id).populate('supplier');
    if (medicine) {
      res.json(medicine);
    } else {
      res.status(404).json({ message: 'Medicine not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const normalizeCompositions = (rawCompositions, fallbackSalt = '') => {
  if (Array.isArray(rawCompositions)) {
    const cleaned = rawCompositions
      .map((c) => ({
        saltName: String(c?.saltName || '').trim(),
        strength: String(c?.strength || '').trim(),
      }))
      .filter((c) => c.saltName.length > 0);
    if (cleaned.length > 0) {
      const joined = cleaned
        .map((c) => (c.strength ? `${c.saltName} ${c.strength}` : c.saltName))
        .join(' + ');
      return { compositions: cleaned, genericSalt: joined };
    }
  }
  return {
    compositions: [],
    genericSalt: String(fallbackSalt || '').trim(),
  };
};

// @desc    Create a medicine
// @route   POST /api/medicines
// @access  Private/Admin
const createMedicine = async (req, res) => {
  try {
    const {
      name,
      category,
      batchNumber,
      price,
      purchasePrice,
      mrp,
      quantity,
      expiryDate,
      supplier,
      description,
      reorderLevel,
      gstRate,
      barcode,
      hsnCode,
      rackLocation,
      manufacturer,
      genericSalt,
      scheduleType,
      imageUrl,
      itemType: rawItemType,
      sampleType,
      normalRange,
      turnaroundTime,
    } = req.body;

    const itemType = rawItemType === 'service' ? 'service' : 'medicine';
    const isService = itemType === 'service';

    if (!name || !category) {
      return res.status(400).json({ message: 'Name and category are required' });
    }
    const rawQty = isService ? 0 : Number(quantity || 0);
    if (!isService && !supplier) {
      return res.status(400).json({ message: 'Supplier is required for medicines' });
    }
    if (!isService && rawQty > 0 && !String(batchNumber || '').trim()) {
      return res.status(400).json({ message: 'Batch number is required when opening quantity is greater than 0' });
    }

    const settings = await getAppSettings();
    const parsedPrice = Number(price);
    const parsedPurchasePrice =
      purchasePrice !== undefined && purchasePrice !== '' ? Number(purchasePrice) : 0;
    const parsedMrp = mrp !== undefined && mrp !== '' ? Number(mrp) : parsedPrice;
    const parsedQuantity = isService ? 0 : Number(quantity);
    const parsedGst =
      gstRate !== undefined && gstRate !== ''
        ? Number(gstRate)
        : isService
          ? 0
          : settings.defaultGSTRate ?? 18;
    const parsedReorder = isService
      ? 0
      : reorderLevel !== undefined && reorderLevel !== ''
        ? Number(reorderLevel)
        : settings.defaultReorderLevel ?? 10;

    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({ message: 'Price must be a non-negative number' });
    }
    if (Number.isNaN(parsedPurchasePrice) || parsedPurchasePrice < 0) {
      return res.status(400).json({ message: 'Purchase price must be a non-negative number' });
    }
    if (Number.isNaN(parsedMrp) || parsedMrp < 0) {
      return res.status(400).json({ message: 'MRP must be a non-negative number' });
    }
    if (Number.isNaN(parsedQuantity) || parsedQuantity < 0) {
      return res.status(400).json({ message: 'Quantity cannot be negative' });
    }
    if (Number.isNaN(parsedGst) || parsedGst < 0 || parsedGst > 100) {
      return res.status(400).json({ message: 'GST rate must be between 0 and 100' });
    }
    if (Number.isNaN(parsedReorder) || parsedReorder < 0) {
      return res.status(400).json({ message: 'Reorder level cannot be negative' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let expiry = null;
    const trimmedBatch = String(batchNumber || '').trim();
    if (!isService) {
      if (expiryDate) {
        expiry = new Date(expiryDate);
        if (Number.isNaN(expiry.getTime())) {
          return res.status(400).json({ message: 'Expiry date is invalid' });
        }
        if (expiry < today) {
          return res.status(400).json({ message: 'Expiry date cannot be in the past' });
        }
      } else if (parsedQuantity > 0) {
        return res.status(400).json({ message: 'Expiry date is required when opening quantity is greater than 0' });
      }

      if (trimmedBatch) {
        const medicineExists = await Medicine.findOne({
          itemType: { $ne: 'service' },
          batchNumber: trimmedBatch,
          supplier,
        });
        if (medicineExists) {
          return res.status(400).json({ message: 'Medicine with this batch number already exists for the supplier' });
        }
      }
    }

    const normalizedBarcode =
      barcode && String(barcode).trim()
        ? String(barcode).trim()
        : !isService && settings.barcodeEnabled
          ? generateBarcodeString(name)
          : undefined;

    if (normalizedBarcode) {
      const barcodeExists = await Medicine.findOne({ barcode: normalizedBarcode });
      if (barcodeExists) {
        return res.status(400).json({ message: 'Barcode already exists for another item' });
      }
    }

    const validSchedule = ['OTC', 'H', 'H1', 'X'].includes(scheduleType) ? scheduleType : 'OTC';

    const { compositions: normalizedComps, genericSalt: resolvedSalt } = normalizeCompositions(
      req.body.compositions,
      req.body.genericSalt
    );

    const medicine = new Medicine({
      itemType,
      sampleType: sampleType !== undefined ? String(sampleType).trim() : '',
      normalRange: normalRange !== undefined ? String(normalRange).trim() : '',
      turnaroundTime: turnaroundTime !== undefined ? String(turnaroundTime).trim() : '',
      isCombo: isService && Boolean(req.body.isCombo),
      validFrom: isService && req.body.validFrom ? new Date(req.body.validFrom) : undefined,
      validTo: isService && req.body.validTo ? new Date(req.body.validTo) : undefined,
      name: String(name).trim(),
      category: String(category).trim(),
      batchNumber: isService ? '' : trimmedBatch,
      price: parsedPrice,
      purchasePrice: parsedPurchasePrice,
      mrp: parsedMrp,
      wholesalePrice:
        !isService &&
        req.body.wholesalePrice !== undefined &&
        req.body.wholesalePrice !== '' &&
        !Number.isNaN(Number(req.body.wholesalePrice)) &&
        Number(req.body.wholesalePrice) >= 0
          ? Number(req.body.wholesalePrice)
          : 0,
      quantity: parsedQuantity,
      expiryDate: isService || !expiryDate ? undefined : expiryDate,
      supplier: isService ? undefined : supplier,
      description: description !== undefined ? String(description).trim() : '',
      reorderLevel: parsedReorder,
      isExpired: isService || !expiry ? false : expiry < today,
      gstRate: parsedGst,
      barcode: normalizedBarcode,
      hsnCode: hsnCode !== undefined ? String(hsnCode).trim() : '',
      rackLocation: rackLocation !== undefined ? String(rackLocation).trim() : '',
      manufacturer: manufacturer !== undefined ? String(manufacturer).trim() : '',
      genericSalt: resolvedSalt,
      compositions: normalizedComps,
      scheduleType: isService ? 'OTC' : validSchedule,
      imageUrl: req.body.imageUrl !== undefined ? String(req.body.imageUrl || '').trim() : '',
      packType: isService ? 'Test' : req.body.packType ? String(req.body.packType).trim() : 'Strip',
      unitsPerPack:
        !isService &&
        req.body.unitsPerPack !== undefined &&
        !Number.isNaN(Number(req.body.unitsPerPack)) &&
        Number(req.body.unitsPerPack) >= 1
          ? Number(req.body.unitsPerPack)
          : 1,
      allowLooseSale: !isService && Boolean(req.body.allowLooseSale) && Number(req.body.unitsPerPack || 1) > 1,
    });

    const createdMedicine = await medicine.save();
    await createdMedicine.populate('supplier');
    res.status(201).json(createdMedicine);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a medicine
// @route   PUT /api/medicines/:id
// @access  Private/Admin
const updateMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    const nextItemType = req.body.itemType === 'service' ? 'service' : req.body.itemType === 'medicine' ? 'medicine' : (medicine.itemType || 'medicine');
    const isService = nextItemType === 'service';
    medicine.itemType = nextItemType;

    if (req.body.sampleType !== undefined) medicine.sampleType = String(req.body.sampleType).trim();
    if (req.body.normalRange !== undefined) medicine.normalRange = String(req.body.normalRange).trim();
    if (req.body.turnaroundTime !== undefined) medicine.turnaroundTime = String(req.body.turnaroundTime).trim();
    if (req.body.isCombo !== undefined) medicine.isCombo = isService && Boolean(req.body.isCombo);
    if (req.body.validFrom !== undefined) {
      medicine.validFrom = isService && req.body.validFrom ? new Date(req.body.validFrom) : undefined;
    }
    if (req.body.validTo !== undefined) {
      medicine.validTo = isService && req.body.validTo ? new Date(req.body.validTo) : undefined;
    }

    const nextBatch = isService ? '' : (req.body.batchNumber ? String(req.body.batchNumber).trim() : medicine.batchNumber);
    const nextSupplier = isService ? undefined : (req.body.supplier || medicine.supplier);

    if (!isService && (req.body.batchNumber || req.body.supplier)) {
      const existing = await Medicine.findOne({
        _id: { $ne: medicine._id },
        itemType: { $ne: 'service' },
        batchNumber: nextBatch,
        supplier: nextSupplier,
      });
      if (existing) {
        return res.status(400).json({ message: 'Medicine with this batch number already exists for the supplier' });
      }
    }

    if (req.body.price !== undefined) {
      const parsedPrice = Number(req.body.price);
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ message: 'Price must be a non-negative number' });
      }
      medicine.price = parsedPrice;
    }

    if (req.body.purchasePrice !== undefined && req.body.purchasePrice !== '') {
      const parsedPurchasePrice = Number(req.body.purchasePrice);
      if (Number.isNaN(parsedPurchasePrice) || parsedPurchasePrice < 0) {
        return res.status(400).json({ message: 'Purchase price must be a non-negative number' });
      }
      medicine.purchasePrice = parsedPurchasePrice;
    }

    if (req.body.mrp !== undefined && req.body.mrp !== '') {
      const parsedMrp = Number(req.body.mrp);
      if (Number.isNaN(parsedMrp) || parsedMrp < 0) {
        return res.status(400).json({ message: 'MRP must be a non-negative number' });
      }
      medicine.mrp = parsedMrp;
    }

    if (req.body.quantity !== undefined) {
      const parsedQuantity = Number(req.body.quantity);
      if (Number.isNaN(parsedQuantity) || parsedQuantity < 0) {
        return res.status(400).json({ message: 'Quantity cannot be negative' });
      }
      medicine.quantity = parsedQuantity;
    }

    if (req.body.gstRate !== undefined && req.body.gstRate !== '') {
      const parsedGst = Number(req.body.gstRate);
      if (Number.isNaN(parsedGst) || parsedGst < 0 || parsedGst > 100) {
        return res.status(400).json({ message: 'GST rate must be between 0 and 100' });
      }
      medicine.gstRate = parsedGst;
    }

    if (req.body.reorderLevel !== undefined && req.body.reorderLevel !== '') {
      const parsedReorder = Number(req.body.reorderLevel);
      if (Number.isNaN(parsedReorder) || parsedReorder < 0) {
        return res.status(400).json({ message: 'Reorder level cannot be negative' });
      }
      medicine.reorderLevel = parsedReorder;
    }

    if (isService) {
      medicine.expiryDate = undefined;
      medicine.isExpired = false;
      medicine.quantity = 0;
    } else if (req.body.expiryDate) {
      const expiry = new Date(req.body.expiryDate);
      if (Number.isNaN(expiry.getTime())) {
        return res.status(400).json({ message: 'Expiry date is invalid' });
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (expiry < today) {
        return res.status(400).json({ message: 'Expiry date cannot be in the past' });
      }
      medicine.expiryDate = req.body.expiryDate;
    }

    if (req.body.barcode !== undefined) {
      const trimmedBarcode = String(req.body.barcode || '').trim();
      if (trimmedBarcode) {
        const barcodeExists = await Medicine.findOne({
          _id: { $ne: medicine._id },
          barcode: trimmedBarcode,
        });
        if (barcodeExists) {
          return res.status(400).json({ message: 'Barcode already exists for another medicine' });
        }
        medicine.barcode = trimmedBarcode;
      } else {
        medicine.barcode = undefined;
      }
    }

    if (req.body.name) medicine.name = String(req.body.name).trim();
    if (req.body.category) medicine.category = String(req.body.category).trim();
    medicine.batchNumber = nextBatch;
    medicine.supplier = nextSupplier;
    if (req.body.description !== undefined) {
      medicine.description = String(req.body.description).trim();
    }
    if (req.body.hsnCode !== undefined) {
      medicine.hsnCode = String(req.body.hsnCode).trim();
    }
    if (req.body.rackLocation !== undefined) {
      medicine.rackLocation = String(req.body.rackLocation).trim();
    }
    if (req.body.manufacturer !== undefined) {
      medicine.manufacturer = String(req.body.manufacturer).trim();
    }
    if (req.body.wholesalePrice !== undefined && req.body.wholesalePrice !== '') {
      const parsedWp = Number(req.body.wholesalePrice);
      if (!Number.isNaN(parsedWp) && parsedWp >= 0) {
        medicine.wholesalePrice = parsedWp;
      }
    }
    if (req.body.compositions !== undefined) {
      const { compositions: normalizedComps, genericSalt: resolvedSalt } = normalizeCompositions(
        req.body.compositions,
        req.body.genericSalt !== undefined ? req.body.genericSalt : medicine.genericSalt
      );
      medicine.compositions = normalizedComps;
      medicine.genericSalt = resolvedSalt;
    } else if (req.body.genericSalt !== undefined) {
      medicine.genericSalt = String(req.body.genericSalt).trim();
    }
    if (req.body.scheduleType !== undefined && ['OTC', 'H', 'H1', 'X'].includes(req.body.scheduleType)) {
      medicine.scheduleType = req.body.scheduleType;
    }
    if (req.body.imageUrl !== undefined) {
      medicine.imageUrl = String(req.body.imageUrl || '').trim();
    }
    if (req.body.packType !== undefined) {
      medicine.packType = String(req.body.packType || 'Strip').trim() || 'Strip';
    }
    if (req.body.unitsPerPack !== undefined && req.body.unitsPerPack !== '') {
      const parsedUpp = Number(req.body.unitsPerPack);
      if (!Number.isNaN(parsedUpp) && parsedUpp >= 1) {
        medicine.unitsPerPack = parsedUpp;
      }
    }
    if (req.body.allowLooseSale !== undefined) {
      medicine.allowLooseSale = Boolean(req.body.allowLooseSale) && Number(medicine.unitsPerPack || 1) > 1;
    } else if (Number(medicine.unitsPerPack || 1) <= 1) {
      medicine.allowLooseSale = false;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    medicine.isExpired = !isService && medicine.expiryDate ? new Date(medicine.expiryDate) < today : false;

    const updatedMedicine = await medicine.save();
    await updatedMedicine.populate('supplier');
    res.json(updatedMedicine);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a medicine
// @route   DELETE /api/medicines/:id
// @access  Private/Admin
const deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (medicine) {
      await Medicine.deleteOne({ _id: req.params.id });
      res.json({ message: 'Medicine removed' });
    } else {
      res.status(404).json({ message: 'Medicine not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get expiring medicines
// @route   GET /api/medicines/expiry/alert
// @access  Private
const getExpiringMedicines = async (req, res) => {
  try {
    const settings = await getAppSettings();
    const daysAhead = Number(req.query.days) || settings.expiryAlertDays || 30;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiryDate = new Date(today.getTime() + daysAhead * 24 * 60 * 60 * 1000);

    const medicines = await Medicine.find({
      itemType: { $ne: 'service' },
      expiryDate: { $lte: expiryDate, $gte: today },
      isExpired: false,
    })
      .populate('supplier')
      .sort({ expiryDate: 1 });

    res.json(medicines);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get low stock medicines
// @route   GET /api/medicines/stock/low
// @access  Private
const getLowStockMedicines = async (req, res) => {
  try {
    const medicines = await Medicine.find({
      itemType: { $ne: 'service' },
      $expr: { $lte: ['$quantity', '$reorderLevel'] },
    })
      .populate('supplier')
      .sort({ quantity: 1 });

    res.json(medicines);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get categories
// @route   GET /api/medicines/categories/all
// @access  Private
const getCategories = async (req, res) => {
  try {
    const categories = await Medicine.distinct('category');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Bulk update category for medicines
// @route   PUT /api/medicines/categories/bulk
// @access  Private/Admin
const bulkUpdateCategory = async (req, res) => {
  try {
    const { medicineIds, category } = req.body;
    if (!Array.isArray(medicineIds) || medicineIds.length === 0) {
      return res.status(400).json({ message: 'Please provide medicineIds' });
    }
    const trimmedCategory = String(category || '').trim();
    if (!trimmedCategory) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const result = await Medicine.updateMany(
      { _id: { $in: medicineIds } },
      { $set: { category: trimmedCategory } }
    );

    res.json({
      message: `Updated ${result.modifiedCount} medicines to category "${trimmedCategory}"`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Adjust medicine stock with audit log
// @route   POST /api/medicines/:id/adjust-stock
// @access  Private/Admin
const adjustMedicineStock = async (req, res) => {
  try {
    const { type, quantity, direction, reason = '' } = req.body;
    const validTypes = ['damage', 'expired', 'audit', 'restock', 'return'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ message: 'Invalid adjustment type' });
    }
    const qty = Number(quantity);
    if (Number.isNaN(qty) || qty < 1) {
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    }

    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    const isAddition = type === 'restock' || type === 'return' || direction === 'add';
    const delta = isAddition ? qty : -qty;
    const previousQuantity = Number(medicine.quantity || 0);
    const newQuantity = previousQuantity + delta;

    if (newQuantity < 0) {
      return res.status(400).json({
        message: `Cannot deduct ${qty} units. Current stock is ${previousQuantity}.`,
      });
    }

    await adjustStockBatches({
      medicine,
      deltaPacks: delta,
      includeExpired: type === 'expired' || type === 'damage' || type === 'audit',
      referenceType: 'StockAdjustment',
      referenceNumber: medicine.batchNumber || '',
      notes: `${type}: ${String(reason || '').trim() || 'Manual adjustment'}`,
      performedBy: req.user._id,
    });
    const updatedMedicine = await Medicine.findById(medicine._id).populate('supplier');

    const adjustment = await StockAdjustment.create({
      medicineId: medicine._id,
      medicineName: medicine.name,
      batchNumber: updatedMedicine?.batchNumber || medicine.batchNumber || '',
      type,
      delta,
      previousQuantity,
      newQuantity: updatedMedicine ? updatedMedicine.quantity : newQuantity,
      reason: String(reason || '').trim(),
      adjustedBy: req.user._id,
    });
    await adjustment.populate('adjustedBy', 'name email');

    res.status(201).json({ medicine: updatedMedicine || medicine, adjustment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get stock adjustment history for a medicine
// @route   GET /api/medicines/:id/adjustments
// @access  Private
const getStockAdjustments = async (req, res) => {
  try {
    const adjustments = await StockAdjustment.find({ medicineId: req.params.id })
      .populate('adjustedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(25);
    res.json(adjustments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Bulk import medicines from CSV rows
// @route   POST /api/medicines/bulk-import
// @access  Private/Admin
const bulkImportMedicines = async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.items) ? req.body.items : [];
    const defaultSupplierId = req.body?.defaultSupplierId || '';
    const mode = req.body?.mode === 'sync' ? 'sync' : 'add';

    if (rows.length === 0) {
      return res.status(400).json({ message: 'Please provide at least one medicine row to import' });
    }
    if (rows.length > 500) {
      return res.status(400).json({ message: 'Maximum 500 medicines can be imported per batch' });
    }

    if (mode === 'sync') {
      const existingMeds = await Medicine.find({ itemType: { $ne: 'service' } });
      const byName = new Map();
      const byBarcode = new Map();
      for (const m of existingMeds) {
        const key = String(m.name || '').trim().toLowerCase();
        if (key && !byName.has(key)) byName.set(key, m);
        if (m.barcode) byBarcode.set(String(m.barcode).trim(), m);
      }

      let updatedCount = 0;
      const syncErrors = [];

      for (let idx = 0; idx < rows.length; idx++) {
        const raw = rows[idx];
        const rowNum = idx + 1;
        const name = String(raw.name || '').trim();
        const barcode = String(raw.barcode || '').trim();
        if (!name && !barcode) {
          syncErrors.push({ row: rowNum, name: '(unnamed)', message: 'Medicine Name or Barcode is required' });
          continue;
        }
        const med = (barcode && byBarcode.get(barcode)) || byName.get(name.toLowerCase());
        if (!med) {
          syncErrors.push({ row: rowNum, name: name || barcode, message: 'Medicine not found in inventory' });
          continue;
        }

        const nextQty = raw.quantity !== undefined && raw.quantity !== '' ? Number(raw.quantity) : med.quantity;
        if (Number.isNaN(nextQty) || nextQty < 0) {
          syncErrors.push({ row: rowNum, name: med.name, message: 'Quantity must be 0 or greater' });
          continue;
        }

        const prevQty = Number(med.quantity || 0);
        const delta = nextQty - prevQty;
        med.quantity = nextQty;

        const nextMrp = raw.mrp !== undefined && raw.mrp !== '' ? Number(raw.mrp) : NaN;
        if (!Number.isNaN(nextMrp) && nextMrp > 0) med.mrp = nextMrp;

        const nextPrice = raw.price !== undefined && raw.price !== '' ? Number(raw.price) : NaN;
        if (!Number.isNaN(nextPrice) && nextPrice > 0) med.price = nextPrice;

        await med.save();
        updatedCount++;

        if (delta !== 0) {
          await StockAdjustment.create({
            medicineId: med._id,
            previousQty: prevQty,
            newQty: nextQty,
            quantityChange: delta,
            reason: 'correction',
            notes: 'Bulk Stock Quick Sync',
            adjustedBy: req.user._id,
          });
        }
      }

      return res.json({
        mode: 'sync',
        importedCount: updatedCount,
        skippedCount: syncErrors.length,
        errors: syncErrors,
      });
    }

    const [suppliers, settings, existingMedicines] = await Promise.all([
      Supplier.find({}).select('_id supplierName').lean(),
      getAppSettings(),
      Medicine.find({}).select('batchNumber supplier barcode').lean(),
    ]);

    const supplierById = new Map(suppliers.map((s) => [String(s._id), s._id]));
    const supplierByName = new Map(
      suppliers.map((s) => [String(s.supplierName || '').trim().toLowerCase(), s._id])
    );

    const seenBatchKeys = new Set(
      existingMedicines.map((m) => `${String(m.batchNumber || '').trim().toLowerCase()}::${String(m.supplier || '')}`)
    );
    const seenBarcodes = new Set(
      existingMedicines.filter((m) => m.barcode).map((m) => String(m.barcode).trim())
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const toInsert = [];
    const errors = [];

    rows.forEach((raw, idx) => {
      const rowNum = idx + 1;
      const name = String(raw.name || '').trim();
      const category = String(raw.category || '').trim() || 'General';
      const batchNumber = String(raw.batchNumber || '').trim();
      const price = Number(raw.price);
      const quantity = raw.quantity !== undefined && raw.quantity !== '' ? Number(raw.quantity) : 0;
      const purchasePrice = raw.purchasePrice !== undefined && raw.purchasePrice !== '' ? Number(raw.purchasePrice) : 0;
      const mrp = raw.mrp !== undefined && raw.mrp !== '' ? Number(raw.mrp) : price;
      const gstRate =
        raw.gstRate !== undefined && raw.gstRate !== ''
          ? Number(raw.gstRate)
          : settings.defaultGSTRate ?? 18;
      const reorderLevel =
        raw.reorderLevel !== undefined && raw.reorderLevel !== ''
          ? Number(raw.reorderLevel)
          : settings.defaultReorderLevel ?? 10;

      const supplierInput = String(raw.supplier || '').trim();
      const resolvedSupplier =
        supplierById.get(supplierInput) ||
        supplierByName.get(supplierInput.toLowerCase()) ||
        (defaultSupplierId ? supplierById.get(String(defaultSupplierId)) : null);

      const expiry = raw.expiryDate ? new Date(raw.expiryDate) : null;

      if (!name) {
        errors.push({ row: rowNum, name: '(unnamed)', message: 'Medicine Name is required' });
        return;
      }
      if (quantity > 0 && !batchNumber) {
        errors.push({ row: rowNum, name, message: 'Batch Number is required when Quantity > 0' });
        return;
      }
      if (!resolvedSupplier) {
        errors.push({
          row: rowNum,
          name,
          message: supplierInput ? `Supplier "${supplierInput}" not found` : 'Supplier is required',
        });
        return;
      }
      if (Number.isNaN(price) || price < 0) {
        errors.push({ row: rowNum, name, message: 'Invalid selling price' });
        return;
      }
      if (Number.isNaN(quantity) || quantity < 0) {
        errors.push({ row: rowNum, name, message: 'Invalid quantity' });
        return;
      }
      if (quantity > 0 && (!expiry || Number.isNaN(expiry.getTime()) || expiry < today)) {
        errors.push({ row: rowNum, name, message: 'Expiry date must be a valid future date (YYYY-MM-DD) when Quantity > 0' });
        return;
      }
      if (expiry && (Number.isNaN(expiry.getTime()) || expiry < today)) {
        errors.push({ row: rowNum, name, message: 'Expiry date must be a valid future date (YYYY-MM-DD)' });
        return;
      }

      const batchKey = batchNumber ? `${batchNumber.toLowerCase()}::${String(resolvedSupplier)}` : '';
      if (batchKey) {
        if (seenBatchKeys.has(batchKey)) {
          errors.push({ row: rowNum, name, message: `Duplicate batch "${batchNumber}" for this supplier` });
          return;
        }
        seenBatchKeys.add(batchKey);
      }

      let barcode = String(raw.barcode || '').trim();
      if (barcode) {
        if (seenBarcodes.has(barcode)) {
          errors.push({ row: rowNum, name, message: `Duplicate barcode "${barcode}"` });
          return;
        }
        seenBarcodes.add(barcode);
      } else if (settings.barcodeEnabled !== false) {
        barcode = generateBarcodeString();
        while (seenBarcodes.has(barcode)) {
          barcode = generateBarcodeString();
        }
        seenBarcodes.add(barcode);
      }

      const scheduleRaw = String(raw.scheduleType || 'OTC').trim().toUpperCase();
      const scheduleType = ['OTC', 'H', 'H1', 'X'].includes(scheduleRaw) ? scheduleRaw : 'OTC';

      toInsert.push({
        name,
        genericSalt: String(raw.genericSalt || '').trim(),
        category,
        batchNumber,
        supplier: resolvedSupplier,
        manufacturer: String(raw.manufacturer || '').trim(),
        scheduleType,
        hsnCode: String(raw.hsnCode || '').trim(),
        rackLocation: String(raw.rackLocation || '').trim(),
        purchasePrice: Number.isNaN(purchasePrice) || purchasePrice < 0 ? 0 : purchasePrice,
        price,
        mrp: Number.isNaN(mrp) || mrp < 0 ? price : mrp,
        quantity,
        reorderLevel: Number.isNaN(reorderLevel) || reorderLevel < 0 ? 10 : reorderLevel,
        gstRate: Number.isNaN(gstRate) || gstRate < 0 || gstRate > 100 ? 18 : gstRate,
        expiryDate: expiry,
        description: String(raw.description || '').trim(),
        ...(barcode ? { barcode } : {}),
      });
    });

    let inserted = [];
    if (toInsert.length > 0) {
      inserted = await Medicine.insertMany(toInsert, { ordered: false });
    }

    res.status(201).json({
      importedCount: inserted.length,
      skippedCount: errors.length,
      errors,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Find in-stock, non-expired same-salt substitutes for a medicine
// @route   GET /api/medicines/:id/substitutes
// @access  Private
const getMedicineSubstitutes = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id).lean();
    if (!medicine) {
      return res.status(404).json({ message: 'Medicine not found' });
    }

    const salt = String(medicine.genericSalt || '').trim();
    if (!salt) {
      return res.json({
        source: {
          _id: medicine._id,
          name: medicine.name,
          genericSalt: '',
          price: medicine.price,
        },
        substitutes: [],
      });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const baseFilter = {
      _id: { $ne: medicine._id },
      itemType: { $ne: 'service' },
      quantity: { $gt: 0 },
      isExpired: { $ne: true },
      expiryDate: { $gte: startOfToday },
    };

    // Exact case-insensitive salt match first
    let substitutes = await Medicine.find({
      ...baseFilter,
      genericSalt: new RegExp(`^${escapeRegex(salt)}$`, 'i'),
    })
      .sort({ price: 1, expiryDate: 1 })
      .limit(20)
      .lean();

    // Fallback: match primary salt token if exact match returned none
    if (substitutes.length === 0) {
      const primaryToken = salt.split(/[+,/(]/)[0].trim();
      if (primaryToken.length >= 4) {
        substitutes = await Medicine.find({
          ...baseFilter,
          genericSalt: new RegExp(escapeRegex(primaryToken), 'i'),
        })
          .sort({ price: 1, expiryDate: 1 })
          .limit(20)
          .lean();
      }
    }

    res.json({
      source: {
        _id: medicine._id,
        name: medicine.name,
        genericSalt: salt,
        price: medicine.price,
      },
      substitutes,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Download external medicine image URL and save locally
// @route   POST /api/medicines/fetch-image
// @access  Private/Admin
const fetchMedicineImageFromUrl = async (req, res) => {
  try {
    const rawUrl = String(req.body.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ message: 'Image URL is required' });
    }

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ message: 'Invalid image URL' });
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ message: 'Only http/https image URLs are allowed' });
    }

    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    ) {
      return res.status(400).json({ message: 'Local/private URLs are not allowed' });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(rawUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 PharmacyPOS/1.0' },
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      return res.status(400).json({ message: `Failed to fetch image (HTTP ${response.status})` });
    }

    const contentType = String(response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      return res.status(400).json({ message: 'URL did not return a valid image' });
    }

    const arrayBuf = await response.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length > 3 * 1024 * 1024) {
      return res.status(400).json({ message: 'Image size exceeds 3 MB limit' });
    }

    let ext = '.jpg';
    if (contentType.includes('png')) ext = '.png';
    else if (contentType.includes('webp')) ext = '.webp';

    const dir = path.join(__dirname, '..', 'uploads', 'medicines');
    fs.mkdirSync(dir, { recursive: true });
    const filename = `med-${Date.now()}-${Math.round(Math.random() * 1e5)}${ext}`;
    fs.writeFileSync(path.join(dir, filename), buf);

    res.status(201).json({ url: `/uploads/medicines/${filename}` });
  } catch (error) {
    res.status(500).json({ message: error.name === 'AbortError' ? 'Image download timed out' : error.message });
  }
};

// @desc    Bulk update medicine imageUrl by medicine name (CSV/JSON)
// @route   POST /api/medicines/bulk-images
// @access  Private/Admin
const bulkUpdateMedicineImages = async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    if (rows.length === 0) {
      return res.status(400).json({ message: 'No image rows provided' });
    }

    let updated = 0;
    const notFound = [];
    const allMeds = await Medicine.find({ itemType: { $ne: 'service' } }).select('name imageUrl');
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const byExact = new Map();
    const byNorm = new Map();
    for (const m of allMeds) {
      byExact.set(String(m.name || '').trim().toLowerCase(), m);
      const n = norm(m.name);
      if (n && !byNorm.has(n)) byNorm.set(n, m);
    }

    for (const row of rows.slice(0, 500)) {
      const name = String(row.name || '').trim();
      const imageUrl = String(row.imageUrl || '').trim();
      if (!name || !imageUrl) continue;
      if (/^(medicine\s*name|name)$/i.test(name)) continue;
      if (/google\.com\/search|bing\.com\/images\/search/i.test(imageUrl)) {
        notFound.push(`${name} (use direct image URL, not search page)`);
        continue;
      }

      const lower = name.toLowerCase();
      const n = norm(name);
      let med = byExact.get(lower) || byNorm.get(n);
      if (!med && n.length >= 4) {
        med = allMeds.find((m) => {
          const mn = norm(m.name);
          return mn.includes(n) || n.includes(mn);
        });
      }
      if (!med) {
        notFound.push(name);
        continue;
      }
      med.imageUrl = imageUrl;
      await med.save();
      updated++;
    }

    res.json({ updated, notFound });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  getExpiringMedicines,
  getLowStockMedicines,
  getCategories,
  bulkUpdateCategory,
  adjustMedicineStock,
  getStockAdjustments,
  bulkImportMedicines,
  getMedicineSubstitutes,
  fetchMedicineImageFromUrl,
  bulkUpdateMedicineImages,
};
