const Expense = require('../models/Expense');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all shop expenses with optional filters
// @route   GET /api/expenses
// @access  Private/Admin
const getExpenses = async (req, res) => {
  try {
    const { startDate, endDate, category, search } = req.query;
    const filter = {};

    if (startDate || endDate) {
      filter.expenseDate = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        filter.expenseDate.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.expenseDate.$lte = end;
      }
    }

    if (category) {
      filter.category = category;
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      filter.$or = [{ title: regex }, { reference: regex }, { notes: regex }];
    }

    const expenses = await Expense.find(filter)
      .populate('recordedBy', 'name')
      .sort({ expenseDate: -1, createdAt: -1 })
      .limit(500);

    const totalAmount = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const byCategoryMap = {};
    expenses.forEach((e) => {
      const cat = e.category || 'Other';
      byCategoryMap[cat] = (byCategoryMap[cat] || 0) + Number(e.amount || 0);
    });

    const byCategory = Object.entries(byCategoryMap)
      .map(([name, amount]) => ({ category: name, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => b.amount - a.amount);

    res.json({
      data: expenses,
      summary: {
        totalAmount: Number(totalAmount.toFixed(2)),
        count: expenses.length,
        topCategory: byCategory[0]?.category || '-',
        topCategoryAmount: byCategory[0]?.amount || 0,
      },
      byCategory,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a shop expense
// @route   POST /api/expenses
// @access  Private/Admin
const createExpense = async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    const amount = Number(req.body.amount);
    if (!title) {
      return res.status(400).json({ message: 'Expense title is required' });
    }
    if (Number.isNaN(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than 0' });
    }

    const expense = await Expense.create({
      title,
      category: req.body.category || 'Other',
      amount: Number(amount.toFixed(2)),
      paymentMethod: req.body.paymentMethod || 'cash',
      expenseDate: req.body.expenseDate ? new Date(req.body.expenseDate) : new Date(),
      reference: String(req.body.reference || '').trim(),
      notes: String(req.body.notes || '').trim(),
      recordedBy: req.user._id,
    });

    await expense.populate('recordedBy', 'name');
    res.status(201).json(expense);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a shop expense
// @route   DELETE /api/expenses/:id
// @access  Private/Admin
const deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    await expense.deleteOne();
    res.json({ message: 'Expense deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getExpenses,
  createExpense,
  deleteExpense,
};
