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
  },
  { timestamps: true }
);

customerSchema.index({ createdAt: -1 });
customerSchema.index({ name: 1 });

module.exports = mongoose.model('Customer', customerSchema);
