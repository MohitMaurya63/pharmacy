const Settings = require('../models/Settings');
const Medicine = require('../models/Medicine');
const Supplier = require('../models/Supplier');
const Customer = require('../models/Customer');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const StockAdjustment = require('../models/StockAdjustment');
const User = require('../models/User');

const DEFAULT_LAB_TEST_PRESETS = [
    { name: 'BP Checkup', category: 'Vitals & Checkup', sampleType: 'Vitals', turnaroundTime: 'Instant', normalRange: '120/80 mmHg', price: 50, isCombo: false },
    { name: 'Blood Sugar (Random / Glucometer)', category: 'Vitals & Checkup', sampleType: 'Blood', turnaroundTime: 'Instant', normalRange: '70 - 140 mg/dL', price: 80, isCombo: false },
    { name: 'Pulse Oximeter (SpO2 + Pulse)', category: 'Vitals & Checkup', sampleType: 'Vitals', turnaroundTime: 'Instant', normalRange: '95 - 100% SpO2', price: 30, isCombo: false },
    { name: 'Nebulization Service', category: 'Vitals & Checkup', sampleType: 'Other', turnaroundTime: 'Instant', normalRange: '10–15 min session', price: 60, isCombo: false },
    { name: 'CBC (Complete Blood Count)', category: 'Blood & Pathology', sampleType: 'Blood', turnaroundTime: 'Same Day', normalRange: 'Hb: 12-16 g/dL, WBC: 4k-11k', price: 300, isCombo: false },
    { name: 'Thyroid Profile (T3, T4, TSH)', category: 'Blood & Pathology', sampleType: 'Blood', turnaroundTime: '24 Hours', normalRange: 'TSH: 0.4 - 4.0 mIU/L', price: 450, isCombo: false },
    { name: 'HbA1c (3-Month Diabetes)', category: 'Blood & Pathology', sampleType: 'Blood', turnaroundTime: 'Same Day', normalRange: '< 5.7% Normal', price: 450, isCombo: false },
    { name: 'Urine Routine & Microscopy', category: 'Urine & Stool', sampleType: 'Urine', turnaroundTime: 'Same Day', normalRange: 'pH: 4.5-8.0, Sugar/Alb: Nil', price: 150, isCombo: false },
    { name: 'Lipid Profile (Cholesterol)', category: 'Blood & Pathology', sampleType: 'Blood', turnaroundTime: '24 Hours', normalRange: 'Total Chol < 200 mg/dL', price: 500, isCombo: false },
    { name: 'LFT (Liver Function Test)', category: 'Blood & Pathology', sampleType: 'Blood', turnaroundTime: '24 Hours', normalRange: 'SGOT/SGPT < 40 U/L', price: 550, isCombo: false },
    { name: 'KFT (Kidney Function Test)', category: 'Blood & Pathology', sampleType: 'Blood', turnaroundTime: '24 Hours', normalRange: 'Creatinine: 0.6 - 1.2 mg/dL', price: 500, isCombo: false },
    { name: 'Typhoid (Widal Test)', category: 'Fever & Rapid Kit', sampleType: 'Blood', turnaroundTime: 'Same Day', normalRange: 'Negative (< 1:80)', price: 250, isCombo: false },
    { name: 'Dengue NS1 Antigen', category: 'Fever & Rapid Kit', sampleType: 'Blood', turnaroundTime: 'Same Day', normalRange: 'Negative', price: 600, isCombo: false },
    { name: 'Pregnancy Test (Urine HCG)', category: 'Urine & Stool', sampleType: 'Urine', turnaroundTime: 'Instant', normalRange: 'Negative / Positive', price: 80, isCombo: false },
    { name: 'Basic Fever Panel (Combo)', category: 'Health Packages', sampleType: 'Blood', turnaroundTime: 'Same Day', normalRange: 'CBC + Malaria + Typhoid (Widal) + Dengue NS1', description: 'Includes: CBC, Malaria, Typhoid (Widal), Dengue NS1', price: 999, isCombo: true },
    { name: 'Diabetes Care Package (Combo)', category: 'Health Packages', sampleType: 'Blood', turnaroundTime: 'Same Day', normalRange: 'FBS + PPBS + HbA1c + KFT + Urine Microalbumin', description: 'Includes: FBS, PPBS, HbA1c, KFT, Urine Microalbumin', price: 1199, isCombo: true },
    { name: 'Full Body Checkup (Combo)', category: 'Health Packages', sampleType: 'Blood', turnaroundTime: '24 Hours', normalRange: 'CBC + LFT + KFT + Lipid + Thyroid + Blood Sugar', description: 'Includes: CBC, LFT, KFT, Lipid Profile, Thyroid, Blood Sugar', price: 1699, isCombo: true },
];

// @desc    Get settings
// @route   GET /api/settings
// @access  Private
const getSettings = async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = await Settings.create({
                pharmacyName: 'My Pharmacy',
                labTestPresets: DEFAULT_LAB_TEST_PRESETS,
            });
        } else if (!Array.isArray(settings.labTestPresets) || settings.labTestPresets.length === 0) {
            settings.labTestPresets = DEFAULT_LAB_TEST_PRESETS;
            await settings.save();
        }
        res.json(settings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update settings
// @route   PUT /api/settings
// @access  Private/Admin
const updateSettings = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can update settings' });
        }

        const updates = { ...req.body };
        if (updates.gstMode !== undefined && !['exclusive', 'inclusive'].includes(updates.gstMode)) {
            return res.status(400).json({ message: 'gstMode must be either "exclusive" or "inclusive"' });
        }

        let settings = await Settings.findOne();
        if (!settings) {
            settings = await Settings.create(updates);
        } else {
            Object.assign(settings, updates);
            await settings.save();
        }

        res.json(settings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get pharmacy details (public non-sensitive store profile & live catalog summary)
// @route   GET /api/settings/pharmacy/details
// @access  Public
const getPharmacyDetails = async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
        }

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const activeFilter = {
            quantity: { $gt: 0 },
            isExpired: { $ne: true },
            expiryDate: { $gte: startOfToday },
        };

        const [inStockMedicines, activeSuppliers, allCategories, topCategories] = await Promise.all([
            Medicine.countDocuments(activeFilter),
            Supplier.countDocuments({ isActive: true }),
            Medicine.distinct('category'),
            Medicine.aggregate([
                { $match: activeFilter },
                { $group: { _id: '$category', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 6 },
                { $project: { _id: 0, name: '$_id', count: 1 } },
            ]),
        ]);

        const pharmacyInfo = {
            pharmacyName: settings.pharmacyName,
            address: settings.address,
            phone: settings.phone,
            email: settings.email,
            gstin: settings.gstin,
            drugLicenseNumber: settings.drugLicenseNumber,
            licenseHolderName: settings.licenseHolderName || '',
            retailLicenseNumbers: settings.retailLicenseNumbers || '',
            wholesaleLicenseNumbers: settings.wholesaleLicenseNumbers || '',
            competentPersonName: settings.competentPersonName || '',
            pharmacistName: settings.pharmacistName || '',
            pharmacistRegNo: settings.pharmacistRegNo || '',
            pharmacistPhotoUrl: settings.pharmacistPhotoUrl || '',
            logoUrl: settings.logoUrl,
            website: settings.website,
            currency: settings.currency,
            defaultGSTRate: settings.defaultGSTRate,
            gstMode: settings.gstMode || 'exclusive',
            expiryAlertDays: settings.expiryAlertDays,
            businessHours: settings.businessHours,
            publicStats: {
                inStockMedicines,
                totalCategories: allCategories.filter(Boolean).length,
                activeSuppliers,
                topCategories,
            },
        };

        res.json(pharmacyInfo);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Export full JSON backup (Admin)
// @route   GET /api/settings/backup
// @access  Private/Admin
const exportBackup = async (req, res) => {
    try {
        const [
            settings,
            users,
            suppliers,
            medicines,
            customers,
            purchases,
            sales,
            stockAdjustments,
        ] = await Promise.all([
            Settings.findOne({}).lean(),
            User.find({}).select('-password').lean(),
            Supplier.find({}).lean(),
            Medicine.find({}).lean(),
            Customer.find({}).lean(),
            Purchase.find({}).lean(),
            Sale.find({}).lean(),
            StockAdjustment.find({}).lean(),
        ]);

        const dateStamp = new Date().toISOString().split('T')[0];
        const payload = {
            exportedAt: new Date().toISOString(),
            exportedBy: req.user?.email || 'admin',
            counts: {
                users: users.length,
                suppliers: suppliers.length,
                medicines: medicines.length,
                customers: customers.length,
                purchases: purchases.length,
                sales: sales.length,
                stockAdjustments: stockAdjustments.length,
            },
            data: {
                settings,
                users,
                suppliers,
                medicines,
                customers,
                purchases,
                sales,
                stockAdjustments,
            },
        };

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="pharmacy-backup-${dateStamp}.json"`);
        res.send(JSON.stringify(payload, null, 2));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getSettings,
    updateSettings,
    getPharmacyDetails,
    exportBackup,
};
