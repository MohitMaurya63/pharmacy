const express = require('express');
const router = express.Router();
const {
    getPurchases,
    getPurchaseById,
    createPurchase,
    updatePurchaseStatus,
    deletePurchase,
    recordPurchasePayment,
    getReorderSuggestions,
} = require('../controllers/purchaseController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/reorder-suggestions', protect, admin, getReorderSuggestions);
router.route('/').get(protect, getPurchases).post(protect, admin, createPurchase);
router.post('/:id/payment', protect, admin, recordPurchasePayment);
router.route('/:id').get(protect, getPurchaseById).put(protect, admin, updatePurchaseStatus).delete(protect, admin, deletePurchase);

module.exports = router;
