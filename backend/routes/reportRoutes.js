const express = require('express');
const router = express.Router();
const {
    getDashboardMetrics,
    getDailyRevenue,
    getMonthlyRevenue,
    getMedicineSalesReport,
    getProfitAnalytics,
    getSupplierAnalytics,
    getGSTSummary,
    getScheduleRegister,
    getInventoryValuation,
    getStaffPerformance,
    getReturnsAudit,
    getLabTestReport,
    getCustomerAnalytics,
    getDoctorAnalytics,
    getBatchReport,
    getStockMovementsReport,
} = require('../controllers/reportController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/dashboard', protect, getDashboardMetrics);
router.get('/daily-revenue', protect, getDailyRevenue);
router.get('/monthly-revenue', protect, getMonthlyRevenue);
router.get('/medicine-sales', protect, getMedicineSalesReport);
router.get('/profit-analytics', protect, admin, getProfitAnalytics);
router.get('/supplier-analytics', protect, getSupplierAnalytics);
router.get('/gst-summary', protect, getGSTSummary);
router.get('/schedule-register', protect, getScheduleRegister);
router.get('/inventory-valuation', protect, getInventoryValuation);
router.get('/staff-performance', protect, getStaffPerformance);
router.get('/returns-audit', protect, getReturnsAudit);
router.get('/lab-tests', protect, getLabTestReport);
router.get('/customers', protect, getCustomerAnalytics);
router.get('/doctors', protect, getDoctorAnalytics);
router.get('/batches', protect, getBatchReport);
router.get('/stock-movements', protect, getStockMovementsReport);

module.exports = router;
