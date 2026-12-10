const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    supplierName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    address: {
      type: String,
      required: true,
    },
    city: String,
    state: String,
    pincode: String,
    gstNumber: String,
    contactPerson: String,
    bankDetails: {
      accountNumber: String,
      bankName: String,
      ifscCode: String,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

supplierSchema.index({ isActive: 1, supplierName: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);
