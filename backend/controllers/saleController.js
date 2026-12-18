const Sale = require('../models/Sale');
const Medicine = require('../models/Medicine');
const Customer = require('../models/Customer');
const Settings = require('../models/Settings');
const Counter = require('../models/Counter');
const { generateInvoicePDF } = require('../utils/pdfGenerator');
const { sendInvoiceEmail } = require('../utils/emailService');
const { sendSaleSMS } = require('../utils/smsService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { deductStockFromBatches, restoreStockToBatches } = require('../utils/batchInventory');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getInitialBillSequence = async () => {
  try {
    const result = await Sale.aggregate([
      { $match: { billNumber: { $type: 'string' } } },
      {
        $project: {
          num: {
            $let: {
              vars: {
                found: { $regexFind: { input: '$billNumber', regex: /(\d+)/ } },
              },
              in: {
                $toInt: {
                  $ifNull: [{ $arrayElemAt: ['$$found.captures', 0] }, '0'],
                },
              },
            },
          },
        },
      },
      { $group: { _id: null, maxSeq: { $max: '$num' } } },
    ]);
    return result?.[0]?.maxSeq || 0;
  } catch (error) {
    const lastSale = await Sale.findOne({ billNumber: /^BILL\d+$/ })
      .sort({ billNumber: -1 })
      .select('billNumber');
    if (!lastSale || !lastSale.billNumber) {
      return 0;
    }
    const match = String(lastSale.billNumber).match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }
};

const generateBillNumber = async () => {
  const initialSeq = await getInitialBillSequence();
  await Counter.updateOne(
    { _id: 'billNumber' },
    { $setOnInsert: { seq: initialSeq } },
    { upsert: true }
  );

  await Counter.updateOne(
    { _id: 'billNumber' },
    { $max: { seq: initialSeq } }
  );

  const counter = await Counter.findOneAndUpdate(
    { _id: 'billNumber' },
    { $inc: { seq: 1 } },
    { returnDocument: 'after' }
  );
  return `BILL${String(counter?.seq || 1).padStart(6, '0')}`;
};

// @desc    Get all sales with filters
// @route   GET /api/sales
// @access  Private
const getSales = async (req, res) => {
  try {
    const { startDate, endDate, paymentMethod, status, search, customerId, channel } = req.query;
    const filter = {};

    if (channel === 'online') filter.saleChannel = 'online';
    else if (channel === 'pos') filter.saleChannel = { $ne: 'online' };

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

    if (paymentMethod) filter.paymentMethod = paymentMethod;
    if (status) filter.status = status;
    if (customerId) filter.customerId = customerId;

    if (search) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { billNumber: regex },
        { onlineOrderNumber: regex },
        { customerName: regex },
        { customerPhone: regex },
        { customerEmail: regex },
        { doctorName: regex },
        { prescriptionNumber: regex },
      ];
    }

    const { isPaginated, page, limit, skip } = parsePagination(req.query, 10);

    if (isPaginated) {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const tomorrow = new Date(startOfToday);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [total, sales, matchingSales, todayCompletedSales] = await Promise.all([
        Sale.countDocuments(filter),
        Sale.find(filter)
          .populate('staffId', 'name email')
          .populate('customerId', 'name email phone')
          .populate('items.medicineId')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Sale.find(filter).select('totalAmount gstAmount tax discount status'),
        Sale.find({
          createdAt: { $gte: startOfToday, $lt: tomorrow },
          status: 'completed',
        }).select('totalAmount'),
      ]);

      let completedRevenue = 0;
      let completedCount = 0;
      let cancelledCount = 0;
      let totalGST = 0;
      let totalDiscount = 0;

      matchingSales.forEach((s) => {
        if (s.status === 'completed') {
          completedCount += 1;
          completedRevenue += s.totalAmount || 0;
          totalGST += s.gstAmount || s.tax || 0;
          totalDiscount += s.discount || 0;
        } else if (s.status === 'cancelled') {
          cancelledCount += 1;
        }
      });

      const avgBillValue = completedCount > 0 ? completedRevenue / completedCount : 0;
      const todayRevenue = todayCompletedSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);

      return res.json({
        data: sales,
        pagination: buildPaginationMeta(total, page, limit),
        summary: {
          completedRevenue,
          completedCount,
          cancelledCount,
          totalGST,
          totalDiscount,
          avgBillValue,
          todayRevenue,
        },
      });
    }

    const sales = await Sale.find(filter)
      .populate('staffId', 'name email')
      .populate('customerId', 'name email phone')
      .populate('items.medicineId')
      .sort({ createdAt: -1 });
    res.json(sales);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get sale by ID
// @route   GET /api/sales/:id
// @access  Private
const getSaleById = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('staffId', 'name email')
      .populate('customerId', 'name email phone')
      .populate('items.medicineId');

    if (sale) {
      res.json(sale);
    } else {
      res.status(404).json({ message: 'Sale not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a sale and update inventory
// @route   POST /api/sales
// @access  Private
const createSale = async (req, res) => {
  try {
    const {
      items,
      paymentMethod,
      paymentBreakdown,
      amountPaid,
      saleMode,
      customerGstin,
      customerDlNumber,
      discount = 0,
      customerEmail,
      customerPhone,
      customerName,
      customerId,
      doctorName,
      prescriptionNumber,
      prescriptionImageUrl,
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'No items in sale' });
    }

    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Phase 1: Validate all items & stock BEFORE mutating any inventory
    const gstMode = settings.gstMode === 'inclusive' ? 'inclusive' : 'exclusive';
    const validatedEntries = [];
    let grossSubtotal = 0;

    for (const item of items) {
      const qty = Number(item.quantity);
      if (!item.medicineId || Number.isNaN(qty) || qty < 1) {
        return res.status(400).json({ message: 'Each item must have a valid medicine and quantity >= 1' });
      }

      const medicine = await Medicine.findById(item.medicineId);
      if (!medicine) {
        return res.status(404).json({ message: `Medicine with ID ${item.medicineId} not found` });
      }

      const isService = medicine.itemType === 'service';

      if (!isService && (medicine.isExpired || new Date(medicine.expiryDate) < today)) {
        return res.status(400).json({
          message: `${medicine.name} (Batch ${medicine.batchNumber}) is expired and cannot be sold`,
        });
      }

      const requestedUnit = item.saleUnit === 'loose' ? 'loose' : 'pack';
      const unitsPerPack = isService ? 1 : Math.max(1, Number(medicine.unitsPerPack || 1));
      const isLoose = !isService && requestedUnit === 'loose' && medicine.allowLooseSale && unitsPerPack > 1;

      if (!isService && requestedUnit === 'loose' && (!medicine.allowLooseSale || unitsPerPack <= 1)) {
        return res.status(400).json({
          message: `Loose tablet/unit sale is not enabled for ${medicine.name}`,
        });
      }

      const freeQty = !isService && !Number.isNaN(Number(item.freeQuantity))
        ? Math.max(0, Number(item.freeQuantity || 0))
        : 0;
      const totalStockUnits = qty + freeQty;
      const packQtyRequired = isService
        ? 0
        : isLoose
          ? Number((totalStockUnits / unitsPerPack).toFixed(4))
          : totalStockUnits;
      if (!isService && Number(medicine.quantity) + 1e-6 < packQtyRequired) {
        const availLoose = Math.floor(Number(medicine.quantity || 0) * unitsPerPack);
        return res.status(400).json({
          message: isLoose
            ? `Insufficient stock for ${medicine.name}. Available: ${availLoose} loose units`
            : `Insufficient stock for ${medicine.name}. Available: ${medicine.quantity}`,
        });
      }

      const basePackPrice =
        saleMode === 'wholesale' && Boolean(settings.wholesaleEnabled) && Number(medicine.wholesalePrice || 0) > 0
          ? Number(medicine.wholesalePrice)
          : Number(medicine.price);

      const unitPrice = isLoose
        ? Number((basePackPrice / unitsPerPack).toFixed(2))
        : basePackPrice;
      const itemSubtotal = Number((unitPrice * qty).toFixed(2));
      const gstRate =
        medicine.gstRate !== undefined && medicine.gstRate !== null
          ? Number(medicine.gstRate)
          : isService
            ? 0
            : Number(settings.defaultGSTRate ?? 18);

      grossSubtotal += itemSubtotal;

      validatedEntries.push({
        medicine,
        isService,
        qty,
        freeQty,
        saleUnit: isLoose ? 'loose' : 'pack',
        packType: isService ? 'Test' : medicine.packType || 'Strip',
        unitsPerPack,
        packQtyRequired,
        unitPrice,
        itemSubtotal,
        gstRate,
      });
    }

    const discountAmount = Math.min(grossSubtotal, Math.max(0, Number(discount || 0)));
    const discountFactor =
      grossSubtotal > 0 ? Math.max(0, (grossSubtotal - discountAmount) / grossSubtotal) : 1;

    let totalGST = 0;
    for (const entry of validatedEntries) {
      const lineDiscounted = entry.itemSubtotal * discountFactor;
      if (gstMode === 'inclusive') {
        const itemTaxable =
          entry.gstRate > 0 ? lineDiscounted / (1 + entry.gstRate / 100) : lineDiscounted;
        entry.itemGST = lineDiscounted - itemTaxable;
      } else {
        entry.itemGST = (lineDiscounted * entry.gstRate) / 100;
      }
      totalGST += entry.itemGST;
    }

    const totalAmount =
      gstMode === 'inclusive'
        ? Math.max(0, grossSubtotal - discountAmount)
        : Math.max(0, grossSubtotal - discountAmount + totalGST);

    const resolvedSaleMode =
      saleMode === 'wholesale' && Boolean(settings.wholesaleEnabled) ? 'wholesale' : 'retail';

    let linkedCustomer = null;
    if (customerId) {
      linkedCustomer = await Customer.findById(customerId);
    }

    const ALLOWED_SPLIT_METHODS = new Set(['cash', 'card', 'cheque', 'digital']);
    let normalizedBreakdown = [];
    let resolvedAmountPaid = Number(totalAmount.toFixed(2));
    let resolvedDueAmount = 0;
    let resolvedPaymentStatus = 'paid';

    if (paymentMethod === 'credit') {
      if (!settings.creditKhataEnabled) {
        return res.status(400).json({ message: 'Credit / Udhaar billing is currently disabled in Settings' });
      }
      if (!linkedCustomer) {
        return res.status(400).json({ message: 'Please select a registered customer/party for Credit (Udhaar) billing' });
      }
      const requestedPaid = Number(Number(amountPaid || 0).toFixed(2));
      if (Number.isNaN(requestedPaid) || requestedPaid < 0 || requestedPaid > totalAmount + 0.01) {
        return res.status(400).json({ message: 'Invalid advance/paid amount for credit sale' });
      }
      resolvedAmountPaid = Math.min(Number(totalAmount.toFixed(2)), requestedPaid);
      resolvedDueAmount = Math.max(0, Number((totalAmount - resolvedAmountPaid).toFixed(2)));
      resolvedPaymentStatus = resolvedDueAmount <= 0.01 ? 'paid' : resolvedAmountPaid > 0 ? 'partial' : 'unpaid';

      if (
        Number(linkedCustomer.creditLimit || 0) > 0 &&
        Number(linkedCustomer.creditBalance || 0) + resolvedDueAmount > Number(linkedCustomer.creditLimit) + 0.05
      ) {
        return res.status(400).json({
          message: `Credit limit (${Number(linkedCustomer.creditLimit).toFixed(2)}) exceeded for ${linkedCustomer.name}`,
        });
      }
      if (resolvedAmountPaid > 0) {
        normalizedBreakdown = [{ method: 'cash', amount: resolvedAmountPaid }];
      }
    } else if (paymentMethod === 'split') {
      const rawList = Array.isArray(paymentBreakdown) ? paymentBreakdown : [];
      normalizedBreakdown = rawList
        .map((entry) => ({
          method: String(entry?.method || '').toLowerCase(),
          amount: Number(Number(entry?.amount || 0).toFixed(2)),
        }))
        .filter((entry) => ALLOWED_SPLIT_METHODS.has(entry.method) && entry.amount > 0);

      if (normalizedBreakdown.length < 2) {
        return res.status(400).json({
          message: 'Split payment requires at least 2 payment methods with amounts greater than 0',
        });
      }
      const splitTotal = normalizedBreakdown.reduce((sum, entry) => sum + entry.amount, 0);
      if (splitTotal < totalAmount - 0.05) {
        return res.status(400).json({
          message: `Split payment total (${splitTotal.toFixed(2)}) is less than payable amount (${totalAmount.toFixed(2)})`,
        });
      }
      // Adjust excess cash tendered (change returned) so paymentBreakdown equals net totalAmount
      const excess = Number((splitTotal - totalAmount).toFixed(2));
      if (excess > 0.01) {
        const cashEntry = normalizedBreakdown.find((entry) => entry.method === 'cash');
        if (!cashEntry || cashEntry.amount < excess - 0.01) {
          return res.status(400).json({
            message: `Non-cash split total cannot exceed payable amount (${totalAmount.toFixed(2)})`,
          });
        }
        cashEntry.amount = Math.max(0, Number((cashEntry.amount - excess).toFixed(2)));
        normalizedBreakdown = normalizedBreakdown.filter((entry) => entry.amount > 0);
      }
    } else {
      if (!ALLOWED_SPLIT_METHODS.has(String(paymentMethod || '').toLowerCase())) {
        return res.status(400).json({ message: 'Invalid payment method' });
      }
      normalizedBreakdown = [
        {
          method: String(paymentMethod).toLowerCase(),
          amount: Number(totalAmount.toFixed(2)),
        },
      ];
    }

    // Phase 2: Generate billNumber & deduct stock (FIFO / LIFO / FEFO multi-batch auto-split)
    const billNumber = await generateBillNumber();
    const inventoryMethod = settings?.inventoryMethod || 'FEFO';
    const processedItems = [];
    for (const entry of validatedEntries) {
      let batchNumberUsed = entry.medicine.batchNumber || '';
      if (!entry.isService) {
        const breakdown = await deductStockFromBatches({
          medicine: entry.medicine,
          packQtyRequired: entry.packQtyRequired,
          method: inventoryMethod,
          referenceType: 'Sale',
          referenceNumber: billNumber,
          performedBy: req.user?._id,
        });
        if (breakdown.length > 0) {
          batchNumberUsed = breakdown.map((b) => b.batchNumber).join(', ');
        }
      }

      processedItems.push({
        medicineId: entry.medicine._id,
        medicineName: entry.medicine.name,
        batchNumber: batchNumberUsed,
        quantity: entry.qty,
        freeQuantity: entry.freeQty || 0,
        price: entry.unitPrice,
        subtotal: entry.itemSubtotal,
        gstRate: entry.gstRate,
        gstAmount: entry.itemGST,
        hsnCode: entry.medicine.hsnCode || '',
        saleUnit: entry.saleUnit,
        packType: entry.packType,
        unitsPerPack: entry.unitsPerPack,
        itemType: entry.isService ? 'service' : 'medicine',
        sampleType: entry.isService ? entry.medicine.sampleType || '' : '',
        normalRange: entry.isService ? entry.medicine.normalRange || '' : '',
        testStatus: entry.isService ? 'pending' : 'pending',
        testResult: '',
        returnedQuantity: 0,
      });
    }

    // Phase 3: Create Sale with unique bill number
    let createdSale;
    let activeBillNumber = billNumber;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (attempt > 0) activeBillNumber = await generateBillNumber();
      const sale = new Sale({
        billNumber: activeBillNumber,
        items: processedItems,
        totalAmount,
        paymentMethod,
        paymentBreakdown: normalizedBreakdown,
        paymentStatus: resolvedPaymentStatus,
        amountPaid: resolvedAmountPaid,
        dueAmount: resolvedDueAmount,
        saleMode: resolvedSaleMode,
        customerGstin:
          String(customerGstin || linkedCustomer?.gstin || '')
            .trim()
            .toUpperCase(),
        customerDlNumber:
          String(customerDlNumber || linkedCustomer?.drugLicenseNumber || '')
            .trim()
            .toUpperCase(),
        discount: discountAmount,
        tax: totalGST,
        gstAmount: totalGST,
        gstMode,
        customerId: customerId || undefined,
        customerName: customerName ? String(customerName).trim() : '',
        customerEmail: customerEmail ? String(customerEmail).trim().toLowerCase() : '',
        customerPhone: customerPhone ? String(customerPhone).trim() : '',
        doctorName: doctorName ? String(doctorName).trim() : '',
        prescriptionNumber: prescriptionNumber ? String(prescriptionNumber).trim() : '',
        prescriptionImageUrl: prescriptionImageUrl ? String(prescriptionImageUrl).trim() : '',
        staffId: req.user._id,
        status: 'completed',
      });

      try {
        createdSale = await sale.save();
        break;
      } catch (error) {
        if (error.code === 11000 && attempt < 4) {
          continue;
        }
        throw error;
      }
    }

    if (!createdSale) {
      return res.status(500).json({ message: 'Failed to generate unique bill number' });
    }

    // Update customer Udhaar / Khata if credit due > 0
    if (linkedCustomer && resolvedDueAmount > 0) {
      linkedCustomer.creditBalance = Number(
        (Number(linkedCustomer.creditBalance || 0) + resolvedDueAmount).toFixed(2)
      );
      linkedCustomer.khataEntries.push({
        type: 'debit',
        amount: resolvedDueAmount,
        method: 'credit',
        billNumber: createdSale.billNumber,
        saleId: createdSale._id,
        note:
          resolvedAmountPaid > 0
            ? `Partial credit bill (Paid ${resolvedAmountPaid.toFixed(2)}, Due ${resolvedDueAmount.toFixed(2)})`
            : `Credit bill ${createdSale.billNumber}`,
        recordedBy: req.user._id,
        recordedAt: new Date(),
      });
      await linkedCustomer.save();
    }

    await createdSale.populate('staffId', 'name email');
    await createdSale.populate('items.medicineId');

    // Send emails/SMS if configured
    if (customerEmail || customerPhone) {
      try {
        if (customerEmail && settings.emailEnabled) {
          const pdfBuffer = await generateInvoicePDF(createdSale, settings);
          await sendInvoiceEmail(customerEmail, billNumber, pdfBuffer, settings.pharmacyName);
        }

        if (customerPhone && settings.smsEnabled) {
          await sendSaleSMS(customerPhone, billNumber, totalAmount, settings);
        }
      } catch (error) {
        console.error('Error sending invoice:', error.message);
      }
    }

    res.status(201).json(createdSale);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get today's sales
// @route   GET /api/sales/today/summary
// @access  Private
const getTodaysSales = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const sales = await Sale.find({
      createdAt: { $gte: today, $lt: tomorrow },
      status: 'completed',
    }).populate('items.medicineId');

    const totalRevenue = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const totalSales = sales.length;

    res.json({
      totalRevenue,
      totalSales,
      sales,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Cancel a sale (reverse inventory)
// @route   PUT /api/sales/:id/cancel
// @access  Private
const cancelSale = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    if (sale.status === 'cancelled') {
      return res.status(400).json({ message: 'Sale is already cancelled' });
    }

    if (Number(sale.refundedAmount || 0) > 0) {
      return res.status(400).json({
        message: 'Bills with partial returns cannot be cancelled; use Return Items for remaining units',
      });
    }

    const hasCompletedLabTest = (sale.items || []).some(
      (item) => (item.itemType === 'service' || item.medicineId?.itemType === 'service') && item.testStatus === 'completed'
    );
    if (hasCompletedLabTest) {
      return res.status(400).json({
        message: 'Cannot cancel a bill after a lab test report is marked Report Ready',
      });
    }

    // Restore remaining (non-returned) inventory for stocked medicines
    for (const item of sale.items) {
      if (item.itemType === 'service') continue;
      const remainingQty = Math.max(
        0,
        Number(item.quantity || 0) + Number(item.freeQuantity || 0) - Number(item.returnedQuantity || 0)
      );
      if (remainingQty <= 0) continue;
      const upp = Math.max(1, Number(item.unitsPerPack || 1));
      const restorePacks =
        item.saleUnit === 'loose' && upp > 1
          ? Number((remainingQty / upp).toFixed(4))
          : remainingQty;
      const medicine = await Medicine.findById(item.medicineId);
      if (medicine && medicine.itemType !== 'service') {
        await restoreStockToBatches({
          medicine,
          packQtyToRestore: restorePacks,
          batchNumber: String(item.batchNumber || '').split(',')[0].trim(),
          movementType: 'CANCEL_RESTORE',
          referenceType: 'Sale',
          referenceNumber: sale.billNumber,
          performedBy: req.user?._id,
        });
      }
    }

    // Reverse unpaid Udhaar if credit sale is cancelled
    if (sale.customerId && Number(sale.dueAmount || 0) > 0) {
      const cust = await Customer.findById(sale.customerId);
      if (cust) {
        const reverseAmt = Number(sale.dueAmount || 0);
        cust.creditBalance = Math.max(0, Number((Number(cust.creditBalance || 0) - reverseAmt).toFixed(2)));
        cust.khataEntries.push({
          type: 'credit',
          amount: reverseAmt,
          method: 'credit',
          billNumber: sale.billNumber,
          saleId: sale._id,
          note: `Reversed on cancelled bill ${sale.billNumber}`,
          recordedBy: req.user._id,
          recordedAt: new Date(),
        });
        await cust.save();
      }
      sale.dueAmount = 0;
      sale.paymentStatus = 'paid';
    }

    sale.status = 'cancelled';
    const updatedSale = await sale.save();
    await updatedSale.populate('staffId', 'name email');
    await updatedSale.populate('customerId', 'name email phone');
    await updatedSale.populate('items.medicineId');
    res.json(updatedSale);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Process partial sales return & restore inventory
// @route   PUT /api/sales/:id/return
// @access  Private
const returnSaleItems = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }
    if (sale.status !== 'completed') {
      return res.status(400).json({ message: 'Only completed sales can be partially returned' });
    }

    const { items = [], reason = '' } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Please specify at least one item to return' });
    }

    const isInclusive = sale.gstMode === 'inclusive';
    const subtotalSum = sale.items.reduce((sum, it) => sum + Number(it.subtotal || 0), 0);
    const discountFactor =
      subtotalSum > 0
        ? Math.max(0, (subtotalSum - Number(sale.discount || 0)) / subtotalSum)
        : 1;

    const validatedReturns = [];
    for (const reqItem of items) {
      const qty = Number(reqItem.quantity);
      if (!reqItem.medicineId || Number.isNaN(qty) || qty < 1) {
        return res.status(400).json({ message: 'Each returned item must have a valid quantity >= 1' });
      }
      const saleItem = sale.items.find((it) =>
        reqItem.itemId
          ? String(it._id) === String(reqItem.itemId)
          : String(it.medicineId) === String(reqItem.medicineId)
      );
      if (!saleItem) {
        return res.status(400).json({ message: 'Returned item does not belong to this sale' });
      }
      if (saleItem.itemType === 'service' && saleItem.testStatus === 'completed') {
        return res.status(400).json({
          message: `Cannot return "${saleItem.medicineName}" after its lab report is marked Report Ready`,
        });
      }
      const remaining = Number(saleItem.quantity || 0) - Number(saleItem.returnedQuantity || 0);
      if (qty > remaining) {
        return res.status(400).json({
          message: `Cannot return ${qty} of ${saleItem.medicineName}. Remaining returnable: ${remaining}`,
        });
      }

      const origQty = Math.max(1, Number(saleItem.quantity || 1));
      const unitGst = Number(saleItem.gstAmount || 0) / origQty;
      const gstRefund = Number((unitGst * qty).toFixed(2));
      const netLineSubtotal = Number(saleItem.price || 0) * qty * discountFactor;
      const itemRefund = Number(
        (isInclusive ? netLineSubtotal : netLineSubtotal + gstRefund).toFixed(2)
      );

      validatedReturns.push({
        saleItem,
        qty,
        gstRefund,
        itemRefund,
      });
    }

    let totalRefund = 0;
    let totalGstRefund = 0;
    const returnLogItems = [];

    for (const entry of validatedReturns) {
      if (entry.saleItem.itemType !== 'service') {
        const upp = Math.max(1, Number(entry.saleItem.unitsPerPack || 1));
        const restorePacks =
          entry.saleItem.saleUnit === 'loose' && upp > 1
            ? Number((entry.qty / upp).toFixed(4))
            : entry.qty;
        const medicine = await Medicine.findById(entry.saleItem.medicineId);
        if (medicine && medicine.itemType !== 'service') {
          await restoreStockToBatches({
            medicine,
            packQtyToRestore: restorePacks,
            batchNumber: String(entry.saleItem.batchNumber || '').split(',')[0].trim(),
            movementType: 'RETURN_IN',
            referenceType: 'Sale',
            referenceNumber: sale.billNumber,
            performedBy: req.user?._id,
          });
        }
      }
      entry.saleItem.returnedQuantity = Number(entry.saleItem.returnedQuantity || 0) + entry.qty;
      totalRefund += entry.itemRefund;
      totalGstRefund += entry.gstRefund;

      returnLogItems.push({
        medicineId: entry.saleItem.medicineId,
        medicineName: entry.saleItem.medicineName,
        quantity: entry.qty,
        refundAmount: entry.itemRefund,
      });
    }

    const creditNoteCounter = await Counter.findByIdAndUpdate(
      'creditNoteNumber',
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const creditNoteNumber = `CN${String(creditNoteCounter.seq).padStart(6, '0')}`;

    sale.refundedAmount = Number((Number(sale.refundedAmount || 0) + totalRefund).toFixed(2));
    sale.totalAmount = Number(Math.max(0, Number(sale.totalAmount || 0) - totalRefund).toFixed(2));
    sale.gstAmount = Number(Math.max(0, Number(sale.gstAmount || 0) - totalGstRefund).toFixed(2));
    sale.tax = sale.gstAmount;
    sale.returns.push({
      creditNoteNumber,
      returnedAt: new Date(),
      processedBy: req.user._id,
      reason: String(reason || '').trim(),
      refundAmount: Number(totalRefund.toFixed(2)),
      items: returnLogItems,
    });

    const allReturned = sale.items.every(
      (it) => Number(it.returnedQuantity || 0) >= Number(it.quantity || 0)
    );
    if (sale.customerId && Number(sale.dueAmount || 0) > 0 && totalRefund > 0) {
      const cust = await Customer.findById(sale.customerId);
      const reverseAmt = allReturned
        ? Number(sale.dueAmount || 0)
        : Math.min(Number(sale.dueAmount || 0), Number(totalRefund.toFixed(2)));
      if (cust && reverseAmt > 0) {
        cust.creditBalance = Math.max(0, Number((Number(cust.creditBalance || 0) - reverseAmt).toFixed(2)));
        cust.khataEntries.push({
          type: 'credit',
          amount: reverseAmt,
          method: 'credit',
          billNumber: sale.billNumber,
          saleId: sale._id,
          note: allReturned
            ? `Reversed on full return of bill ${sale.billNumber}`
            : `Reduced on partial return (${creditNoteNumber}) of bill ${sale.billNumber}`,
          recordedBy: req.user._id,
          recordedAt: new Date(),
        });
        await cust.save();
      }
      sale.dueAmount = Math.max(0, Number((Number(sale.dueAmount || 0) - reverseAmt).toFixed(2)));
      if (sale.dueAmount <= 0.01) {
        sale.dueAmount = 0;
        sale.paymentStatus = 'paid';
      }
    }
    if (allReturned) {
      sale.status = 'cancelled';
    }

    const updatedSale = await sale.save();
    await updatedSale.populate('staffId', 'name email');
    await updatedSale.populate('customerId', 'name email phone');
    await updatedSale.populate('items.medicineId');
    res.json(updatedSale);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Download invoice PDF
// @route   GET /api/sales/:id/download-pdf
// @access  Private
const downloadInvoicePDF = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('staffId', 'name email')
      .populate('customerId', 'name email phone')
      .populate('items.medicineId');

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
    }

    const pdfBuffer = await generateInvoicePDF(sale, settings);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Invoice_${sale.billNumber}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Send invoice via email
// @route   POST /api/sales/:id/send-email
// @access  Private
const sendInvoiceViaEmail = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('staffId', 'name email')
      .populate('customerId', 'name email phone')
      .populate('items.medicineId');

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({ pharmacyName: 'My Pharmacy' });
    }

    const pdfBuffer = await generateInvoicePDF(sale, settings);
    const result = await sendInvoiceEmail(email, sale.billNumber, pdfBuffer, settings.pharmacyName);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Sync bill counter with existing sales
// @route   POST /api/sales/sync-counter
// @access  Private/Admin
const syncBillCounter = async (req, res) => {
  try {
    const maxSeq = await getInitialBillSequence();
    await Counter.updateOne(
      { _id: 'billNumber' },
      { $set: { seq: maxSeq } },
      { upsert: true }
    );
    res.json({ message: 'Bill counter synced', current: maxSeq, next: maxSeq + 1 });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update lab/checkup test results & status on a sale
// @route   PATCH /api/sales/:id/test-results
// @access  Private
const updateSaleTestResults = async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    const { results } = req.body;
    if (!Array.isArray(results)) {
      return res.status(400).json({ message: 'Results array is required' });
    }

    const validStatuses = ['pending', 'sample_collected', 'completed'];
    for (const entry of results) {
      const item = sale.items.id(entry.itemId);
      if (!item) continue;
      if (entry.testStatus && validStatuses.includes(entry.testStatus)) {
        item.testStatus = entry.testStatus;
      }
      if (entry.testResult !== undefined) {
        item.testResult = String(entry.testResult).trim();
      }
      if (item.testStatus === 'completed' || item.testResult) {
        item.reportedAt = new Date();
      }
    }

    const updatedSale = await sale.save();
    await updatedSale.populate('staffId', 'name email');
    await updatedSale.populate('customerId', 'name email phone');
    await updatedSale.populate('items.medicineId');
    res.json(updatedSale);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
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
};
