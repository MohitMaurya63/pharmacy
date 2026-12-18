const express = require('express');
const router = express.Router();
const { getCurrentShift, openShift, closeShift, getShifts } = require('../controllers/shiftController');
const { protect } = require('../middleware/authMiddleware');

router.get('/current', protect, getCurrentShift);
router.post('/open', protect, openShift);
router.post('/close', protect, closeShift);
router.get('/', protect, getShifts);

module.exports = router;
