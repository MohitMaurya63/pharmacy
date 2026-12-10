const express = require('express');
const router = express.Router();
const {
    getSales,
    getSaleById,
    createSale,
    getTodaysSales,
    cancelSale,
    returnSaleItems,
    updateSaleTestResults,
    downloadInvoicePDF,
    sendInvoiceViaEmail,
    syncBillCounter,
} = require('../controllers/saleController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/today/summary', protect, getTodaysSales);
router.post('/sync-counter', protect, admin, syncBillCounter);
router.route('/').get(protect, getSales).post(protect, createSale);
router.route('/:id').get(protect, getSaleById);
router.put('/:id/cancel', protect, admin, cancelSale);
router.put('/:id/return', protect, returnSaleItems);
router.patch('/:id/test-results', protect, updateSaleTestResults);
router.get('/:id/download-pdf', protect, downloadInvoicePDF);
router.post('/:id/send-email', protect, sendInvoiceViaEmail);

module.exports = router;
