const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
    {
        pharmacyName: {
            type: String,
            required: true,
            default: 'My Pharmacy',
        },
        address: {
            type: String,
            default: '',
        },
        phone: {
            type: String,
            default: '',
        },
        email: {
            type: String,
            default: '',
        },
        gstin: {
            type: String,
            default: '',
        },
        drugLicenseNumber: {
            type: String,
            default: '',
            trim: true,
        },
        logoUrl: {
            type: String,
            default: '',
            trim: true,
        },
        signatureUrl: {
            type: String,
            default: '',
            trim: true,
        },
        stampUrl: {
            type: String,
            default: '',
            trim: true,
        },
        autoPrintSignStamp: {
            type: Boolean,
            default: false,
        },
        website: {
            type: String,
            default: '',
        },
        defaultGSTRate: {
            type: Number,
            default: 18,
            min: 0,
            max: 100,
        },
        gstMode: {
            type: String,
            enum: ['exclusive', 'inclusive'],
            default: 'exclusive',
        },
        currency: {
            type: String,
            default: 'INR',
        },
        expiryAlertDays: {
            type: Number,
            default: 30,
            min: 1,
            max: 365,
        },
        defaultReorderLevel: {
            type: Number,
            default: 10,
            min: 0,
        },
        invoiceFooterNote: {
            type: String,
            default: 'Medicines once sold cannot be returned or exchanged.',
        },
        countryCode: {
            type: String,
            default: '+91',
        },
        businessHours: {
            opening: {
                type: String,
                default: '09:00',
            },
            closing: {
                type: String,
                default: '21:00',
            },
        },
        smsEnabled: {
            type: Boolean,
            default: false,
        },
        emailEnabled: {
            type: Boolean,
            default: false,
        },
        barcodeEnabled: {
            type: Boolean,
            default: true,
        },
        labTestsEnabled: {
            type: Boolean,
            default: false,
        },
        labTestPresets: {
            type: [
                {
                    name: { type: String, required: true, trim: true },
                    category: { type: String, default: 'Lab & Checkup', trim: true },
                    sampleType: { type: String, default: 'Blood', trim: true },
                    turnaroundTime: { type: String, default: 'Same Day', trim: true },
                    normalRange: { type: String, default: '', trim: true },
                    description: { type: String, default: '', trim: true },
                    price: { type: Number, default: 0, min: 0 },
                    isCombo: { type: Boolean, default: false },
                    validFrom: { type: Date },
                    validTo: { type: Date },
                },
            ],
            default: undefined,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
