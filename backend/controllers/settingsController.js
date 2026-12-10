const Settings = require('../models/Settings');
const Medicine = require('../models/Medicine');
const Supplier = require('../models/Supplier');
const Customer = require('../models/Customer');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const StockAdjustment = require('../models/StockAdjustment');
const User = require('../models/User');

// @desc    Get settings
// @route   GET /api/settings
// @access  Private
const getSettings = async (req, res) => {
    try {
        let settings = await Settings.findOne();
        if (!settings) {
            settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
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
