const express = require('express');
const router = express.Router();
const {
    getSuppliers,
    getSupplierById,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    getSupplierReturns,
    createSupplierReturn,
    settleSupplierReturn,
    downloadSupplierReturnPDF,
    bulkImportSuppliers,
} = require('../controllers/supplierController');
const { protect, admin } = require('../middleware/authMiddleware');

router.post('/bulk-import', protect, admin, bulkImportSuppliers);
router.route('/returns').get(protect, getSupplierReturns).post(protect, admin, createSupplierReturn);
router.put('/returns/:id/settle', protect, admin, settleSupplierReturn);
router.get('/returns/:id/pdf', protect, downloadSupplierReturnPDF);
router.route('/').get(protect, getSuppliers).post(protect, admin, createSupplier);
router.route('/:id').get(protect, getSupplierById).put(protect, admin, updateSupplier).delete(protect, admin, deleteSupplier);

module.exports = router;
