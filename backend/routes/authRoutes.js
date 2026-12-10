const express = require('express');
const {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  getUsers,
  createUserByAdmin,
  updateUserByAdmin,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const { protect, admin } = require('../middleware/authMiddleware');
const { authRateLimiter } = require('../middleware/securityMiddleware');

const router = express.Router();

router.post('/register', authRateLimiter, registerUser);
router.post('/login', authRateLimiter, loginUser);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/reset-password', authRateLimiter, resetPassword);
router.post('/reset-password/:token', authRateLimiter, resetPassword);
router.get('/me', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.route('/users').get(protect, admin, getUsers).post(protect, admin, createUserByAdmin);
router.route('/users/:id').put(protect, admin, updateUserByAdmin);

module.exports = router;
