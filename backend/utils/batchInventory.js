const Medicine = require('../models/Medicine');
const MedicineBatch = require('../models/MedicineBatch');
const StockMovement = require('../models/StockMovement');

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Ensures a Medicine document has at least one MedicineBatch if it has existing stock
 * (lazy migration for legacy single-batch Medicine rows).
 */
const ensureMedicineBatches = async (medicine) => {
  if (!medicine || medicine.itemType === 'service') return [];
  const existing = await MedicineBatch.find({ medicineId: medicine._id });
  if (existing.length > 0) return existing;

  const qty = Number(medicine.quantity || 0);
  if (qty <= 0 || !medicine.batchNumber || !medicine.expiryDate) {
    return [];
  }

  const batch = await MedicineBatch.create({
    medicineId: medicine._id,
    batchNumber: medicine.batchNumber,
    expiryDate: medicine.expiryDate,
    purchaseDate: medicine.createdAt || new Date(),
    supplierId: medicine.supplier,
    purchaseUnit: medicine.packType || 'Strip',
    packsPerPurchaseUnit: 1,
    unitsPerPack: Math.max(1, Number(medicine.unitsPerPack || 1)),
    initialQuantityPacks: qty,
    quantityPacks: qty,
    purchasePrice: Number(medicine.purchasePrice || 0),
    sellingPrice: Number(medicine.price || 0),
    mrp: Number(medicine.mrp || medicine.price || 0),
    rackLocation: medicine.rackLocation || '',
    isExpired: Boolean(medicine.isExpired),
  });

  await StockMovement.create({
    medicineId: medicine._id,
    medicineName: medicine.name,
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    expiryDate: batch.expiryDate,
    movementType: 'OPENING',
    quantityPacks: qty,
    looseUnits: Math.round(qty * Math.max(1, Number(medicine.unitsPerPack || 1))),
    packType: medicine.packType || 'Strip',
    balanceAfterPacks: qty,
    referenceType: 'Medicine',
    referenceNumber: batch.batchNumber,
    unitCost: Number(medicine.purchasePrice || 0),
    notes: 'Opening batch stock',
    movementDate: medicine.createdAt || new Date(),
  });

  return [batch];
};

/**
 * Recomputes Medicine.quantity from active non-expired MedicineBatch rows,
 * and updates Medicine.batchNumber / expiryDate to the earliest active batch.
 */
const syncMedicineFromBatches = async (medicineId) => {
  const medicine = await Medicine.findById(medicineId);
  if (!medicine || medicine.itemType === 'service') return medicine;

  const today = startOfToday();
  await MedicineBatch.updateMany(
    { medicineId: medicine._id, expiryDate: { $lt: today }, isExpired: { $ne: true } },
    { $set: { isExpired: true } }
  );

  const activeBatches = await MedicineBatch.find({
    medicineId: medicine._id,
    quantityPacks: { $gt: 0 },
    isExpired: { $ne: true },
    expiryDate: { $gte: today },
  }).sort({ expiryDate: 1, purchaseDate: 1 });

  const totalPacks = Number(
    activeBatches.reduce((sum, b) => sum + Number(b.quantityPacks || 0), 0).toFixed(4)
  );

  medicine.quantity = totalPacks;
  if (activeBatches.length > 0) {
    medicine.batchNumber = activeBatches[0].batchNumber;
    medicine.expiryDate = activeBatches[0].expiryDate;
    medicine.isExpired = false;
  } else {
    const anyBatch = await MedicineBatch.findOne({ medicineId: medicine._id }).sort({ expiryDate: -1 });
    if (anyBatch && anyBatch.expiryDate < today && totalPacks === 0) {
      medicine.isExpired = false;
    }
  }
  await medicine.save();
  return medicine;
};

/**
 * Adds a purchased batch (or increments existing matching batchNumber + expiryDate)
 * and logs a PURCHASE_IN StockMovement.
 */
const receivePurchaseBatch = async ({
  medicine,
  batchNumber,
  expiryDate,
  packsAdded,
  purchaseUnit = 'Strip',
  packsPerPurchaseUnit = 1,
  unitCost = 0,
  sellingPrice,
  mrp,
  purchaseId,
  supplierId,
  purchaseNumber,
  performedBy,
}) => {
  await ensureMedicineBatches(medicine);

  const cleanBatch = String(batchNumber || medicine.batchNumber || 'BATCH-NEW').trim();
  const expDate = expiryDate ? new Date(expiryDate) : new Date(medicine.expiryDate || Date.now());
  const today = startOfToday();

  const dayStart = new Date(expDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(expDate);
  dayEnd.setHours(23, 59, 59, 999);

  let batch = await MedicineBatch.findOne({
    medicineId: medicine._id,
    batchNumber: cleanBatch,
    expiryDate: { $gte: dayStart, $lte: dayEnd },
  });

  const unitsPerPack = Math.max(1, Number(medicine.unitsPerPack || 1));

  if (batch) {
    batch.quantityPacks = Number((Number(batch.quantityPacks || 0) + packsAdded).toFixed(4));
    batch.initialQuantityPacks = Number((Number(batch.initialQuantityPacks || 0) + packsAdded).toFixed(4));
    batch.purchasePrice = Number(unitCost || batch.purchasePrice || 0);
    if (sellingPrice !== undefined) batch.sellingPrice = Number(sellingPrice);
    if (mrp !== undefined) batch.mrp = Number(mrp);
    batch.isExpired = expDate < today;
    await batch.save();
  } else {
    batch = await MedicineBatch.create({
      medicineId: medicine._id,
      batchNumber: cleanBatch,
      expiryDate: expDate,
      purchaseDate: new Date(),
      purchaseId,
      supplierId: supplierId || medicine.supplier,
      purchaseUnit,
      packsPerPurchaseUnit: Math.max(1, Number(packsPerPurchaseUnit || 1)),
      unitsPerPack,
      initialQuantityPacks: packsAdded,
      quantityPacks: packsAdded,
      purchasePrice: Number(unitCost || medicine.purchasePrice || 0),
      sellingPrice: Number(sellingPrice ?? medicine.price ?? 0),
      mrp: Number(mrp ?? medicine.mrp ?? medicine.price ?? 0),
      rackLocation: medicine.rackLocation || '',
      isExpired: expDate < today,
    });
  }

  await StockMovement.create({
    medicineId: medicine._id,
    medicineName: medicine.name,
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    expiryDate: batch.expiryDate,
    movementType: 'PURCHASE_IN',
    quantityPacks: packsAdded,
    looseUnits: Math.round(packsAdded * unitsPerPack),
    packType: medicine.packType || 'Strip',
    balanceAfterPacks: batch.quantityPacks,
    referenceType: 'Purchase',
    referenceNumber: purchaseNumber || '',
    unitCost: Number(unitCost || 0),
    performedBy,
    notes: `Received ${packsAdded} ${medicine.packType || 'Strip'} (${purchaseUnit})`,
    movementDate: new Date(),
  });

  await syncMedicineFromBatches(medicine._id);
  return batch;
};

/**
 * Deducts stock across one or more active batches according to company inventoryMethod (FEFO / FIFO / LIFO)
 * and logs SALE_OUT StockMovement entries per batch.
 */
const deductStockFromBatches = async ({
  medicine,
  packQtyRequired,
  method = 'FEFO',
  referenceType = 'Sale',
  referenceNumber = '',
  performedBy,
}) => {
  await ensureMedicineBatches(medicine);

  const today = startOfToday();
  const sortMap = {
    FIFO: { purchaseDate: 1, createdAt: 1 },
    LIFO: { purchaseDate: -1, createdAt: -1 },
    FEFO: { expiryDate: 1, purchaseDate: 1 },
  };
  const sortOrder = sortMap[String(method || 'FEFO').toUpperCase()] || sortMap.FEFO;

  const activeBatches = await MedicineBatch.find({
    medicineId: medicine._id,
    quantityPacks: { $gt: 0 },
    isExpired: { $ne: true },
    expiryDate: { $gte: today },
  }).sort(sortOrder);

  const totalAvailable = activeBatches.reduce((sum, b) => sum + Number(b.quantityPacks || 0), 0);
  if (totalAvailable + 1e-6 < packQtyRequired) {
    const err = new Error(
      `Insufficient non-expired batch stock for ${medicine.name}. Available: ${Number(totalAvailable.toFixed(2))}`
    );
    err.statusCode = 400;
    throw err;
  }

  let remainingToDeduct = packQtyRequired;
  const unitsPerPack = Math.max(1, Number(medicine.unitsPerPack || 1));
  const breakdown = [];

  for (const batch of activeBatches) {
    if (remainingToDeduct <= 1e-6) break;
    const avail = Number(batch.quantityPacks || 0);
    if (avail <= 0) continue;

    const take = Math.min(avail, remainingToDeduct);
    const roundedTake = Number(take.toFixed(4));
    batch.quantityPacks = Math.max(0, Number((avail - roundedTake).toFixed(4)));
    await batch.save();

    await StockMovement.create({
      medicineId: medicine._id,
      medicineName: medicine.name,
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      movementType: 'SALE_OUT',
      quantityPacks: -roundedTake,
      looseUnits: -Math.round(roundedTake * unitsPerPack),
      packType: medicine.packType || 'Strip',
      balanceAfterPacks: batch.quantityPacks,
      referenceType,
      referenceNumber,
      unitCost: Number(batch.purchasePrice || medicine.purchasePrice || 0),
      performedBy,
      notes: `${method} auto-deduct from Batch ${batch.batchNumber}`,
      movementDate: new Date(),
    });

    breakdown.push({
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      packsDeducted: roundedTake,
    });

    remainingToDeduct = Number((remainingToDeduct - roundedTake).toFixed(4));
  }

  await syncMedicineFromBatches(medicine._id);
  return breakdown;
};

/**
 * Restores stock back to the matching batch (or latest batch) on Sale Cancel / Return
 * and logs RETURN_IN or CANCEL_RESTORE StockMovement.
 */
const restoreStockToBatches = async ({
  medicine,
  packQtyToRestore,
  batchNumber = '',
  movementType = 'RETURN_IN',
  referenceType = 'Sale',
  referenceNumber = '',
  performedBy,
}) => {
  await ensureMedicineBatches(medicine);
  const unitsPerPack = Math.max(1, Number(medicine.unitsPerPack || 1));

  let batch = null;
  if (batchNumber) {
    batch = await MedicineBatch.findOne({ medicineId: medicine._id, batchNumber }).sort({ createdAt: -1 });
  }
  if (!batch) {
    batch = await MedicineBatch.findOne({ medicineId: medicine._id }).sort({ expiryDate: -1, createdAt: -1 });
  }

  if (batch) {
    batch.quantityPacks = Number((Number(batch.quantityPacks || 0) + packQtyToRestore).toFixed(4));
    await batch.save();

    await StockMovement.create({
      medicineId: medicine._id,
      medicineName: medicine.name,
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      movementType,
      quantityPacks: packQtyToRestore,
      looseUnits: Math.round(packQtyToRestore * unitsPerPack),
      packType: medicine.packType || 'Strip',
      balanceAfterPacks: batch.quantityPacks,
      referenceType,
      referenceNumber,
      unitCost: Number(batch.purchasePrice || medicine.purchasePrice || 0),
      performedBy,
      notes: `Restored ${packQtyToRestore} ${medicine.packType || 'Strip'}`,
      movementDate: new Date(),
    });

    await syncMedicineFromBatches(medicine._id);
  } else {
    medicine.quantity = Number((Number(medicine.quantity || 0) + packQtyToRestore).toFixed(4));
    await medicine.save();
  }
};

/**
 * Adjusts batch stock (manual audit/damage/expired/restock or supplier expiry return),
 * logs ADJUSTMENT StockMovement entries, and keeps Medicine.quantity in sync.
 */
const adjustStockBatches = async ({
  medicine,
  deltaPacks,
  includeExpired = false,
  referenceType = 'StockAdjustment',
  referenceNumber = '',
  notes = '',
  performedBy,
}) => {
  await ensureMedicineBatches(medicine);
  const unitsPerPack = Math.max(1, Number(medicine.unitsPerPack || 1));

  if (deltaPacks > 0) {
    await restoreStockToBatches({
      medicine,
      packQtyToRestore: deltaPacks,
      batchNumber: medicine.batchNumber || '',
      movementType: 'ADJUSTMENT',
      referenceType,
      referenceNumber,
      performedBy,
    });
    return;
  }

  const absQty = Math.abs(Number(deltaPacks || 0));
  if (absQty <= 0) return;

  const today = startOfToday();
  const query = { medicineId: medicine._id, quantityPacks: { $gt: 0 } };
  if (!includeExpired) {
    query.isExpired = { $ne: true };
    query.expiryDate = { $gte: today };
  }

  let batches = await MedicineBatch.find(query).sort({ expiryDate: 1, purchaseDate: 1 });
  // Fallback to all positive batches if includeExpired wasn't set but only expired batches exist
  if (batches.length === 0 && !includeExpired) {
    batches = await MedicineBatch.find({ medicineId: medicine._id, quantityPacks: { $gt: 0 } }).sort({
      expiryDate: 1,
      purchaseDate: 1,
    });
  }

  if (batches.length === 0) {
    medicine.quantity = Math.max(0, Number((Number(medicine.quantity || 0) - absQty).toFixed(4)));
    await medicine.save();
    return;
  }

  let remaining = absQty;
  for (const batch of batches) {
    if (remaining <= 1e-6) break;
    const avail = Number(batch.quantityPacks || 0);
    if (avail <= 0) continue;

    const take = Number(Math.min(avail, remaining).toFixed(4));
    batch.quantityPacks = Math.max(0, Number((avail - take).toFixed(4)));
    await batch.save();

    await StockMovement.create({
      medicineId: medicine._id,
      medicineName: medicine.name,
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      movementType: 'ADJUSTMENT',
      quantityPacks: -take,
      looseUnits: -Math.round(take * unitsPerPack),
      packType: medicine.packType || 'Strip',
      balanceAfterPacks: batch.quantityPacks,
      referenceType,
      referenceNumber: referenceNumber || batch.batchNumber,
      unitCost: Number(batch.purchasePrice || medicine.purchasePrice || 0),
      performedBy,
      notes: notes || `Adjusted -${take} ${medicine.packType || 'Strip'}`,
      movementDate: new Date(),
    });

    remaining = Number((remaining - take).toFixed(4));
  }

  await syncMedicineFromBatches(medicine._id);
};

module.exports = {
  ensureMedicineBatches,
  syncMedicineFromBatches,
  receivePurchaseBatch,
  deductStockFromBatches,
  restoreStockToBatches,
  adjustStockBatches,
};
