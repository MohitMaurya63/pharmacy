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
        licenseHolderName: {
            type: String,
            default: '',
            trim: true,
        },
        retailLicenseNumbers: {
            type: String,
            default: '',
            trim: true,
        },
        wholesaleLicenseNumbers: {
            type: String,
            default: '',
            trim: true,
        },
        competentPersonName: {
            type: String,
            default: '',
            trim: true,
        },
        pharmacistName: {
            type: String,
            default: '',
            trim: true,
        },
        pharmacistRegNo: {
            type: String,
            default: '',
            trim: true,
        },
        pharmacistPhotoUrl: {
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
        creditKhataEnabled: {
            type: Boolean,
            default: false,
        },
        wholesaleEnabled: {
            type: Boolean,
            default: false,
        },
        purchaseSchemeEnabled: {
            type: Boolean,
            default: false,
        },
        onlineStoreEnabled: {
            type: Boolean,
            default: false,
        },
        storeBannerTitle: {
            type: String,
            trim: true,
            default: '',
        },
        storeBannerSubtitle: {
            type: String,
            trim: true,
            default: '',
        },
        inventoryMethod: {
            type: String,
            enum: ['FEFO', 'FIFO', 'LIFO'],
            default: 'FEFO',
        },
        freeDeliveryThreshold: {
            type: Number,
            default: 499,
            min: 0,
        },
        deliveryFee: {
            type: Number,
            default: 30,
            min: 0,
        },
        storeUpiId: {
            type: String,
            trim: true,
            default: '',
        },
        storeUpiName: {
            type: String,
            trim: true,
            default: '',
        },
        storeCoupons: [
            {
                code: { type: String, trim: true, uppercase: true, required: true },
                type: { type: String, enum: ['percent', 'flat'], default: 'percent' },
                value: { type: Number, default: 10, min: 0 },
                maxDiscount: { type: Number, default: 100, min: 0 },
                minOrder: { type: Number, default: 0, min: 0 },
                active: { type: Boolean, default: true },
            },
        ],
        deliveryZones: [
            {
                pincode: { type: String, trim: true, required: true },
                areaName: { type: String, trim: true, default: '' },
                etaText: { type: String, trim: true, default: 'Same Day Delivery' },
                extraFee: { type: Number, default: 0, min: 0 },
                active: { type: Boolean, default: true },
            },
        ],
        rackLocations: {
            type: [String],
            default: ['A-01', 'A-02', 'B-01', 'B-02', 'C-01', 'D-01', 'E-01', 'F-01', 'G-01', 'Fridge-1', 'Narcotic-Safe'],
        },
        saltCatalog: {
            type: [String],
            default: [
                'Paracetamol',
                'Amoxycillin',
                'Clavulanic Acid',
                'Pantoprazole',
                'Domperidone',
                'Azithromycin',
                'Montelukast',
                'Levocetirizine',
                'Metformin',
                'Glimepiride',
                'Telmisartan',
                'Ibuprofen',
                'Diclofenac',
                'Cetirizine',
                'Atorvastatin',
                'Omeprazole',
                'Rabeprazole',
                'Ciprofloxacin',
                'Cefixime',
                'Aceclofenac',
                'Caffeine',
            ],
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
