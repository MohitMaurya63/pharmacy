const mongoose = require('mongoose');

const supplierReturnSchema = new mongoose.Schema(
  {
    debitNoteNumber: {
      type: String,
      required: true,
      unique: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },
    items: [
      {
        medicineId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Medicine',
          required: true,
        },
        medicineName: String,
        batchNumber: String,
        expiryDate: Date,
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        unitCost: {
          type: Number,
          required: true,
          min: 0,
        },
        subtotal: {
          type: Number,
          required: true,
          min: 0,
        },
      },
    ],
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      enum: ['expired', 'near_expiry', 'damaged', 'excess_stock'],
      default: 'expired',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['submitted', 'settled'],
      default: 'submitted',
    },
    settledAt: Date,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

supplierReturnSchema.index({ supplier: 1, createdAt: -1 });
supplierReturnSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('SupplierReturn', supplierReturnSchema);
