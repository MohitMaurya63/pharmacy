const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema(
  {
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true,
    },
    medicineName: {
      type: String,
      required: true,
      trim: true,
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineBatch',
    },
    batchNumber: {
      type: String,
      default: '',
      trim: true,
    },
    expiryDate: {
      type: Date,
    },
    movementType: {
      type: String,
      enum: ['OPENING', 'PURCHASE_IN', 'SALE_OUT', 'RETURN_IN', 'CANCEL_RESTORE', 'ADJUSTMENT'],
      required: true,
    },
    quantityPacks: {
      type: Number,
      required: true,
    },
    looseUnits: {
      type: Number,
      default: 0,
    },
    packType: {
      type: String,
      default: 'Strip',
    },
    balanceAfterPacks: {
      type: Number,
      default: 0,
    },
    referenceType: {
      type: String,
      default: '',
      trim: true,
    },
    referenceNumber: {
      type: String,
      default: '',
      trim: true,
    },
    unitCost: {
      type: Number,
      default: 0,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    movementDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

stockMovementSchema.index({ medicineId: 1, movementDate: -1 });
stockMovementSchema.index({ batchNumber: 1 });

module.exports = mongoose.model('StockMovement', stockMovementSchema);
