const mongoose = require('mongoose');

const medicineBatchSchema = new mongoose.Schema(
  {
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    purchaseDate: {
      type: Date,
      default: Date.now,
    },
    purchaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Purchase',
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
    },
    purchaseUnit: {
      type: String,
      default: 'Strip',
      trim: true,
    },
    packsPerPurchaseUnit: {
      type: Number,
      default: 1,
      min: 1,
    },
    unitsPerPack: {
      type: Number,
      default: 1,
      min: 1,
    },
    initialQuantityPacks: {
      type: Number,
      default: 0,
      min: 0,
    },
    quantityPacks: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    purchasePrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    mrp: {
      type: Number,
      default: 0,
      min: 0,
    },
    rackLocation: {
      type: String,
      default: '',
      trim: true,
    },
    isExpired: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

medicineBatchSchema.index({ medicineId: 1, batchNumber: 1, expiryDate: 1 });
medicineBatchSchema.index({ expiryDate: 1 });

module.exports = mongoose.model('MedicineBatch', medicineBatchSchema);
