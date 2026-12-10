const express = require('express');
const router = express.Router();
const {
  searchCustomers,
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getRefillReminders,
} = require('../controllers/customerController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/search', protect, searchCustomers);
router.get('/refill-reminders', protect, getRefillReminders);
router.route('/').get(protect, getCustomers).post(protect, createCustomer);
router.route('/:id').get(protect, getCustomerById).put(protect, updateCustomer).delete(protect, admin, deleteCustomer);

module.exports = router;
