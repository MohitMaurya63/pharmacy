const CashShift = require('../models/CashShift');
const Sale = require('../models/Sale');

const computeShiftSales = async (staffId, openedAt) => {
  const sales = await Sale.find({
    staffId,
    status: 'completed',
    createdAt: { $gte: openedAt },
  })
    .select('totalAmount paymentMethod paymentBreakdown refundedAmount')
    .lean();

  let cashSales = 0;
  let digitalSales = 0;
  let cardSales = 0;

  for (const s of sales) {
    const netAmt = Number(s.totalAmount || 0);
    if (s.paymentMethod === 'split' && Array.isArray(s.paymentBreakdown) && s.paymentBreakdown.length > 0) {
      for (const p of s.paymentBreakdown) {
        const amt = Number(p.amount || 0);
        if (p.method === 'cash') cashSales += amt;
        else if (p.method === 'digital') digitalSales += amt;
        else if (p.method === 'card') cardSales += amt;
      }
    } else if (s.paymentMethod === 'cash') {
      cashSales += netAmt;
    } else if (s.paymentMethod === 'digital') {
      digitalSales += netAmt;
    } else if (s.paymentMethod === 'card') {
      cardSales += netAmt;
    }
  }

  return {
    cashSales: Number(cashSales.toFixed(2)),
    digitalSales: Number(digitalSales.toFixed(2)),
    cardSales: Number(cardSales.toFixed(2)),
    totalBills: sales.length,
  };
};

// @desc    Get current open shift for logged-in staff with live cash tally
// @route   GET /api/shifts/current
// @access  Private
const getCurrentShift = async (req, res) => {
  try {
    const shift = await CashShift.findOne({ staffId: req.user._id, status: 'open' }).lean();
    if (!shift) {
      return res.json({ shift: null });
    }
    const stats = await computeShiftSales(req.user._id, shift.openedAt);
    const expectedCash = Number((Number(shift.openingCash || 0) + stats.cashSales).toFixed(2));
    return res.json({
      shift: {
        ...shift,
        ...stats,
        expectedCash,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Open a new staff shift / cash drawer
// @route   POST /api/shifts/open
// @access  Private
const openShift = async (req, res) => {
  try {
    const existing = await CashShift.findOne({ staffId: req.user._id, status: 'open' });
    if (existing) {
      return res.status(400).json({ message: 'You already have an open shift. Please close it first.' });
    }
    const openingCash = Math.max(0, Number(req.body?.openingCash || 0));
    const notes = String(req.body?.notes || '').trim();
    const shift = await CashShift.create({
      staffId: req.user._id,
      staffName: req.user.name || 'Staff',
      openingCash,
      expectedCash: openingCash,
      notes,
      status: 'open',
      openedAt: new Date(),
    });
    return res.status(201).json({ shift });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Close active staff shift & record actual cash drawer count
// @route   POST /api/shifts/close
// @access  Private
const closeShift = async (req, res) => {
  try {
    const shift = await CashShift.findOne({ staffId: req.user._id, status: 'open' });
    if (!shift) {
      return res.status(404).json({ message: 'No open shift found' });
    }
    const actualCash = Math.max(0, Number(req.body?.actualCash ?? 0));
    const notes = String(req.body?.notes || '').trim();
    const stats = await computeShiftSales(req.user._id, shift.openedAt);
    const expectedCash = Number((Number(shift.openingCash || 0) + stats.cashSales).toFixed(2));
    const difference = Number((actualCash - expectedCash).toFixed(2));

    shift.cashSales = stats.cashSales;
    shift.digitalSales = stats.digitalSales;
    shift.cardSales = stats.cardSales;
    shift.totalBills = stats.totalBills;
    shift.expectedCash = expectedCash;
    shift.actualCash = actualCash;
    shift.difference = difference;
    if (notes) shift.notes = notes;
    shift.status = 'closed';
    shift.closedAt = new Date();
    await shift.save();

    return res.json({ shift });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get shift closing history (admin sees all, staff sees own)
// @route   GET /api/shifts
// @access  Private
const getShifts = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { staffId: req.user._id };
    const shifts = await CashShift.find(filter).sort({ openedAt: -1 }).limit(50).lean();
    return res.json({ data: shifts });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getCurrentShift,
  openShift,
  closeShift,
  getShifts,
};
