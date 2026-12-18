const Sale = require('../models/Sale');
const Medicine = require('../models/Medicine');
const Purchase = require('../models/Purchase');
const Customer = require('../models/Customer');
const Supplier = require('../models/Supplier');
const Settings = require('../models/Settings');
const Expense = require('../models/Expense');
const MedicineBatch = require('../models/MedicineBatch');
const StockMovement = require('../models/StockMovement');
const { ensureMedicineBatches } = require('../utils/batchInventory');

const calcGrowthPct = (current, previous) => {
  if (previous === 0) {
    return current > 0 ? null : 0;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
};

const getSalePaymentSplits = (sale) => {
  if (sale.paymentMethod === 'split' && Array.isArray(sale.paymentBreakdown) && sale.paymentBreakdown.length) {
    return sale.paymentBreakdown.map((p) => ({
      method: ['cash', 'card', 'digital', 'cheque'].includes(String(p.method || '').toLowerCase())
        ? String(p.method).toLowerCase()
        : 'cash',
      amount: Number(p.amount || 0),
    }));
  }
  const m = String(sale.paymentMethod || 'cash').toLowerCase();
  return [
    {
      method: ['cash', 'card', 'digital', 'cheque'].includes(m) ? m : 'cash',
      amount: Number(sale.totalAmount || 0),
    },
  ];
};

// @desc    Get dashboard metrics
// @route   GET /api/reports/dashboard
// @access  Private
const getDashboardMetrics = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
    }
    const alertDays = settings.expiryAlertDays || 30;
    const parsedDays = parseInt(req.query.days, 10);
    const trendDays = Number.isNaN(parsedDays) ? 7 : Math.min(30, Math.max(7, parsedDays));

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const firstDayOfNextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const firstDayOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);

    const trendStart = new Date(today);
    trendStart.setDate(trendStart.getDate() - (trendDays - 1));

    const alertLimit = new Date(today.getTime() + alertDays * 24 * 60 * 60 * 1000);

    const [
      dailySales,
      yesterdaySales,
      monthlySales,
      lastMonthSales,
      monthlyReceivedPurchases,
      pendingPurchasesList,
      trendSales,
      recentSales,
      allMedicines,
      lowStockMedicinesRaw,
      expiringMedicinesRaw,
      activeCustomersCount,
      activeSuppliersCount,
      topMedicines,
    ] = await Promise.all([
      Sale.find({ createdAt: { $gte: today, $lt: tomorrow }, status: 'completed' }),
      Sale.find({ createdAt: { $gte: yesterday, $lt: today }, status: 'completed' }).select('totalAmount'),
      Sale.find({ createdAt: { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth }, status: 'completed' }),
      Sale.find({ createdAt: { $gte: firstDayOfLastMonth, $lt: firstDayOfMonth }, status: 'completed' }).select('totalAmount'),
      Purchase.find({ createdAt: { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth }, status: 'received' }).select('totalCost'),
      Purchase.find({ status: 'pending' })
        .populate('supplier', 'supplierName')
        .sort({ createdAt: -1 }),
      Sale.find({ createdAt: { $gte: trendStart, $lt: tomorrow }, status: 'completed' }).select('totalAmount createdAt'),
      Sale.find({ status: 'completed' })
        .populate('staffId', 'name')
        .populate('customerId', 'name')
        .sort({ createdAt: -1 })
        .limit(5),
      Medicine.find({ itemType: { $ne: 'service' } }),
      Medicine.find({ itemType: { $ne: 'service' }, $expr: { $lte: ['$quantity', '$reorderLevel'] } })
        .populate('supplier', 'supplierName')
        .sort({ quantity: 1 })
        .limit(5),
      Medicine.find({ itemType: { $ne: 'service' }, expiryDate: { $lte: alertLimit } })
        .sort({ expiryDate: 1 })
        .limit(5),
      Customer.countDocuments(),
      Supplier.countDocuments({ isActive: true }),
      getTopSellingMedicines(5),
    ]);

    const dailyRevenue = dailySales.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
    const yesterdayRevenue = yesterdaySales.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
    const monthlyRevenue = monthlySales.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
    const lastMonthRevenue = lastMonthSales.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
    const monthlyPurchaseCost = monthlyReceivedPurchases.reduce((acc, p) => acc + (p.totalCost || 0), 0);
    const monthlyProfit = monthlyRevenue - monthlyPurchaseCost;

    // Revenue trend window
    const trendMap = {};
    for (let i = 0; i < trendDays; i += 1) {
      const d = new Date(trendStart);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().split('T')[0];
      trendMap[key] = { date: key, revenue: 0, count: 0 };
    }
    trendSales.forEach((sale) => {
      const key = new Date(sale.createdAt).toISOString().split('T')[0];
      if (trendMap[key]) {
        trendMap[key].revenue += sale.totalAmount || 0;
        trendMap[key].count += 1;
      }
    });
    const revenueTrend = Object.values(trendMap);

    // Payment method breakdown (this month)
    const paymentStats = {};
    monthlySales.forEach((sale) => {
      getSalePaymentSplits(sale).forEach(({ method, amount }) => {
        if (!paymentStats[method]) {
          paymentStats[method] = { method, amount: 0, count: 0 };
        }
        paymentStats[method].amount += amount;
        paymentStats[method].count += 1;
      });
    });
    const paymentBreakdown = Object.values(paymentStats)
      .map((entry) => ({
        ...entry,
        percentage: monthlyRevenue > 0 ? Number(((entry.amount / monthlyRevenue) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    // Inventory & Category breakdown
    let totalInventoryValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;
    const categoryStats = {};

    allMedicines.forEach((med) => {
      const qty = Number(med.quantity || 0);
      const price = Number(med.price || 0);
      const reorder = Number(med.reorderLevel ?? 10);
      const value = qty * price;
      totalInventoryValue += value;

      if (qty <= 0) outOfStockCount += 1;
      if (qty <= reorder) lowStockCount += 1;

      const expDate = new Date(med.expiryDate);
      if (expDate < today || med.isExpired) {
        expiredCount += 1;
      } else if (expDate <= alertLimit) {
        expiringCount += 1;
      }

      const cat = (med.category || 'Uncategorized').trim() || 'Uncategorized';
      if (!categoryStats[cat]) {
        categoryStats[cat] = { category: cat, count: 0, totalStock: 0, totalValue: 0 };
      }
      categoryStats[cat].count += 1;
      categoryStats[cat].totalStock += qty;
      categoryStats[cat].totalValue += value;
    });

    const categoryBreakdown = Object.values(categoryStats)
      .map((c) => ({
        ...c,
        percentage: totalInventoryValue > 0 ? Number(((c.totalValue / totalInventoryValue) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.totalValue - a.totalValue)
      .slice(0, 5);

    const lowStockMedicines = lowStockMedicinesRaw.map((m) => ({
      _id: m._id,
      name: m.name,
      batchNumber: m.batchNumber,
      quantity: m.quantity,
      reorderLevel: m.reorderLevel,
      supplierName: m.supplier?.supplierName || 'N/A',
    }));

    const msPerDay = 1000 * 60 * 60 * 24;
    const expiringMedicines = expiringMedicinesRaw.map((m) => {
      const exp = new Date(m.expiryDate);
      exp.setHours(0, 0, 0, 0);
      const daysLeft = Math.ceil((exp - today) / msPerDay);
      return {
        _id: m._id,
        name: m.name,
        batchNumber: m.batchNumber,
        quantity: m.quantity,
        price: m.price,
        expiryDate: m.expiryDate,
        daysLeft,
        isExpired: daysLeft < 0 || Boolean(m.isExpired),
      };
    });

    const pendingPurchasesCount = pendingPurchasesList.length;
    const pendingPurchasesValue = pendingPurchasesList.reduce((acc, p) => acc + (p.totalCost || 0), 0);
    const pendingPurchases = pendingPurchasesList.slice(0, 5).map((p) => ({
      _id: p._id,
      purchaseNumber: p.purchaseNumber,
      supplierName: p.supplier?.supplierName || 'N/A',
      itemCount: p.medicines?.length || 0,
      totalCost: p.totalCost,
      createdAt: p.createdAt,
    }));

    const isAdmin = req.user?.role === 'admin';

    res.json({
      dailyRevenue,
      dailySalesCount: dailySales.length,
      yesterdayRevenue,
      dailyGrowthPct: calcGrowthPct(dailyRevenue, yesterdayRevenue),
      monthlyRevenue,
      monthlySalesCount: monthlySales.length,
      lastMonthRevenue,
      monthlyGrowthPct: calcGrowthPct(monthlyRevenue, lastMonthRevenue),
      monthlyPurchaseCost: isAdmin ? monthlyPurchaseCost : null,
      monthlyProfit: isAdmin ? monthlyProfit : null,
      topSellingMedicines: topMedicines,
      lowStockCount,
      outOfStockCount,
      expiringCount,
      expiredCount,
      expiryAlertDays: alertDays,
      totalMedicines: allMedicines.length,
      totalInventoryValue,
      activeCustomersCount,
      activeSuppliersCount,
      pendingPurchasesCount,
      pendingPurchasesValue,
      lowStockMedicines,
      expiringMedicines,
      paymentBreakdown,
      categoryBreakdown,
      pendingPurchases,
      trendDays,
      revenueTrend,
      sevenDayTrend: revenueTrend,
      recentSales,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper function to get top selling medicines
const getTopSellingMedicines = async (limit = 5) => {
  try {
    const sales = await Sale.find({ status: 'completed' });
    const medicineStats = {};

    sales.forEach((sale) => {
      sale.items.forEach((item) => {
        const netQty = Math.max(0, Number(item.quantity || 0) - Number(item.returnedQuantity || 0));
        if (netQty === 0) return;
        const medName = item.medicineName || 'Unknown';
        if (!medicineStats[medName]) {
          medicineStats[medName] = { quantity: 0, revenue: 0 };
        }
        medicineStats[medName].quantity += netQty;
        medicineStats[medName].revenue += netQty * Number(item.price || 0);
      });
    });

    return Object.keys(medicineStats)
      .map((key) => ({
        name: key,
        quantity: medicineStats[key].quantity,
        revenue: medicineStats[key].revenue,
      }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, limit);
  } catch (error) {
    return [];
  }
};

// @desc    Get daily revenue report
// @route   GET /api/reports/daily-revenue
// @access  Private
const getDailyRevenue = async (req, res) => {
  try {
    const targetDate = req.query.date ? new Date(req.query.date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const tomorrow = new Date(targetDate);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const sales = await Sale.find({
      createdAt: { $gte: targetDate, $lt: tomorrow },
      status: 'completed',
    })
      .populate('staffId', 'name')
      .populate('items.medicineId');

    const totalRevenue = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const totalSales = sales.length;
    const totalDiscount = sales.reduce((sum, sale) => sum + (sale.discount || 0), 0);
    const totalTax = sales.reduce((sum, sale) => sum + (sale.gstAmount || sale.tax || 0), 0);
    const paymentMethods = {};

    sales.forEach((sale) => {
      getSalePaymentSplits(sale).forEach(({ method, amount }) => {
        paymentMethods[method] = (paymentMethods[method] || 0) + amount;
      });
    });

    res.json({
      date: targetDate.toISOString().split('T')[0],
      totalRevenue,
      totalSales,
      totalDiscount,
      totalTax,
      paymentMethods,
      sales,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get monthly revenue report
// @route   GET /api/reports/monthly-revenue
// @access  Private
const getMonthlyRevenue = async (req, res) => {
  try {
    const { month = new Date().getMonth(), year = new Date().getFullYear() } = req.query;

    const parsedMonth = parseInt(month, 10);
    const parsedYear = parseInt(year, 10);
    const firstDay = new Date(parsedYear, parsedMonth, 1);
    const lastDay = new Date(parsedYear, parsedMonth + 1, 1);

    const sales = await Sale.find({
      createdAt: { $gte: firstDay, $lt: lastDay },
      status: 'completed',
    }).populate('items.medicineId');

    const totalRevenue = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const totalSales = sales.length;
    const totalDiscount = sales.reduce((sum, sale) => sum + (sale.discount || 0), 0);
    const totalTax = sales.reduce((sum, sale) => sum + (sale.gstAmount || sale.tax || 0), 0);
    const avgBillValue = totalSales > 0 ? totalRevenue / totalSales : 0;

    const dailyMap = {};
    const paymentMap = {};
    sales.forEach((sale) => {
      const date = sale.createdAt.toISOString().split('T')[0];
      if (!dailyMap[date]) {
        dailyMap[date] = { date, revenue: 0, bills: 0, discount: 0, tax: 0 };
      }
      dailyMap[date].revenue += sale.totalAmount || 0;
      dailyMap[date].bills += 1;
      dailyMap[date].discount += sale.discount || 0;
      dailyMap[date].tax += sale.gstAmount || sale.tax || 0;

      getSalePaymentSplits(sale).forEach(({ method, amount }) => {
        if (!paymentMap[method]) {
          paymentMap[method] = { method, count: 0, amount: 0 };
        }
        paymentMap[method].count += 1;
        paymentMap[method].amount += amount;
      });
    });

    const paymentBreakdown = Object.values(paymentMap).sort((a, b) => b.amount - a.amount);

    res.json({
      month: parsedMonth + 1,
      year: parsedYear,
      totalRevenue,
      totalSales,
      totalDiscount,
      totalTax,
      avgBillValue,
      paymentBreakdown,
      dailyRevenue: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get medicine sales report
// @route   GET /api/reports/medicine-sales
// @access  Private
const getMedicineSalesReport = async (req, res) => {
  try {
    const topMedicines = await getTopSellingMedicines(20);

    const detailedReport = [];
    for (const med of topMedicines) {
      const medicineData = await Medicine.findOne({ name: med.name });
      detailedReport.push({
        medicineId: medicineData?._id || null,
        name: med.name,
        quantitySold: med.quantity,
        currentStock: medicineData ? medicineData.quantity : 0,
        price: medicineData ? medicineData.price : 0,
        totalRevenue: med.revenue,
      });
    }

    res.json(detailedReport);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get profit analytics
// @route   GET /api/reports/profit-analytics
// @access  Private
const getProfitAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        dateFilter.createdAt.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        dateFilter.createdAt.$lte = e;
      }
    }

    const expenseFilter = {};
    if (dateFilter.createdAt) {
      expenseFilter.expenseDate = dateFilter.createdAt;
    }

    const [sales, purchases, expenses] = await Promise.all([
      Sale.find({ ...dateFilter, status: 'completed' }).populate('items.medicineId', 'purchasePrice name category'),
      Purchase.find({ ...dateFilter, status: 'received' }),
      Expense.find(expenseFilter).select('amount category'),
    ]);

    const totalExpenses = Number(expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0).toFixed(2));

    const totalRevenue = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const totalCOGS = purchases.reduce((sum, purchase) => sum + purchase.totalCost, 0);
    const totalDiscount = sales.reduce((sum, sale) => sum + (sale.discount || 0), 0);
    const totalTax = sales.reduce((sum, sale) => sum + (sale.gstAmount || sale.tax || 0), 0);

    let itemSalesRevenue = 0;
    let itemPurchaseCost = 0;
    let costTrackedUnits = 0;
    let medicineItemRevenue = 0;
    let serviceItemRevenue = 0;

    const medMap = {};
    const catMap = {};
    const dailyMap = {};

    sales.forEach((sale) => {
      const dateKey = sale.createdAt ? sale.createdAt.toISOString().split('T')[0] : null;
      if (dateKey && !dailyMap[dateKey]) {
        dailyMap[dateKey] = { date: dateKey, revenue: 0, itemProfit: 0, purchaseCost: 0 };
      }
      if (dateKey) {
        dailyMap[dateKey].revenue += sale.totalAmount || 0;
      }

      (sale.items || []).forEach((item) => {
        const netQty = Math.max(0, Number(item.quantity || 0) - Number(item.returnedQuantity || 0));
        if (netQty === 0) return;
        const unitSell = Number(item.price || 0);
        const unitCost = Number(item.medicineId?.purchasePrice || 0);
        const lineRev = netQty * unitSell;
        const lineCost = netQty * unitCost;
        itemSalesRevenue += lineRev;
        itemPurchaseCost += lineCost;
        if (item.itemType === 'service' || item.medicineId?.itemType === 'service') {
          serviceItemRevenue += lineRev;
        } else {
          medicineItemRevenue += lineRev;
        }
        if (unitCost > 0) costTrackedUnits += netQty;

        if (dateKey) {
          dailyMap[dateKey].itemProfit += lineRev - lineCost;
        }

        const medName = item.medicineName || item.medicineId?.name || 'Unknown Medicine';
        const medCat = (item.medicineId?.category || 'Uncategorized').trim() || 'Uncategorized';

        if (!medMap[medName]) {
          medMap[medName] = { name: medName, category: medCat, unitsSold: 0, revenue: 0, cost: 0 };
        }
        medMap[medName].unitsSold += netQty;
        medMap[medName].revenue += lineRev;
        medMap[medName].cost += lineCost;

        if (!catMap[medCat]) {
          catMap[medCat] = { category: medCat, unitsSold: 0, revenue: 0, cost: 0 };
        }
        catMap[medCat].unitsSold += netQty;
        catMap[medCat].revenue += lineRev;
        catMap[medCat].cost += lineCost;
      });
    });

    purchases.forEach((purchase) => {
      const dateKey = purchase.createdAt ? purchase.createdAt.toISOString().split('T')[0] : null;
      if (dateKey) {
        if (!dailyMap[dateKey]) {
          dailyMap[dateKey] = { date: dateKey, revenue: 0, itemProfit: 0, purchaseCost: 0 };
        }
        dailyMap[dateKey].purchaseCost += purchase.totalCost || 0;
      }
    });

    const topProfitMedicines = Object.values(medMap)
      .map((m) => {
        const profit = m.revenue - m.cost;
        return {
          ...m,
          profit,
          marginPct: m.revenue > 0 ? Number(((profit / m.revenue) * 100).toFixed(1)) : 0,
        };
      })
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 10);

    const categoryMargins = Object.values(catMap)
      .map((c) => {
        const profit = c.revenue - c.cost;
        return {
          ...c,
          profit,
          marginPct: c.revenue > 0 ? Number(((profit / c.revenue) * 100).toFixed(1)) : 0,
        };
      })
      .sort((a, b) => b.profit - a.profit);

    const dailyCashflow = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

    const grossProfit = totalRevenue + totalDiscount - totalCOGS;
    const netProfit = totalRevenue - totalCOGS;
    const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
    const itemWiseProfit = itemSalesRevenue - itemPurchaseCost;
    const itemWiseMargin = itemSalesRevenue > 0 ? (itemWiseProfit / itemSalesRevenue) * 100 : 0;
    const trueNetProfit = Number((itemWiseProfit - totalExpenses).toFixed(2));

    res.json({
      totalRevenue,
      medicineItemRevenue,
      serviceItemRevenue,
      totalCOGS,
      totalExpenses,
      expensesCount: expenses.length,
      trueNetProfit,
      totalDiscount,
      totalTax,
      grossProfit,
      netProfit,
      profitMargin: profitMargin.toFixed(2),
      itemSalesRevenue,
      itemPurchaseCost,
      itemWiseProfit,
      itemWiseMargin: itemWiseMargin.toFixed(2),
      costTrackedUnits,
      salesCount: sales.length,
      purchasesCount: purchases.length,
      topProfitMedicines,
      categoryMargins,
      dailyCashflow,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get supplier analytics
// @route   GET /api/reports/supplier-analytics
// @access  Private
const getSupplierAnalytics = async (req, res) => {
  try {
    const Supplier = require('../models/Supplier');

    const suppliers = await Supplier.find({ isActive: true });
    const supplierStats = [];

    for (const supplier of suppliers) {
      const purchases = await Purchase.find({ supplier: supplier._id, status: 'received' });
      const totalPurchamount = purchases.reduce((sum, p) => sum + p.totalCost, 0);
      const totalPurchaseCount = purchases.length;

      const medicinesCount = await Medicine.countDocuments({ supplier: supplier._id });
      const medicines = await Medicine.find({ supplier: supplier._id });
      const totalMedicineValue = medicines.reduce((sum, m) => sum + m.price * m.quantity, 0);

      const avgOrderValue = totalPurchaseCount > 0 ? totalPurchamount / totalPurchaseCount : 0;

      supplierStats.push({
        supplierId: supplier._id,
        supplierName: supplier.supplierName,
        phone: supplier.phone,
        email: supplier.email,
        totalPurchases: totalPurchamount,
        purchaseCount: totalPurchaseCount,
        medicinesSupplied: medicinesCount,
        totalMedicineValue,
        averageOrderValue: avgOrderValue.toFixed(2),
        rating: calculateSupplierRating(purchases),
      });
    }

    supplierStats.sort((a, b) => b.totalPurchases - a.totalPurchases);

    res.json({
      totalSuppliers: supplierStats.length,
      suppliers: supplierStats,
      topSupplier: supplierStats.length > 0 ? supplierStats[0] : null,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const calculateSupplierRating = (purchases) => {
  if (purchases.length === 0) return 0;
  const onTimeCount = purchases.filter((p) => {
    const created = new Date(p.createdAt);
    const updated = new Date(p.updatedAt);
    const daysDifference = (updated - created) / (1000 * 60 * 60 * 24);
    return daysDifference <= 7;
  }).length;

  const rating = (onTimeCount / purchases.length) * 5;
  return rating.toFixed(1);
};

// @desc    Get GSTR-1 style GST summary & invoice tax register
// @route   GET /api/reports/gst-summary
// @access  Private
const getGSTSummary = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = { status: 'completed' };

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const purchaseFilter = { status: 'received' };
    if (filter.createdAt) {
      purchaseFilter.createdAt = filter.createdAt;
    }
    const [sales, receivedPurchases] = await Promise.all([
      Sale.find(filter).sort({ createdAt: -1 }),
      Purchase.find(purchaseFilter).select('totalGstAmount totalCost purchaseNumber'),
    ]);

    const purchaseGstItc = Number(
      receivedPurchases.reduce((sum, p) => sum + Number(p.totalGstAmount || 0), 0).toFixed(2)
    );

    const slabMap = {};
    const hsnMap = {};
    let totalTaxableValue = 0;
    let totalGST = 0;
    let totalDiscount = 0;
    let totalInvoiceValue = 0;

    const invoices = sales.map((sale) => {
      const items = Array.isArray(sale.items) ? sale.items : [];
      const isInclusive = sale.gstMode === 'inclusive';
      const saleGst = Number(sale.gstAmount ?? sale.tax ?? 0);
      const saleDiscount = Number(sale.discount || 0);
      const taxableValue = Math.max(0, Number(sale.totalAmount || 0) - saleGst);
      const saleGrossSum = items.reduce(
        (s, it) => s + Number(it.quantity || 0) * Number(it.price || 0),
        0
      );
      const discountFactor =
        saleGrossSum > 0 ? Math.max(0, (saleGrossSum - saleDiscount) / saleGrossSum) : 1;

      totalTaxableValue += taxableValue;
      totalGST += saleGst;
      totalDiscount += saleDiscount;
      totalInvoiceValue += Number(sale.totalAmount || 0);

      items.forEach((item) => {
        const origQty = Number(item.quantity || 0);
        const netQty = Math.max(0, origQty - Number(item.returnedQuantity || 0));
        if (netQty === 0) return;

        const rate = Number(item.gstRate ?? 0);
        const lineDiscounted = netQty * Number(item.price || 0) * discountFactor;
        const unitGst = Number(item.gstAmount || 0) / Math.max(1, origQty);
        const lineGst = netQty * unitGst;
        const lineTaxable = isInclusive
          ? Math.max(0, lineDiscounted - lineGst)
          : lineDiscounted;
        const lineGross = isInclusive ? lineDiscounted : lineDiscounted + lineGst;
        const key = String(rate);

        if (!slabMap[key]) {
          slabMap[key] = {
            rate,
            units: 0,
            taxableValue: 0,
            cgst: 0,
            sgst: 0,
            totalGst: 0,
            grossValue: 0,
          };
        }
        slabMap[key].units += netQty;
        slabMap[key].taxableValue += lineTaxable;
        slabMap[key].totalGst += lineGst;
        slabMap[key].cgst += lineGst / 2;
        slabMap[key].sgst += lineGst / 2;
        slabMap[key].grossValue += lineGross;

        const hsn = String(item.hsnCode || '').trim() || 'UNSPECIFIED';
        const hsnKey = `${hsn}::${rate}`;
        if (!hsnMap[hsnKey]) {
          hsnMap[hsnKey] = {
            hsnCode: hsn,
            rate,
            units: 0,
            taxableValue: 0,
            cgst: 0,
            sgst: 0,
            totalGst: 0,
            grossValue: 0,
          };
        }
        hsnMap[hsnKey].units += netQty;
        hsnMap[hsnKey].taxableValue += lineTaxable;
        hsnMap[hsnKey].totalGst += lineGst;
        hsnMap[hsnKey].cgst += lineGst / 2;
        hsnMap[hsnKey].sgst += lineGst / 2;
        hsnMap[hsnKey].grossValue += lineGross;
      });

      return {
        _id: sale._id,
        billNumber: sale.billNumber,
        date: sale.createdAt,
        customerName: sale.customerName || 'Walk-in',
        customerGstin: sale.customerGstin || '',
        saleMode: sale.saleMode || 'retail',
        paymentMethod: sale.paymentMethod,
        gstMode: sale.gstMode || 'exclusive',
        taxableValue,
        cgst: saleGst / 2,
        sgst: saleGst / 2,
        gstAmount: saleGst,
        discount: saleDiscount,
        totalAmount: Number(sale.totalAmount || 0),
      };
    });

    const slabs = Object.values(slabMap).sort((a, b) => a.rate - b.rate);
    const hsnSummary = Object.values(hsnMap).sort((a, b) => b.grossValue - a.grossValue);

    res.json({
      totals: {
        totalInvoices: sales.length,
        totalTaxableValue,
        totalCGST: totalGST / 2,
        totalSGST: totalGST / 2,
        totalGST,
        totalDiscount,
        totalInvoiceValue,
        purchaseGstItc,
        purchaseCount: receivedPurchases.length,
        netGstPayable: Number((totalGST - purchaseGstItc).toFixed(2)),
      },
      slabs,
      hsnSummary,
      invoices,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get Schedule H / H1 / X Drug Register Report
// @route   GET /api/reports/schedule-register
// @access  Private
const getScheduleRegister = async (req, res) => {
  try {
    const { startDate, endDate, schedule = 'h1x' } = req.query;
    const filter = { status: 'completed' };

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const allowedSchedules =
      schedule === 'all'
        ? ['H', 'H1', 'X']
        : ['H', 'H1', 'X'].includes(schedule)
          ? [schedule]
          : ['H1', 'X'];

    const sales = await Sale.find(filter)
      .populate('items.medicineId', 'name batchNumber scheduleType manufacturer genericSalt hsnCode')
      .populate('staffId', 'name')
      .sort({ createdAt: -1 });

    const entries = [];
    const billSet = new Set();
    let totalUnits = 0;
    let h1Units = 0;
    let xUnits = 0;
    let hUnits = 0;

    sales.forEach((sale) => {
      (sale.items || []).forEach((item) => {
        const med = item.medicineId;
        const scheduleType = med?.scheduleType || 'OTC';
        if (!allowedSchedules.includes(scheduleType)) return;

        const netQty = Math.max(0, Number(item.quantity || 0) - Number(item.returnedQuantity || 0));
        if (netQty === 0) return;

        billSet.add(String(sale._id));
        totalUnits += netQty;
        if (scheduleType === 'H1') h1Units += netQty;
        if (scheduleType === 'X') xUnits += netQty;
        if (scheduleType === 'H') hUnits += netQty;

        entries.push({
          _id: `${sale._id}-${med?._id || item.medicineName}`,
          date: sale.createdAt,
          billNumber: sale.billNumber,
          patientName: sale.customerName || 'Walk-in Patient',
          patientPhone: sale.customerPhone || '',
          doctorName: sale.doctorName || '',
          prescriptionNumber: sale.prescriptionNumber || '',
          medicineName: item.medicineName || med?.name || 'Medicine',
          genericSalt: med?.genericSalt || '',
          batchNumber: med?.batchNumber || '',
          manufacturer: med?.manufacturer || '',
          scheduleType,
          quantity: netQty,
          staffName: sale.staffId?.name || 'Counter',
        });
      });
    });

    res.json({
      summary: {
        totalEntries: entries.length,
        totalUnits,
        h1Units,
        xUnits,
        hUnits,
        uniqueBills: billSet.size,
      },
      entries,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Inventory Valuation, Stock Risk & Expiry Loss Report
// @route   GET /api/reports/inventory-valuation
// @access  Private
const getInventoryValuation = async (req, res) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    let settings = await Settings.findOne().lean();
    const expiryAlertDays = Number(settings?.expiryAlertDays || 30);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const medicines = await Medicine.find({ itemType: { $ne: 'service' } })
      .populate('supplier', 'supplierName')
      .sort({ name: 1 })
      .lean();

    let totalUnits = 0;
    let retailValue = 0;
    let costValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let nearExpiryCount = 0;
    let expiredCount = 0;
    let nearExpiryValue = 0;
    let expiredLossValue = 0;

    const categoryMap = {};

    const items = medicines.map((m) => {
      const qty = Number(m.quantity || 0);
      const price = Number(m.price || 0);
      const purchasePrice = Number(m.purchasePrice || 0);
      const itemRetail = qty * price;
      const itemCost = qty * purchasePrice;
      const daysLeft = m.expiryDate
        ? Math.ceil((new Date(m.expiryDate) - today) / (1000 * 60 * 60 * 24))
        : null;
      const isExpired = Boolean(m.isExpired) || (daysLeft !== null && daysLeft < 0);
      const isNearExpiry = !isExpired && daysLeft !== null && daysLeft <= expiryAlertDays;
      const isOutOfStock = qty <= 0;
      const isLowStock = !isOutOfStock && qty <= Number(m.reorderLevel ?? 10);

      let status = 'healthy';
      if (isExpired) status = 'expired';
      else if (isOutOfStock) status = 'out_of_stock';
      else if (isNearExpiry) status = 'near_expiry';
      else if (isLowStock) status = 'low_stock';

      totalUnits += qty;
      retailValue += itemRetail;
      costValue += itemCost;
      if (isOutOfStock) outOfStockCount += 1;
      if (isLowStock) lowStockCount += 1;
      if (isNearExpiry) {
        nearExpiryCount += 1;
        nearExpiryValue += itemRetail;
      }
      if (isExpired) {
        expiredCount += 1;
        expiredLossValue += itemRetail;
      }

      const catKey = m.category || 'Uncategorized';
      if (!categoryMap[catKey]) {
        categoryMap[catKey] = { category: catKey, skus: 0, units: 0, retailValue: 0, costValue: 0 };
      }
      categoryMap[catKey].skus += 1;
      categoryMap[catKey].units += qty;
      categoryMap[catKey].retailValue += itemRetail;
      categoryMap[catKey].costValue += itemCost;

      return {
        _id: m._id,
        name: m.name,
        genericSalt: m.genericSalt || '',
        category: catKey,
        batchNumber: m.batchNumber || '',
        rackLocation: m.rackLocation || '',
        expiryDate: m.expiryDate,
        daysLeft,
        status,
        quantity: qty,
        reorderLevel: Number(m.reorderLevel ?? 10),
        price,
        purchasePrice: isAdmin ? purchasePrice : null,
        retailValue: Number(itemRetail.toFixed(2)),
        costValue: isAdmin ? Number(itemCost.toFixed(2)) : null,
        supplierName: m.supplier?.supplierName || 'N/A',
      };
    });

    const categories = Object.values(categoryMap)
      .map((c) => ({
        category: c.category,
        skus: c.skus,
        units: c.units,
        retailValue: Number(c.retailValue.toFixed(2)),
        costValue: isAdmin ? Number(c.costValue.toFixed(2)) : null,
      }))
      .sort((a, b) => b.retailValue - a.retailValue);

    res.json({
      summary: {
        totalSKUs: items.length,
        totalUnits,
        retailValue: Number(retailValue.toFixed(2)),
        costValue: isAdmin ? Number(costValue.toFixed(2)) : null,
        potentialMargin: isAdmin ? Number((retailValue - costValue).toFixed(2)) : null,
        lowStockCount,
        outOfStockCount,
        nearExpiryCount,
        expiredCount,
        nearExpiryValue: Number(nearExpiryValue.toFixed(2)),
        expiredLossValue: Number(expiredLossValue.toFixed(2)),
        expiryAlertDays,
      },
      categories,
      items,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Staff & Payment Mode Performance Report
// @route   GET /api/reports/staff-performance
// @access  Private
const getStaffPerformance = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const match = { status: 'completed' };
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        match.createdAt.$lte = end;
      }
    }

    const sales = await Sale.find(match)
      .populate('staffId', 'name email role')
      .lean();

    const staffMap = {};
    const paymentTotals = { cash: 0, card: 0, digital: 0, cheque: 0 };
    let totalRevenue = 0;
    let totalDiscount = 0;

    sales.forEach((sale) => {
      const amt = Number(sale.totalAmount || 0);
      const disc = Number(sale.discount || 0);
      const splits = getSalePaymentSplits(sale);

      totalRevenue += amt;
      totalDiscount += disc;
      splits.forEach(({ method, amount }) => {
        paymentTotals[method] = (paymentTotals[method] || 0) + amount;
      });

      const sId = sale.staffId?._id ? String(sale.staffId._id) : 'counter';
      if (!staffMap[sId]) {
        staffMap[sId] = {
          staffId: sId,
          staffName: sale.staffId?.name || 'Counter / Walk-in',
          role: sale.staffId?.role || 'staff',
          billsCount: 0,
          totalRevenue: 0,
          totalDiscount: 0,
          cash: 0,
          card: 0,
          digital: 0,
          cheque: 0,
        };
      }
      staffMap[sId].billsCount += 1;
      staffMap[sId].totalRevenue += amt;
      staffMap[sId].totalDiscount += disc;
      splits.forEach(({ method, amount }) => {
        staffMap[sId][method] = (staffMap[sId][method] || 0) + amount;
      });
    });

    const staff = Object.values(staffMap)
      .map((entry) => ({
        ...entry,
        totalRevenue: Number(entry.totalRevenue.toFixed(2)),
        totalDiscount: Number(entry.totalDiscount.toFixed(2)),
        avgBillValue: entry.billsCount > 0 ? Number((entry.totalRevenue / entry.billsCount).toFixed(2)) : 0,
        cash: Number(entry.cash.toFixed(2)),
        card: Number(entry.card.toFixed(2)),
        digital: Number(entry.digital.toFixed(2)),
        cheque: Number(entry.cheque.toFixed(2)),
        sharePct: totalRevenue > 0 ? Number(((entry.totalRevenue / totalRevenue) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue);

    res.json({
      summary: {
        totalBills: sales.length,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalDiscount: Number(totalDiscount.toFixed(2)),
        avgBillValue: sales.length > 0 ? Number((totalRevenue / sales.length).toFixed(2)) : 0,
        paymentTotals: {
          cash: Number(paymentTotals.cash.toFixed(2)),
          card: Number(paymentTotals.card.toFixed(2)),
          digital: Number(paymentTotals.digital.toFixed(2)),
          cheque: Number(paymentTotals.cheque.toFixed(2)),
        },
      },
      staff,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Returns, Refunds & Cancelled Bills Audit Report
// @route   GET /api/reports/returns-audit
// @access  Private
const getReturnsAudit = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const match = {
      $or: [{ 'returns.0': { $exists: true } }, { status: 'cancelled' }],
    };
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        match.createdAt.$lte = end;
      }
    }

    const sales = await Sale.find(match)
      .populate('staffId', 'name')
      .populate('returns.processedBy', 'name')
      .sort({ updatedAt: -1 })
      .lean();

    const returnEntries = [];
    const cancelledSales = [];
    let totalReturnedUnits = 0;
    let totalRefundedAmount = 0;
    let cancelledBillsValue = 0;

    sales.forEach((sale) => {
      if (Array.isArray(sale.returns) && sale.returns.length > 0) {
        sale.returns.forEach((ret) => {
          const itemsArr = Array.isArray(ret.items) ? ret.items : [];
          const returnedUnits = itemsArr.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
          const refundAmount = Number(ret.refundAmount || 0);
          totalReturnedUnits += returnedUnits;
          totalRefundedAmount += refundAmount;

          returnEntries.push({
            returnedAt: ret.returnedAt || sale.updatedAt,
            billNumber: sale.billNumber,
            customerName: sale.customerName || 'Walk-in',
            processedBy: ret.processedBy?.name || sale.staffId?.name || 'Counter',
            reason: ret.reason || '—',
            returnedUnits,
            itemsSummary: itemsArr.map((it) => `${it.medicineName || 'Item'} ×${it.quantity}`).join(', '),
            refundAmount: Number(refundAmount.toFixed(2)),
          });
        });
      }

      if (sale.status === 'cancelled') {
        const amt = Number(sale.totalAmount || 0);
        cancelledBillsValue += amt;
        cancelledSales.push({
          _id: sale._id,
          date: sale.createdAt,
          billNumber: sale.billNumber,
          customerName: sale.customerName || 'Walk-in',
          staffName: sale.staffId?.name || 'Counter',
          paymentMethod: sale.paymentMethod,
          totalAmount: Number(amt.toFixed(2)),
        });
      }
    });

    returnEntries.sort((a, b) => new Date(b.returnedAt) - new Date(a.returnedAt));

    res.json({
      summary: {
        totalReturnEvents: returnEntries.length,
        totalReturnedUnits,
        totalRefundedAmount: Number(totalRefundedAmount.toFixed(2)),
        cancelledBillsCount: cancelledSales.length,
        cancelledBillsValue: Number(cancelledBillsValue.toFixed(2)),
      },
      returnEntries,
      cancelledSales,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get Lab Tests & Checkups report, readings register & breakdown
// @route   GET /api/reports/lab-tests
// @access  Private
const getLabTestReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = { status: { $ne: 'cancelled' } };

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const sales = await Sale.find(filter)
      .populate('customerId', 'name phone')
      .populate('items.medicineId', 'itemType sampleType normalRange purchasePrice')
      .sort({ createdAt: -1 })
      .lean();

    const register = [];
    const testMap = {};
    let totalTests = 0;
    let totalRevenue = 0;
    let totalCost = 0;
    let pendingCount = 0;
    let sampleCollectedCount = 0;
    let completedCount = 0;

    sales.forEach((sale) => {
      (sale.items || []).forEach((item) => {
        const isService = item.itemType === 'service' || item.medicineId?.itemType === 'service';
        if (!isService) return;
        const netQty = Math.max(0, Number(item.quantity || 0) - Number(item.returnedQuantity || 0));
        if (netQty <= 0) return;

        const unitPrice = Number(item.price || 0);
        const unitCost = Number(item.medicineId?.purchasePrice || 0);
        const lineRev = netQty * unitPrice;
        const lineCost = netQty * unitCost;
        const status = item.testStatus || 'pending';
        const testName = item.medicineName || 'Lab Test';
        const sampleType = item.sampleType || item.medicineId?.sampleType || 'Checkup';
        const normalRange = item.normalRange || item.medicineId?.normalRange || '';

        totalTests += netQty;
        totalRevenue += lineRev;
        totalCost += lineCost;
        if (status === 'completed') completedCount += 1;
        else if (status === 'sample_collected') sampleCollectedCount += 1;
        else pendingCount += 1;

        if (!testMap[testName]) {
          testMap[testName] = { name: testName, sampleType, count: 0, revenue: 0 };
        }
        testMap[testName].count += netQty;
        testMap[testName].revenue += lineRev;

        register.push({
          saleId: sale._id,
          itemId: item._id,
          billNumber: sale.billNumber,
          date: sale.createdAt,
          customerName: sale.customerName || sale.customerId?.name || 'Walk-in Patient',
          customerPhone: sale.customerPhone || sale.customerId?.phone || '',
          testName,
          sampleType,
          normalRange,
          testStatus: status,
          testResult: item.testResult || '',
          reportedAt: item.reportedAt || null,
          quantity: netQty,
          price: Number(lineRev.toFixed(2)),
        });
      });
    });

    const testBreakdown = Object.values(testMap).sort((a, b) => b.revenue - a.revenue);

    res.json({
      summary: {
        totalTests,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        netProfit: Number((totalRevenue - totalCost).toFixed(2)),
        pendingCount,
        sampleCollectedCount,
        completedCount,
      },
      testBreakdown,
      register,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get Customer Insights, Retention & VIP Spend report
// @route   GET /api/reports/customers
// @access  Private
const getCustomerAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const saleFilter = { status: 'completed' };

    if (startDate || endDate) {
      saleFilter.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        saleFilter.createdAt.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        saleFilter.createdAt.$lte = end;
      }
    }

    const [customers, sales] = await Promise.all([
      Customer.find({}).lean(),
      Sale.find(saleFilter).sort({ createdAt: -1 }).lean(),
    ]);

    const custStats = {};
    customers.forEach((c) => {
      custStats[String(c._id)] = {
        _id: c._id,
        name: c.name || 'Customer',
        phone: c.phone || '',
        email: c.email || '',
        chronicCondition: c.chronicCondition || '',
        refillCycleDays: c.refillCycleDays || 30,
        ordersCount: 0,
        totalSpent: 0,
        totalDiscount: 0,
        lastVisit: null,
      };
    });

    let walkInRevenue = 0;
    let walkInOrders = 0;

    sales.forEach((s) => {
      const amt = Number(s.totalAmount || 0);
      const disc = Number(s.discount || 0);
      const cid = s.customerId ? String(s.customerId) : null;
      if (cid && custStats[cid]) {
        custStats[cid].ordersCount += 1;
        custStats[cid].totalSpent += amt;
        custStats[cid].totalDiscount += disc;
        if (!custStats[cid].lastVisit || new Date(s.createdAt) > new Date(custStats[cid].lastVisit)) {
          custStats[cid].lastVisit = s.createdAt;
        }
      } else {
        walkInOrders += 1;
        walkInRevenue += amt;
      }
    });

    const customerLedger = Object.values(custStats)
      .map((c) => ({
        ...c,
        totalSpent: Number(c.totalSpent.toFixed(2)),
        totalDiscount: Number(c.totalDiscount.toFixed(2)),
        avgOrderValue: c.ordersCount > 0 ? Number((c.totalSpent / c.ordersCount).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount);

    const activeBuyers = customerLedger.filter((c) => c.ordersCount > 0);
    const repeatBuyersList = activeBuyers.filter((c) => c.ordersCount >= 2);
    const oneTimeList = activeBuyers.filter((c) => c.ordersCount === 1);

    const repeatRevenue = repeatBuyersList.reduce((sum, c) => sum + c.totalSpent, 0);
    const oneTimeRevenue = oneTimeList.reduce((sum, c) => sum + c.totalSpent, 0);
    const totalLinkedRevenue = repeatRevenue + oneTimeRevenue;
    const avgSpendPerBuyer = activeBuyers.length > 0 ? totalLinkedRevenue / activeBuyers.length : 0;
    const retentionRatePct =
      activeBuyers.length > 0 ? Number(((repeatBuyersList.length / activeBuyers.length) * 100).toFixed(1)) : 0;

    const topCustomer = customerLedger[0] || null;

    res.json({
      summary: {
        totalCustomers: customers.length,
        activeBuyers: activeBuyers.length,
        repeatBuyers: repeatBuyersList.length,
        retentionRatePct,
        repeatRevenue: Number(repeatRevenue.toFixed(2)),
        oneTimeRevenue: Number(oneTimeRevenue.toFixed(2)),
        walkInRevenue: Number(walkInRevenue.toFixed(2)),
        walkInOrders,
        avgSpendPerBuyer: Number(avgSpendPerBuyer.toFixed(2)),
        topCustomerName: topCustomer?.ordersCount > 0 ? topCustomer.name : '-',
        topCustomerSpend: topCustomer?.ordersCount > 0 ? topCustomer.totalSpent : 0,
      },
      topCustomers: customerLedger.filter((c) => c.ordersCount > 0).slice(0, 10),
      customerLedger,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get doctor-wise prescription sales & commission analytics
// @route   GET /api/reports/doctors
// @access  Private
const getDoctorAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter = {
      status: 'completed',
      doctorName: { $exists: true, $ne: '' },
    };

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = e;
      }
    }

    const sales = await Sale.find(filter).sort({ createdAt: -1 });
    const docMap = {};
    let totalDoctorRevenue = 0;

    sales.forEach((sale) => {
      const rawName = String(sale.doctorName || '').trim();
      if (!rawName) return;
      const key = rawName.toLowerCase();
      if (!docMap[key]) {
        docMap[key] = {
          doctorName: rawName,
          billsCount: 0,
          patientsSet: new Set(),
          totalRevenue: 0,
          totalDiscount: 0,
          lastPrescriptionAt: sale.createdAt,
          medicineCounts: {},
        };
      }
      const entry = docMap[key];
      const amt = Number(sale.totalAmount || 0);
      entry.billsCount += 1;
      entry.totalRevenue += amt;
      entry.totalDiscount += Number(sale.discount || 0);
      totalDoctorRevenue += amt;

      const patKey = String(sale.customerPhone || sale.customerName || sale._id).trim().toLowerCase();
      entry.patientsSet.add(patKey);

      if (new Date(sale.createdAt) > new Date(entry.lastPrescriptionAt)) {
        entry.lastPrescriptionAt = sale.createdAt;
      }

      (sale.items || []).forEach((it) => {
        const mName = it.medicineName || 'Item';
        entry.medicineCounts[mName] = (entry.medicineCounts[mName] || 0) + Number(it.quantity || 0);
      });
    });

    const doctors = Object.values(docMap)
      .map((d) => {
        const topMedicines = Object.entries(d.medicineCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name]) => name);
        return {
          doctorName: d.doctorName,
          billsCount: d.billsCount,
          uniquePatients: d.patientsSet.size,
          totalRevenue: Number(d.totalRevenue.toFixed(2)),
          totalDiscount: Number(d.totalDiscount.toFixed(2)),
          avgBillValue: d.billsCount > 0 ? Number((d.totalRevenue / d.billsCount).toFixed(2)) : 0,
          lastPrescriptionAt: d.lastPrescriptionAt,
          topMedicines,
        };
      })
      .sort((a, b) => b.totalRevenue - a.totalRevenue);

    res.json({
      summary: {
        totalDoctors: doctors.length,
        totalBills: sales.length,
        totalRevenue: Number(totalDoctorRevenue.toFixed(2)),
        topDoctorName: doctors[0]?.doctorName || '-',
        topDoctorRevenue: doctors[0]?.totalRevenue || 0,
      },
      doctors,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Batch-wise stock & expiry report
// @route   GET /api/reports/batches
// @access  Private
const getBatchReport = async (req, res) => {
  try {
    const settings = (await Settings.findOne()) || { expiryAlertDays: 30, inventoryMethod: 'FEFO' };
    const alertDays = Number(settings.expiryAlertDays || 30);
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all').trim();

    const meds = await Medicine.find({ itemType: { $ne: 'service' }, quantity: { $gt: 0 } })
      .select('name batchNumber expiryDate quantity purchasePrice price mrp unitsPerPack packType rackLocation supplier createdAt isExpired')
      .limit(200);
    for (const m of meds) {
      await ensureMedicineBatches(m);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const alertCutoff = new Date(today);
    alertCutoff.setDate(alertCutoff.getDate() + alertDays);

    const batches = await MedicineBatch.find({ quantityPacks: { $gt: 0 } })
      .populate('medicineId', 'name category packType unitsPerPack rackLocation')
      .populate('supplierId', 'supplierName')
      .sort({ expiryDate: 1, purchaseDate: 1 })
      .limit(500)
      .lean();

    const rows = batches
      .map((b) => {
        const med = b.medicineId || {};
        const exp = new Date(b.expiryDate);
        const daysLeft = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const batchStatus = exp < today ? 'expired' : exp <= alertCutoff ? 'expiring_soon' : 'active';
        const upp = Math.max(1, Number(b.unitsPerPack || med.unitsPerPack || 1));
        return {
          _id: b._id,
          medicineName: med.name || 'Unknown',
          category: med.category || '',
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate,
          purchaseDate: b.purchaseDate,
          daysLeft,
          status: batchStatus,
          quantityPacks: Number(b.quantityPacks || 0),
          looseUnits: Math.round(Number(b.quantityPacks || 0) * upp),
          packType: med.packType || b.purchaseUnit || 'Strip',
          unitsPerPack: upp,
          rackLocation: b.rackLocation || med.rackLocation || '',
          supplierName: b.supplierId?.supplierName || '-',
          purchasePrice: Number(b.purchasePrice || 0),
          stockValue: Number((Number(b.quantityPacks || 0) * Number(b.purchasePrice || 0)).toFixed(2)),
        };
      })
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (search) {
          return (
            r.medicineName.toLowerCase().includes(search) ||
            r.batchNumber.toLowerCase().includes(search) ||
            r.rackLocation.toLowerCase().includes(search)
          );
        }
        return true;
      });

    res.json({
      inventoryMethod: settings.inventoryMethod || 'FEFO',
      alertDays,
      summary: {
        totalBatches: rows.length,
        expiredCount: rows.filter((r) => r.status === 'expired').length,
        expiringSoonCount: rows.filter((r) => r.status === 'expiring_soon').length,
        totalValue: Number(rows.reduce((s, r) => s + r.stockValue, 0).toFixed(2)),
      },
      batches: rows,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Date-wise batch item movement ledger
// @route   GET /api/reports/stock-movements
// @access  Private
const getStockMovementsReport = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const movementType = String(req.query.movementType || '').trim();
    const filter = {};
    if (movementType) filter.movementType = movementType;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ medicineName: regex }, { batchNumber: regex }, { referenceNumber: regex }];
    }
    if (req.query.startDate || req.query.endDate) {
      filter.movementDate = {};
      if (req.query.startDate) {
        const s = new Date(req.query.startDate);
        s.setHours(0, 0, 0, 0);
        filter.movementDate.$gte = s;
      }
      if (req.query.endDate) {
        const e = new Date(req.query.endDate);
        e.setHours(23, 59, 59, 999);
        filter.movementDate.$lte = e;
      }
    }

    const movements = await StockMovement.find(filter)
      .sort({ movementDate: -1, createdAt: -1 })
      .limit(300)
      .lean();

    res.json({ movements });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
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
};
