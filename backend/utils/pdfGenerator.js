const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const formatCurrency = (value, currency = 'INR') => {
    const formatted = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(value || 0));
    return `${currency || 'INR'} ${formatted}`;
};

const formatDate = (value) => new Date(value).toLocaleDateString('en-IN');
const formatTime = (value) =>
    new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

const drawDivider = (doc, y, color = '#E2E8F0') => {
    doc.save();
    doc.strokeColor(color).lineWidth(0.8).moveTo(36, y).lineTo(doc.page.width - 36, y).stroke();
    doc.restore();
};

const loadImageBuffer = async (url) => {
    if (!url) return null;
    const raw = String(url).trim();
    if (raw.startsWith('/uploads/')) {
        const relPath = raw.replace(/^\/+/, '');
        const absPath = path.join(__dirname, '..', relPath);
        if (!fs.existsSync(absPath)) return null;
        try {
            return fs.readFileSync(absPath);
        } catch {
            return null;
        }
    }
    if (/^https?:\/\//i.test(raw)) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4000);
            const res = await fetch(raw, { signal: controller.signal });
            clearTimeout(timer);
            if (!res.ok) return null;
            const arr = await res.arrayBuffer();
            return Buffer.from(arr);
        } catch {
            return null;
        }
    }
    return null;
};

const drawImageBuffer = (doc, buffer, x, y, fitW, fitH) => {
    if (!buffer) return false;
    try {
        doc.image(buffer, x, y, {
            fit: [fitW, fitH],
            align: 'center',
            valign: 'center',
        });
        return true;
    } catch {
        return false;
    }
};

const drawFallbackLogo = (doc, x, y) => {
    doc.save();
    doc.roundedRect(x, y, 32, 32, 7).fill('#0D9488');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(13).text('Rx', x, y + 9, {
        width: 32,
        align: 'center',
        lineBreak: false,
    });
    doc.restore();
};

const drawBarcode = (doc, x, y, value, maxWidth = 130) => {
    const text = String(value || 'BILL000000');
    let cursor = x;
    doc.save();
    doc.fillColor('#0F172A');
    for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i);
        const bars = (code % 3) + 2;
        for (let j = 0; j < bars; j += 1) {
            const barWidth = j % 2 === 0 ? 1.8 : 1;
            const barHeight = 20 + ((code + j) % 5);
            if (cursor + barWidth > x + maxWidth) break;
            doc.rect(cursor, y + (24 - barHeight), barWidth, barHeight).fill();
            cursor += barWidth + 1.1;
        }
        cursor += 1.6;
        if (cursor >= x + maxWidth) break;
    }
    doc.restore();
};

const generateInvoicePDF = async (sale, pharmacy = {}) => {
    const [logoBuffer, signatureBuffer, stampBuffer] = await Promise.all([
        loadImageBuffer(pharmacy.logoUrl),
        pharmacy.autoPrintSignStamp ? loadImageBuffer(pharmacy.signatureUrl) : Promise.resolve(null),
        pharmacy.autoPrintSignStamp ? loadImageBuffer(pharmacy.stampUrl) : Promise.resolve(null),
    ]);

    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 36, size: 'A4' });
        const buffers = [];

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const left = 36;
        const right = doc.page.width - 36;
        const pageWidth = right - left;

        const pharmacyName = pharmacy.pharmacyName || pharmacy.name || 'Pharmacy';
        const pharmacyAddress = pharmacy.address || '';
        const pharmacyPhone = pharmacy.phone || '';
        const pharmacyEmail = pharmacy.email || '';
        const pharmacyGstin = pharmacy.gstin || '';
        const pharmacyDL = pharmacy.drugLicenseNumber || '';
        const pharmacyWebsite = pharmacy.website || '';
        const currency = pharmacy.currency || 'INR';
        const invoiceNote =
            pharmacy.invoiceFooterNote || 'Medicines once sold cannot be returned or exchanged.';
        const invoiceCode = sale.billNumber || 'BILL000000';
        const isInclusive = sale.gstMode === 'inclusive';
        const isCancelled = sale.status === 'cancelled';

        // Top Teal Accent Bar + Light Mint Header Band
        doc.save();
        doc.rect(0, 0, doc.page.width, 5).fill('#0D9488');
        doc.rect(0, 5, doc.page.width, 92).fill('#F0FDFA');
        doc.strokeColor('#CCFBF1').lineWidth(1).moveTo(0, 97).lineTo(doc.page.width, 97).stroke();

        let logoDrawn = false;
        if (logoBuffer) {
            doc.roundedRect(left, 22, 34, 34, 7).fill('#FFFFFF');
            doc.roundedRect(left, 22, 34, 34, 7).stroke('#CCFBF1');
            logoDrawn = drawImageBuffer(doc, logoBuffer, left + 2, 24, 30, 30);
        }
        if (!logoDrawn) {
            drawFallbackLogo(doc, left, 22);
        }

        const headerTextX = left + 44;
        const headerTextW = pageWidth - 175;
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(17).text(pharmacyName, headerTextX, 20, {
            width: headerTextW,
            lineBreak: false,
        });

        doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
        let lineY = 42;
        if (pharmacyAddress) {
            doc.text(pharmacyAddress, headerTextX, lineY, { width: headerTextW, lineBreak: false });
            lineY += 13;
        }
        const contactParts = [
            pharmacyPhone ? `Ph: ${pharmacyPhone}` : null,
            pharmacyEmail ? pharmacyEmail : null,
            pharmacyGstin ? `GSTIN: ${pharmacyGstin}` : null,
            pharmacyDL ? `DL No: ${pharmacyDL}` : null,
        ].filter(Boolean);
        if (contactParts.length > 0) {
            doc.text(contactParts.join('  •  '), headerTextX, lineY, { width: headerTextW, lineBreak: false });
            lineY += 12;
        }
        if (pharmacyWebsite) {
            doc.fillColor('#0F766E').text(pharmacyWebsite, headerTextX, lineY, {
                width: headerTextW,
                lineBreak: false,
            });
        }

        // Right Tax Invoice Pill
        const badgeW = 122;
        const badgeX = right - badgeW;
        doc.roundedRect(badgeX, 20, badgeW, 56, 8).fill('#FFFFFF');
        doc.strokeColor('#99F6E4').lineWidth(1).roundedRect(badgeX, 20, badgeW, 56, 8).stroke();
        doc.fillColor('#0F766E').font('Helvetica-Bold').fontSize(9.5).text(
            isCancelled ? 'CANCELLED BILL' : 'TAX INVOICE',
            badgeX,
            28,
            { width: badgeW, align: 'center', lineBreak: false }
        );
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text(invoiceCode, badgeX, 43, {
            width: badgeW,
            align: 'center',
            lineBreak: false,
        });
        doc.fillColor('#64748B').font('Helvetica').fontSize(7.5).text(
            isInclusive ? 'GST: MRP Inclusive' : 'GST: Exclusive',
            badgeX,
            59,
            { width: badgeW, align: 'center', lineBreak: false }
        );
        doc.restore();

        // 2-Column Customer & Invoice Meta Cards
        const infoTop = 110;
        const infoHeight = 84;
        const colGap = 12;
        const infoWidth = (pageWidth - colGap) / 2;

        // Left: Billed To
        doc.save();
        doc.roundedRect(left, infoTop, infoWidth, infoHeight, 8).fill('#F8FAFC');
        doc.strokeColor('#E2E8F0').lineWidth(0.8).roundedRect(left, infoTop, infoWidth, infoHeight, 8).stroke();
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#0F766E').text('BILLED TO', left + 12, infoTop + 10, {
            lineBreak: false,
        });

        const customerName = sale.customerName?.trim() || sale.customerId?.name || 'Walk-in Customer';
        doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0F172A').text(customerName, left + 12, infoTop + 23, {
            width: infoWidth - 24,
            lineBreak: false,
        });

        doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
        let custY = infoTop + 38;
        const custContact = [
            sale.customerPhone ? `Ph: ${sale.customerPhone}` : null,
            sale.customerEmail ? sale.customerEmail : null,
        ]
            .filter(Boolean)
            .join('  •  ');
        if (custContact) {
            doc.text(custContact, left + 12, custY, { width: infoWidth - 24, lineBreak: false });
            custY += 13;
        }

        const rawDoc = String(sale.doctorName || '').trim();
        const formattedDoc = rawDoc ? (/^dr\.?\s/i.test(rawDoc) ? rawDoc : `Dr. ${rawDoc}`) : '';
        if (formattedDoc || sale.prescriptionNumber) {
            const rxText = [
                formattedDoc || null,
                sale.prescriptionNumber ? `Rx: ${sale.prescriptionNumber}` : null,
            ]
                .filter(Boolean)
                .join('  •  ');
            doc.fillColor('#334155').text(rxText, left + 12, custY, {
                width: infoWidth - 24,
                lineBreak: false,
            });
            custY += 13;
        }
        if (sale.customerGstin || sale.customerDlNumber) {
            const partyRegText = [
                sale.customerGstin ? `GSTIN: ${sale.customerGstin}` : null,
                sale.customerDlNumber ? `DL: ${sale.customerDlNumber}` : null,
            ]
                .filter(Boolean)
                .join('  •  ');
            doc.fillColor('#0F766E').text(partyRegText, left + 12, custY, {
                width: infoWidth - 24,
                lineBreak: false,
            });
        }
        doc.restore();

        // Right: Invoice Details + Clean Barcode
        const rightCardX = left + infoWidth + colGap;
        doc.save();
        doc.roundedRect(rightCardX, infoTop, infoWidth, infoHeight, 8).fill('#FFFFFF');
        doc.strokeColor('#E2E8F0').lineWidth(0.8).roundedRect(rightCardX, infoTop, infoWidth, infoHeight, 8).stroke();
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#0F766E').text('INVOICE DETAILS', rightCardX + 12, infoTop + 10, {
            lineBreak: false,
        });

        doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
        doc.text(`Date: ${formatDate(sale.createdAt)}  ${formatTime(sale.createdAt)}`, rightCardX + 12, infoTop + 24, {
            width: infoWidth - 135,
            lineBreak: false,
        });
        if (sale.staffId?.name) {
            doc.text(`Counter: ${sale.staffId.name}`, rightCardX + 12, infoTop + 38, {
                width: infoWidth - 135,
                lineBreak: false,
            });
        }
        const paymentSummaryText =
            sale.paymentMethod === 'split' && Array.isArray(sale.paymentBreakdown) && sale.paymentBreakdown.length
                ? `SPLIT (${sale.paymentBreakdown.map((p) => `${String(p.method).toUpperCase()}: ${Number(p.amount).toFixed(2)}`).join(' + ')})`
                : sale.paymentMethod === 'credit'
                    ? `CREDIT / UDHAAR (Paid: ${Number(sale.amountPaid || 0).toFixed(2)} • Due: ${Number(sale.dueAmount || 0).toFixed(2)})`
                    : String(sale.paymentMethod || 'cash').toUpperCase();
        doc.text(
            `Mode: ${sale.saleMode === 'wholesale' ? 'B2B ' : ''}${sale.paymentMethod === 'split' ? 'SPLIT' : String(sale.paymentMethod || 'cash').toUpperCase()}`,
            rightCardX + 12,
            infoTop + 52,
            { width: infoWidth - 135, lineBreak: false }
        );

        const barcodeX = rightCardX + infoWidth - 118;
        drawBarcode(doc, barcodeX, infoTop + 22, invoiceCode, 104);
        doc.font('Helvetica').fontSize(7.5).fillColor('#64748B').text(invoiceCode, barcodeX, infoTop + 50, {
            width: 104,
            align: 'center',
            lineBreak: false,
        });
        doc.restore();

        // Itemized Table
        let tableTop = infoTop + infoHeight + 16;
        const col = {
            idx: left + 6,
            item: left + 24,
            batch: left + pageWidth * 0.44,
            qty: left + pageWidth * 0.58,
            rate: left + pageWidth * 0.67,
            gst: left + pageWidth * 0.79,
            total: left + pageWidth * 0.87,
        };
        const rowHeight = 22;

        const drawTableHeader = (topY) => {
            doc.save();
            doc.roundedRect(left, topY, pageWidth, 22, 5).fill('#0F172A');
            doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
            doc.text('#', col.idx, topY + 7, { width: 16, lineBreak: false });
            doc.text('Medicine / HSN', col.item, topY + 7, { width: pageWidth * 0.38, lineBreak: false });
            doc.text('Batch', col.batch, topY + 7, { width: pageWidth * 0.13, lineBreak: false });
            doc.text('Qty', col.qty, topY + 7, { width: 32, align: 'right', lineBreak: false });
            doc.text('Rate', col.rate, topY + 7, { width: 54, align: 'right', lineBreak: false });
            doc.text('GST', col.gst, topY + 7, { width: 34, align: 'right', lineBreak: false });
            doc.text('Amount', col.total, topY + 7, { width: right - col.total - 6, align: 'right', lineBreak: false });
            doc.restore();
        };

        drawTableHeader(tableTop);
        let currentY = tableTop + 26;

        (sale.items || []).forEach((item, index) => {
            if (currentY > doc.page.height - 210) {
                doc.addPage();
                tableTop = 36;
                drawTableHeader(tableTop);
                currentY = tableTop + 26;
            }

            if (index % 2 === 1) {
                doc.save();
                doc.rect(left, currentY - 3, pageWidth, rowHeight).fill('#F8FAFC');
                doc.restore();
            }

            const isService = item.itemType === 'service' || item.medicineId?.itemType === 'service';
            const qty = Number(item.quantity || 0);
            const freeQty = Number(item.freeQuantity || 0);
            const baseQtyLabel = isService
                ? String(qty)
                : item.saleUnit === 'loose'
                    ? `${qty} Tab`
                    : Number(item.unitsPerPack || 1) > 1
                        ? `${qty} ${item.packType || 'Strip'}`
                        : String(qty);
            const qtyLabel = freeQty > 0 ? `${baseQtyLabel}+${freeQty}F` : baseQtyLabel;
            const price = Number(item.price || 0);
            const itemTotal = Number(item.subtotal ?? qty * price);
            const batch = isService
                ? item.sampleType
                    ? `Test (${item.sampleType})`
                    : 'Lab Test'
                : item.medicineId?.batchNumber || item.batchNumber || '-';
            const hsn = item.hsnCode || item.medicineId?.hsnCode || '';
            const gstRate = item.gstRate !== undefined && item.gstRate !== null ? Number(item.gstRate) : 0;

            doc.font('Helvetica').fontSize(8.5).fillColor('#64748B');
            doc.text(String(index + 1), col.idx, currentY + 1, { width: 16, lineBreak: false });

            doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0F172A');
            doc.text(item.medicineName || 'N/A', col.item, currentY + 1, {
                width: pageWidth * 0.38,
                lineBreak: false,
            });
            if (isService && item.testResult) {
                doc.font('Helvetica').fontSize(7).fillColor('#0F766E').text(`Result: ${item.testResult}`, col.item, currentY + 11, {
                    width: pageWidth * 0.38,
                    lineBreak: false,
                });
            } else if (hsn) {
                doc.font('Helvetica').fontSize(7).fillColor('#64748B').text(`HSN: ${hsn}`, col.item, currentY + 11, {
                    width: pageWidth * 0.38,
                    lineBreak: false,
                });
            }

            doc.font('Helvetica').fontSize(8).fillColor('#475569');
            doc.text(batch, col.batch, currentY + 1, { width: pageWidth * 0.13, lineBreak: false });
            doc.text(qtyLabel, col.qty, currentY + 1, { width: 42, align: 'right', lineBreak: false });
            doc.text(formatCurrency(price, ''), col.rate, currentY + 1, {
                width: 54,
                align: 'right',
                lineBreak: false,
            });
            doc.text(`${gstRate}%`, col.gst, currentY + 1, { width: 34, align: 'right', lineBreak: false });

            doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0F172A');
            doc.text(formatCurrency(itemTotal, currency), col.total, currentY + 1, {
                width: right - col.total - 6,
                align: 'right',
                lineBreak: false,
            });

            currentY += rowHeight;
        });

        drawDivider(doc, currentY + 4);

        // Totals & Tax Summary
        const subtotal = (sale.items || []).reduce(
            (sum, item) => sum + Number(item.subtotal ?? Number(item.quantity || 0) * Number(item.price || 0)),
            0
        );
        const discountAmount = Number(sale.discount || 0);
        const gstAmount = Number(sale.gstAmount ?? sale.tax ?? 0);
        const cgstAmount = gstAmount / 2;
        const sgstAmount = gstAmount / 2;
        const finalTotal = Number(sale.totalAmount || 0);
        const taxableAmount = Math.max(0, isInclusive ? finalTotal - gstAmount : subtotal - discountAmount);

        const bottomBlockTop = currentY + 16;
        const summaryWidth = 232;
        const summaryLeft = right - summaryWidth;
        const leftNoteWidth = pageWidth - summaryWidth - 16;

        // Left: Terms + Signatures
        doc.save();
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0F172A').text('Payment & Terms', left, bottomBlockTop);
        doc.font('Helvetica').fontSize(8).fillColor('#475569');
        const paidLineText = `Paid via ${paymentSummaryText} • ${
            isInclusive ? 'Prices are MRP Inclusive of GST' : 'GST charged extra per slab'
        }`;
        const paidLineHeight = doc.heightOfString(paidLineText, { width: leftNoteWidth });
        doc.text(paidLineText, left, bottomBlockTop + 13, { width: leftNoteWidth });
        doc.fillColor('#64748B').text(`Note: ${invoiceNote}`, left, bottomBlockTop + 17 + paidLineHeight, {
            width: leftNoteWidth,
        });

        const sigTop = Math.max(bottomBlockTop + 62, doc.page.height - 118);
        const sigW = Math.min(130, (leftNoteWidth - 12) / 2);
        const stampLeft = left + sigW + 12;
        doc.roundedRect(left, sigTop, sigW, 48, 6).stroke('#E2E8F0');
        doc.roundedRect(stampLeft, sigTop, sigW, 48, 6).stroke('#E2E8F0');
        if (pharmacy.autoPrintSignStamp) {
            drawImageBuffer(doc, signatureBuffer, left + 8, sigTop + 4, sigW - 16, 24);
            drawImageBuffer(doc, stampBuffer, stampLeft + 8, sigTop + 4, sigW - 16, 24);
        }
        doc.font('Helvetica').fontSize(7.5).fillColor('#64748B');
        doc.text('Authorized Signature', left, sigTop + 32, { width: sigW, align: 'center', lineBreak: false });
        doc.text('Pharmacy Stamp', stampLeft, sigTop + 32, {
            width: sigW,
            align: 'center',
            lineBreak: false,
        });
        doc.restore();

        // Right: Tax Summary Box
        doc.save();
        doc.roundedRect(summaryLeft, bottomBlockTop, summaryWidth, 128, 8).fill('#F8FAFC');
        doc.strokeColor('#CBD5E1').lineWidth(0.8).roundedRect(summaryLeft, bottomBlockTop, summaryWidth, 128, 8).stroke();

        const drawSummaryRow = (label, val, yPos, color = '#334155', bold = false) => {
            doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10.5 : 8.5).fillColor(color);
            doc.text(label, summaryLeft + 12, yPos, { lineBreak: false });
            doc.text(val, summaryLeft + 12, yPos, {
                width: summaryWidth - 24,
                align: 'right',
                lineBreak: false,
            });
        };

        drawSummaryRow(isInclusive ? 'MRP Subtotal' : 'Subtotal', formatCurrency(subtotal, currency), bottomBlockTop + 12);
        drawSummaryRow('Discount', `-${formatCurrency(discountAmount, currency)}`, bottomBlockTop + 29, discountAmount > 0 ? '#D97706' : '#64748B');
        drawSummaryRow('Taxable Value', formatCurrency(taxableAmount, currency), bottomBlockTop + 46);
        drawSummaryRow('CGST', formatCurrency(cgstAmount, currency), bottomBlockTop + 63, '#0F766E');
        drawSummaryRow('SGST', formatCurrency(sgstAmount, currency), bottomBlockTop + 80, '#0F766E');

        doc.strokeColor('#CBD5E1').lineWidth(0.8).moveTo(summaryLeft + 12, bottomBlockTop + 98).lineTo(summaryLeft + summaryWidth - 12, bottomBlockTop + 98).stroke();
        drawSummaryRow('Grand Total', formatCurrency(finalTotal, currency), bottomBlockTop + 106, '#0F172A', true);
        doc.restore();

        // Single-Page Footer (must stay above doc.page.maxY())
        const footerY = doc.page.height - 52;
        drawDivider(doc, footerY - 8);
        doc.font('Helvetica').fontSize(8).fillColor('#64748B').text(
            `Thank you for choosing ${pharmacyName}. Wishing you good health!`,
            left,
            footerY,
            { width: pageWidth, align: 'center', lineBreak: false }
        );

        doc.end();
    });
};

const generateDebitNotePDF = async (supplierReturn, settings = {}) => {
    const logoBuffer = await loadImageBuffer(settings?.logoUrl);

    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 36, size: 'A4' });
        const chunks = [];

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const left = 36;
        const pageWidth = doc.page.width - left * 2;
        const currency = settings?.currency || 'INR';
        const pharmacyName = settings?.pharmacyName || 'Pharmacy Store';
        const supplier = supplierReturn.supplier || {};

        let y = 36;
        if (!drawImageBuffer(doc, logoBuffer, left, y, 40, 32)) {
            drawFallbackLogo(doc, left, y);
        }

        doc.font('Helvetica-Bold').fontSize(15).fillColor('#0F172A').text(pharmacyName, left + 42, y, { width: 260 });
        doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(settings?.address || '', left + 42, y + 19, { width: 260 });
        const metaLine = [settings?.phone ? `Ph: ${settings.phone}` : '', settings?.gstin ? `GSTIN: ${settings.gstin}` : '']
            .filter(Boolean)
            .join(' | ');
        if (metaLine) {
            doc.fontSize(8).fillColor('#64748B').text(metaLine, left + 42, y + 32, { width: 260 });
        }

        doc.font('Helvetica-Bold').fontSize(14).fillColor('#BE123C').text('DEBIT NOTE', left, y, {
            width: pageWidth,
            align: 'right',
        });
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A').text(supplierReturn.debitNoteNumber || 'DN-000', left, y + 18, {
            width: pageWidth,
            align: 'right',
        });
        doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(`Date: ${formatDate(supplierReturn.createdAt || new Date())}`, left, y + 32, {
            width: pageWidth,
            align: 'right',
        });

        y += 54;
        drawDivider(doc, y);
        y += 12;

        // Supplier & Reason box
        doc.save();
        doc.roundedRect(left, y, pageWidth, 56, 6).fill('#F8FAFC');
        doc.strokeColor('#E2E8F0').lineWidth(0.8).roundedRect(left, y, pageWidth, 56, 6).stroke();
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748B').text('SUPPLIER / DISTRIBUTOR', left + 10, y + 8);
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A').text(supplier.supplierName || 'Supplier', left + 10, y + 20);
        doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(
            [supplier.phone ? `Ph: ${supplier.phone}` : '', supplier.gstNumber ? `GSTIN: ${supplier.gstNumber}` : ''].filter(Boolean).join(' • '),
            left + 10,
            y + 34
        );

        doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748B').text('RETURN REASON & STATUS', left + pageWidth - 200, y + 8, { width: 190, align: 'right' });
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0F172A').text(
            String(supplierReturn.reason || 'expired').replace(/_/g, ' ').toUpperCase(),
            left + pageWidth - 200,
            y + 21,
            { width: 190, align: 'right' }
        );
        doc.font('Helvetica').fontSize(8.5).fillColor(supplierReturn.status === 'settled' ? '#059669' : '#D97706').text(
            `Status: ${String(supplierReturn.status || 'pending').toUpperCase()}`,
            left + pageWidth - 200,
            y + 35,
            { width: 190, align: 'right' }
        );
        doc.restore();

        y += 72;

        // Table Header
        doc.save();
        doc.rect(left, y, pageWidth, 22).fill('#0F172A');
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
        doc.text('#', left + 8, y + 7, { width: 20 });
        doc.text('Medicine', left + 28, y + 7, { width: 185 });
        doc.text('Batch', left + 215, y + 7, { width: 75 });
        doc.text('Expiry', left + 292, y + 7, { width: 65 });
        doc.text('Qty', left + 358, y + 7, { width: 40, align: 'right' });
        doc.text('Rate', left + 402, y + 7, { width: 55, align: 'right' });
        doc.text('Amount', left + 460, y + 7, { width: 55, align: 'right' });
        doc.restore();
        y += 24;

        (supplierReturn.items || []).forEach((item, idx) => {
            if (idx % 2 === 1) {
                doc.save();
                doc.rect(left, y, pageWidth, 20).fill('#F8FAFC');
                doc.restore();
            }
            doc.font('Helvetica').fontSize(8.5).fillColor('#0F172A');
            doc.text(String(idx + 1), left + 8, y + 6, { width: 20 });
            doc.text(item.medicineName || 'Medicine', left + 28, y + 6, { width: 185, ellipsis: true });
            doc.text(item.batchNumber || '-', left + 215, y + 6, { width: 75, ellipsis: true });
            doc.text(item.expiryDate ? formatDate(item.expiryDate) : '-', left + 292, y + 6, { width: 65 });
            doc.text(String(item.quantity || 0), left + 358, y + 6, { width: 40, align: 'right' });
            doc.text(Number(item.unitCost || 0).toFixed(2), left + 402, y + 6, { width: 55, align: 'right' });
            doc.font('Helvetica-Bold').text(Number(item.subtotal || 0).toFixed(2), left + 460, y + 6, { width: 55, align: 'right' });
            y += 20;
        });

        y += 12;
        drawDivider(doc, y);
        y += 12;

        if (supplierReturn.notes) {
            doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(`Notes: ${supplierReturn.notes}`, left, y, { width: 280 });
        }

        doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text(
            `Total Debit Note Value: ${formatCurrency(supplierReturn.totalAmount, currency)}`,
            left + 260,
            y,
            { width: pageWidth - 260, align: 'right' }
        );

        const footerY = doc.page.height - 52;
        drawDivider(doc, footerY - 8);
        doc.font('Helvetica').fontSize(8).fillColor('#64748B').text(
            `Generated by ${pharmacyName} • Authorised Signatory`,
            left,
            footerY,
            { width: pageWidth, align: 'center' }
        );

        doc.end();
    });
};

module.exports = {
    generateInvoicePDF,
    generateDebitNotePDF,
};
