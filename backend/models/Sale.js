const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
    },
    items: [
      {
        medicineId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Medicine',
          required: true,
        },
        medicineName: String,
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
          min: 0,
        },
        gstRate: {
          type: Number,
          default: 0,
          min: 0,
        },
        gstAmount: {
          type: Number,
          default: 0,
          min: 0,
        },
        hsnCode: {
          type: String,
          default: '',
          trim: true,
        },
        saleUnit: {
          type: String,
          enum: ['pack', 'loose'],
          default: 'pack',
        },
        freeQuantity: {
          type: Number,
          default: 0,
          min: 0,
        },
        packType: {
          type: String,
          default: 'Strip',
          trim: true,
        },
        unitsPerPack: {
          type: Number,
          default: 1,
          min: 1,
        },
        itemType: {
          type: String,
          enum: ['medicine', 'service'],
          default: 'medicine',
        },
        sampleType: {
          type: String,
          default: '',
          trim: true,
        },
        normalRange: {
          type: String,
          default: '',
          trim: true,
        },
        testStatus: {
          type: String,
          enum: ['pending', 'sample_collected', 'completed'],
          default: 'pending',
        },
        testResult: {
          type: String,
          default: '',
          trim: true,
        },
        reportedAt: {
          type: Date,
        },
        returnedQuantity: {
          type: Number,
          default: 0,
          min: 0,
        },
      },
    ],
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'cheque', 'digital', 'split', 'credit'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'partial', 'unpaid'],
      default: 'paid',
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    dueAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    saleMode: {
      type: String,
      enum: ['retail', 'wholesale'],
      default: 'retail',
    },
    saleChannel: {
      type: String,
      enum: ['pos', 'online'],
      default: 'pos',
    },
    onlineOrderNumber: {
      type: String,
      default: '',
      trim: true,
    },
    customerGstin: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
    },
    customerDlNumber: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
    },
    paymentBreakdown: [
      {
        method: {
          type: String,
          enum: ['cash', 'card', 'cheque', 'digital'],
          required: true,
        },
        amount: {
          type: Number,
          required: true,
          min: 0,
        },
      },
    ],
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
    },
    customerName: {
      type: String,
      default: '',
      trim: true,
    },
    customerEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
    },
    customerPhone: {
      type: String,
      default: '',
      trim: true,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    tax: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstMode: {
      type: String,
      enum: ['exclusive', 'inclusive'],
      default: 'exclusive',
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: ['completed', 'pending', 'cancelled'],
      default: 'completed',
    },
    doctorName: {
      type: String,
      default: '',
      trim: true,
    },
    prescriptionNumber: {
      type: String,
      default: '',
      trim: true,
    },
    prescriptionImageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    refundedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    returns: [
      {
        creditNoteNumber: {
          type: String,
          default: '',
          trim: true,
        },
        returnedAt: {
          type: Date,
          default: Date.now,
        },
        processedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        reason: {
          type: String,
          default: '',
          trim: true,
        },
        refundAmount: {
          type: Number,
          default: 0,
          min: 0,
        },
        items: [
          {
            medicineId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: 'Medicine',
            },
            medicineName: String,
            quantity: Number,
            refundAmount: Number,
          },
        ],
      },
    ],
  },
  { timestamps: true }
);

saleSchema.index({ createdAt: -1 });
saleSchema.index({ status: 1, createdAt: -1 });
saleSchema.index({ customerId: 1, status: 1 });
saleSchema.index({ paymentMethod: 1, createdAt: -1 });

module.exports = mongoose.model('Sale', saleSchema);
