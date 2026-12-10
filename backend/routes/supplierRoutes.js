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
} = require('../controllers/supplierController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/returns').get(protect, getSupplierReturns).post(protect, admin, createSupplierReturn);
router.put('/returns/:id/settle', protect, admin, settleSupplierReturn);
router.route('/').get(protect, getSuppliers).post(protect, admin, createSupplier);
router.route('/:id').get(protect, getSupplierById).put(protect, admin, updateSupplier).delete(protect, admin, deleteSupplier);

module.exports = router;
