const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema(
  {
    purchaseNumber: {
      type: String,
      required: true,
      unique: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },
    medicines: [
      {
        medicineId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Medicine',
        },
        medicineName: String,
        batchNumber: String,
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        price: {
          type: Number,
          required: true,
          min: 0,
        },
        subtotal: {
          type: Number,
          required: true,
        },
      },
    ],
    totalCost: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'received', 'cancelled'],
      default: 'pending',
    },
    inventoryAdjusted: {
      type: Boolean,
      default: false,
    },
    notes: String,
    invoiceImageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'partial', 'paid'],
      default: 'unpaid',
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentHistory: [
      {
        amount: {
          type: Number,
          required: true,
          min: 0.01,
        },
        method: {
          type: String,
          enum: ['cash', 'bank', 'upi', 'cheque'],
          default: 'bank',
        },
        reference: {
          type: String,
          default: '',
          trim: true,
        },
        note: {
          type: String,
          default: '',
          trim: true,
        },
        paidAt: {
          type: Date,
          default: Date.now,
        },
        recordedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      },
    ],
  },
  { timestamps: true }
);

purchaseSchema.index({ status: 1, createdAt: -1 });
purchaseSchema.index({ supplier: 1, createdAt: -1 });

module.exports = mongoose.model('Purchase', purchaseSchema);
