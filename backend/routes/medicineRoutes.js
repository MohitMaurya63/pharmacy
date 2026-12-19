const express = require('express');
const router = express.Router();
const {
    getMedicines,
    getMedicineById,
    createMedicine,
    updateMedicine,
    deleteMedicine,
    getExpiringMedicines,
    getLowStockMedicines,
    getCategories,
    bulkUpdateCategory,
    adjustMedicineStock,
    getStockAdjustments,
    bulkImportMedicines,
    getMedicineSubstitutes,
    fetchMedicineImageFromUrl,
    bulkUpdateMedicineImages,
} = require('../controllers/medicineController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/categories/all', protect, getCategories);
router.put('/categories/bulk', protect, admin, bulkUpdateCategory);
router.post('/bulk-import', protect, admin, bulkImportMedicines);
router.post('/fetch-image', protect, admin, fetchMedicineImageFromUrl);
router.post('/bulk-images', protect, admin, bulkUpdateMedicineImages);
router.get('/expiry/alert', protect, getExpiringMedicines);
router.get('/stock/low', protect, getLowStockMedicines);
router.post('/:id/adjust-stock', protect, admin, adjustMedicineStock);
router.get('/:id/adjustments', protect, getStockAdjustments);
router.get('/:id/substitutes', protect, getMedicineSubstitutes);

router.route('/').get(protect, getMedicines).post(protect, admin, createMedicine);
router.route('/:id').get(protect, getMedicineById).put(protect, admin, updateMedicine).delete(protect, admin, deleteMedicine);

module.exports = router;
