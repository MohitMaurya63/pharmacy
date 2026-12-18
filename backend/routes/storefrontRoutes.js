const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  getPublicManifest,
  checkDeliveryPincode,
  getPublicCatalog,
  getPublicProduct,
  createPublicOrder,
  trackPublicOrders,
  getOnlineOrders,
  updateOnlineOrderStatus,
  quoteOnlineOrder,
  protectStoreCustomer,
  registerStoreCustomer,
  loginStoreCustomer,
  forgotStoreCustomerPassword,
  resetStoreCustomerPassword,
  getStoreCustomerMe,
  updateStoreCustomerMe,
  cancelStoreCustomerOrder,
  downloadStoreCustomerInvoice,
  toggleOrderRefill,
  acceptStoreCustomerQuote,
} = require('../controllers/storefrontController');
const { protect } = require('../middleware/authMiddleware');

const rxStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'prescriptions');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.png';
    cb(null, `rx-${Date.now()}-${Math.round(Math.random() * 1e5)}${safeExt}`);
  },
});
const uploadRx = multer({
  storage: rxStorage,
  limits: { fileSize: 3 * 1024 * 1024 },
});

// Public customer storefront routes (no auth required)
router.get('/manifest.webmanifest', getPublicManifest);
router.get('/check-pincode', checkDeliveryPincode);
router.get('/catalog', getPublicCatalog);
router.get('/products/:id', getPublicProduct);
router.get('/orders/track', trackPublicOrders);
router.post('/upload-rx', (req, res) => {
  uploadRx.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message || 'Upload failed' });
    if (!req.file) return res.status(400).json({ message: 'Please select a prescription image' });
    return res.status(201).json({ url: `/uploads/prescriptions/${req.file.filename}` });
  });
});
router.post('/orders', createPublicOrder);

// Customer auth & account routes
router.post('/auth/register', registerStoreCustomer);
router.post('/auth/login', loginStoreCustomer);
router.post('/auth/forgot-password', forgotStoreCustomerPassword);
router.post('/auth/reset-password', resetStoreCustomerPassword);
router.get('/auth/me', protectStoreCustomer, getStoreCustomerMe);
router.put('/auth/me', protectStoreCustomer, updateStoreCustomerMe);
router.put('/auth/orders/:id/cancel', protectStoreCustomer, cancelStoreCustomerOrder);
router.put('/auth/orders/:id/refill', protectStoreCustomer, toggleOrderRefill);
router.put('/auth/orders/:id/accept-quote', protectStoreCustomer, acceptStoreCustomerQuote);
router.get('/auth/orders/:id/invoice', protectStoreCustomer, downloadStoreCustomerInvoice);

// Protected staff/admin order management routes
router.get('/orders', protect, getOnlineOrders);
router.put('/orders/:id/status', protect, updateOnlineOrderStatus);
router.put('/orders/:id/quote', protect, quoteOnlineOrder);

module.exports = router;
