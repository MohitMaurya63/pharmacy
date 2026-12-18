const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    password: {
      type: String,
      select: false,
    },
    resetOtpHash: {
      type: String,
      select: false,
    },
    resetOtpExpires: {
      type: Date,
      select: false,
    },
    savedAddresses: [
      {
        label: { type: String, trim: true, default: 'Home' },
        address: { type: String, trim: true, default: '' },
        pincode: { type: String, trim: true, default: '' },
      },
    ],
    chronicConditions: {
      type: String,
      trim: true,
      default: '',
    },
    refillIntervalDays: {
      type: Number,
      default: 30,
      min: 1,
      max: 365,
    },
    customerType: {
      type: String,
      enum: ['retail', 'wholesale'],
      default: 'retail',
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    drugLicenseNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    creditLimit: {
      type: Number,
      default: 0,
      min: 0,
    },
    creditBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    khataEntries: [
      {
        type: {
          type: String,
          enum: ['debit', 'credit'],
          required: true,
        },
        amount: {
          type: Number,
          required: true,
          min: 0.01,
        },
        method: {
          type: String,
          default: 'cash',
          trim: true,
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
        billNumber: {
          type: String,
          default: '',
          trim: true,
        },
        saleId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Sale',
        },
        recordedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        recordedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

customerSchema.index({ createdAt: -1 });
customerSchema.index({ name: 1 });

module.exports = mongoose.model('Customer', customerSchema);
