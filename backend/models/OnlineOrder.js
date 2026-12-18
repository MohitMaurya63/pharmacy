const mongoose = require('mongoose');

const onlineOrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    customerEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
    },
    fulfillmentType: {
      type: String,
      enum: ['delivery', 'pickup'],
      default: 'delivery',
    },
    deliveryAddress: {
      type: String,
      default: '',
      trim: true,
    },
    paymentPreference: {
      type: String,
      enum: ['cod', 'upi', 'upi_qr', 'pay_at_store'],
      default: 'cod',
    },
    upiTransactionId: {
      type: String,
      default: '',
      trim: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending_verification', 'paid'],
      default: 'unpaid',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    prescriptionImageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    labBooking: {
      collectionType: {
        type: String,
        enum: ['home_collection', 'lab_visit', ''],
        default: '',
      },
      preferredDate: { type: String, default: '', trim: true },
      timeSlot: { type: String, default: '', trim: true },
    },
    items: [
      {
        medicineId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Medicine',
          required: true,
        },
        medicineName: String,
        packType: { type: String, default: 'Strip' },
        unitsPerPack: { type: Number, default: 1 },
        quantity: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true, min: 0 },
        mrp: { type: Number, default: 0 },
        gstRate: { type: Number, default: 0 },
        subtotal: { type: Number, required: true, min: 0 },
      },
    ],
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    couponCode: {
      type: String,
      default: '',
      trim: true,
      uppercase: true,
    },
    isRefillSubscribed: {
      type: Boolean,
      default: false,
    },
    nextRefillDate: {
      type: Date,
    },
    quoteStatus: {
      type: String,
      enum: ['none', 'quoted', 'accepted'],
      default: 'none',
    },
    quotedAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'packed', 'completed', 'cancelled'],
      default: 'pending',
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
    },
    billNumber: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

onlineOrderSchema.index({ status: 1, createdAt: -1 });
onlineOrderSchema.index({ customerPhone: 1 });

module.exports = mongoose.model('OnlineOrder', onlineOrderSchema);
