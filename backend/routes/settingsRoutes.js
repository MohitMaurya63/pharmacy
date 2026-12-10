const express = require('express');
const router = express.Router();
const {
    getSettings,
    updateSettings,
    getPharmacyDetails,
    exportBackup,
} = require('../controllers/settingsController');
const { protect, admin } = require('../middleware/authMiddleware');

// @route   GET /api/settings
// @desc    Get all settings
// @access  Private
router.get('/', protect, getSettings);

// @route   PUT /api/settings
// @desc    Update settings
// @access  Private/Admin
router.put('/', protect, updateSettings);

// @route   GET /api/settings/backup
// @desc    Download full JSON backup
// @access  Private/Admin
router.get('/backup', protect, admin, exportBackup);

// @route   GET /api/settings/pharmacy/details
// @desc    Get pharmacy details
// @access  Public
router.get('/pharmacy/details', getPharmacyDetails);

module.exports = router;
