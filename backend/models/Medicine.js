const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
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
    turnaroundTime: {
      type: String,
      default: '',
      trim: true,
    },
    isCombo: {
      type: Boolean,
      default: false,
    },
    validFrom: {
      type: Date,
    },
    validTo: {
      type: Date,
    },
    batchNumber: {
      type: String,
      required: function () {
        return this.itemType !== 'service' && Number(this.quantity || 0) > 0;
      },
      default: '',
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: function () {
        return this.itemType !== 'service';
      },
      default: 0,
      min: 0,
    },
    expiryDate: {
      type: Date,
      required: function () {
        return this.itemType !== 'service' && Number(this.quantity || 0) > 0;
      },
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: function () {
        return this.itemType !== 'service';
      },
    },
    description: {
      type: String,
      default: '',
    },
    isExpired: {
      type: Boolean,
      default: false,
    },
    reorderLevel: {
      type: Number,
      default: 10,
    },
    gstRate: {
      type: Number,
      default: 18,
      min: 0,
      max: 100,
    },
    barcode: {
      type: String,
      unique: true,
      sparse: true,
    },
    purchasePrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    wholesalePrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    mrp: {
      type: Number,
      default: 0,
      min: 0,
    },
    hsnCode: {
      type: String,
      default: '',
      trim: true,
    },
    rackLocation: {
      type: String,
      default: '',
      trim: true,
    },
    manufacturer: {
      type: String,
      default: '',
      trim: true,
    },
    genericSalt: {
      type: String,
      default: '',
      trim: true,
    },
    compositions: [
      {
        saltName: {
          type: String,
          required: true,
          trim: true,
        },
        strength: {
          type: String,
          default: '',
          trim: true,
        },
      },
    ],
    scheduleType: {
      type: String,
      enum: ['OTC', 'H', 'H1', 'X'],
      default: 'OTC',
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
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
    allowLooseSale: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

medicineSchema.index(
  { batchNumber: 1, supplier: 1 },
  { unique: true, partialFilterExpression: { itemType: 'medicine', batchNumber: { $gt: '' } } }
);
medicineSchema.index({ itemType: 1 });
medicineSchema.index({ expiryDate: 1 });
medicineSchema.index({ category: 1, quantity: 1 });
medicineSchema.index({ name: 1 });
medicineSchema.index({ genericSalt: 1 });

module.exports = mongoose.model('Medicine', medicineSchema);
