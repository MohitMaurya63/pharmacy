import { formatCurrency } from './format'

const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

const formatDoctorName = (raw) => {
    const clean = String(raw || '').trim()
    if (!clean) return ''
    const withoutPrefix = clean.replace(/^dr\.?\s+/i, '')
    const titled = withoutPrefix
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    return `Dr. ${titled}`
}

export const printThermalReceipt = (sale, settings = {}) => {
    if (!sale) return

    const pharmacyName = escapeHtml(settings?.pharmacyName || 'Pharmacy POS')
    const address = escapeHtml(settings?.address || settings?.pharmacyAddress || '')
    const phone = escapeHtml(settings?.phone || settings?.pharmacyPhone || '')
    const gstin = escapeHtml(settings?.gstin || '')
    const dlNumber = escapeHtml(settings?.drugLicenseNumber || '')
    const footerText = escapeHtml(
        settings?.invoiceFooterNote || settings?.invoiceFooter || 'Medicines once sold cannot be returned or exchanged.'
    )

    const items = Array.isArray(sale.items) ? sale.items : []
    const isInclusive = sale.gstMode === 'inclusive'
    const subtotal = items.reduce(
        (sum, item) => sum + Number(item.subtotal ?? Number(item.price || 0) * Number(item.quantity || 0)),
        0
    )
    const totalGst = Number(sale.gstAmount ?? sale.tax ?? 0)
    const cgst = totalGst / 2
    const sgst = totalGst / 2
    const discount = Number(sale.discount || 0)
    const grandTotal = Number(sale.totalAmount || 0)
    const taxableValue = Math.max(0, isInclusive ? grandTotal - totalGst : subtotal - discount)

    const customerName = escapeHtml(sale.customerName || sale.customerId?.name || 'Walk-in Customer')
    const staffName = escapeHtml(sale.staffId?.name || 'Counter')
    const doctorName = escapeHtml(formatDoctorName(sale.doctorName))
    const rxNumber = escapeHtml(sale.prescriptionNumber || '')
    const refundedAmount = Number(sale.refundedAmount || 0)
    const billDate = sale.createdAt ? new Date(sale.createdAt).toLocaleString() : new Date().toLocaleString()

    const itemRowsHtml = items
        .map((item) => {
            const qty = Number(item.quantity || 0)
            const freeQty = Number(item.freeQuantity || 0)
            const baseQtyText =
                item.saleUnit === 'loose'
                    ? `${qty} Tab`
                    : Number(item.unitsPerPack || 1) > 1
                        ? `${qty} ${escapeHtml(item.packType || 'Strip')}`
                        : String(qty)
            const qtyText = freeQty > 0 ? `${baseQtyText}+${freeQty}F` : baseQtyText
            const price = Number(item.price || 0)
            const amt = Number(item.subtotal ?? qty * price)
            const gstRate = Number(item.gstRate ?? 0)
            const batch = item.medicineId?.batchNumber || item.batchNumber || ''
            const hsn = item.hsnCode || item.medicineId?.hsnCode || ''
            const metaParts = [
                batch ? `B:${escapeHtml(batch)}` : null,
                hsn ? `HSN:${escapeHtml(hsn)}` : null,
                gstRate > 0 ? `GST ${gstRate}%` : null,
            ].filter(Boolean)
            return `
                <tr>
                    <td class="col-item">
                        <div class="item-name">${escapeHtml(item.medicineName || 'Medicine')}</div>
                        ${metaParts.length > 0 ? `<div class="item-meta">${metaParts.join(' • ')}</div>` : ''}
                    </td>
                    <td class="col-qty">${qtyText}</td>
                    <td class="col-rate">${price.toFixed(2)}</td>
                    <td class="col-amt">${amt.toFixed(2)}</td>
                </tr>
            `
        })
        .join('')

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Receipt ${escapeHtml(sale.billNumber || '')}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 76mm;
    margin: 0 auto;
    padding: 4mm 3mm;
    font-family: 'Courier New', Courier, monospace;
    font-size: 11px;
    line-height: 1.35;
    color: #000;
    background: #fff;
  }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .shop-name { font-size: 14px; font-weight: 700; text-transform: uppercase; }
  .muted { font-size: 10px; }
  .divider { border-top: 1px dashed #000; margin: 6px 0; }
  .meta-row { display: flex; justify-content: space-between; gap: 6px; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th { border-bottom: 1px dashed #000; padding: 3px 0; font-size: 10px; text-align: left; }
  th.col-qty, th.col-rate, th.col-amt,
  td.col-qty, td.col-rate, td.col-amt { text-align: right; }
  td { padding: 3px 0; vertical-align: top; font-size: 10.5px; }
  .col-item { width: 46%; padding-right: 4px; }
  .item-name { font-weight: 700; word-break: break-word; }
  .item-meta { font-size: 9px; }
  .sum-row { display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0; }
  .grand { font-size: 13px; font-weight: 700; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 4px 0; margin: 4px 0; }
  .footer { text-align: center; font-size: 10px; margin-top: 6px; }
</style>
</head>
<body>
  <div class="center">
    <div class="shop-name">${pharmacyName}</div>
    ${address ? `<div class="muted">${address}</div>` : ''}
    ${phone ? `<div class="muted">Ph: ${phone}</div>` : ''}
    ${gstin ? `<div class="muted bold">GSTIN: ${gstin}</div>` : ''}
    ${dlNumber ? `<div class="muted bold">DL No: ${dlNumber}</div>` : ''}
    <div class="muted bold" style="margin-top:2px;">TAX INVOICE</div>
  </div>

  <div class="divider"></div>

  <div class="meta-row"><span>Bill: <span class="bold">${escapeHtml(sale.billNumber)}</span></span><span>${sale.saleMode === 'wholesale' ? 'B2B • ' : ''}${escapeHtml((sale.paymentMethod || '').toUpperCase())}</span></div>
  ${sale.paymentMethod === 'split' && Array.isArray(sale.paymentBreakdown) && sale.paymentBreakdown.length ? `<div class="meta-row"><span>Split: ${escapeHtml(sale.paymentBreakdown.map((p) => `${String(p.method).toUpperCase()} ${Number(p.amount).toFixed(2)}`).join(' + '))}</span></div>` : ''}
  ${sale.paymentMethod === 'credit' ? `<div class="meta-row"><span>Paid: ${formatCurrency(sale.amountPaid || 0)}</span><span class="bold">Due: ${formatCurrency(sale.dueAmount || 0)}</span></div>` : ''}
  <div class="meta-row"><span>Date: ${escapeHtml(billDate)}</span></div>
  <div class="meta-row"><span>Customer: ${customerName}</span></div>
  ${sale.customerGstin ? `<div class="meta-row"><span>Party GSTIN: ${escapeHtml(sale.customerGstin)}</span></div>` : ''}
  ${sale.customerDlNumber ? `<div class="meta-row"><span>Party DL: ${escapeHtml(sale.customerDlNumber)}</span></div>` : ''}
  ${doctorName ? `<div class="meta-row"><span>Doctor: ${doctorName}</span>${rxNumber ? `<span>Rx: ${rxNumber}</span>` : ''}</div>` : ''}
  <div class="meta-row"><span>Staff: ${staffName}</span></div>

  <div class="divider"></div>

  <table>
    <thead>
      <tr>
        <th class="col-item">Item</th>
        <th class="col-qty">Qty</th>
        <th class="col-rate">Rate</th>
        <th class="col-amt">Amt</th>
      </tr>
    </thead>
    <tbody>
      ${itemRowsHtml}
    </tbody>
  </table>

  <div class="divider"></div>

  <div class="sum-row"><span>${isInclusive ? 'MRP Subtotal' : 'Subtotal'}</span><span>${escapeHtml(formatCurrency(subtotal))}</span></div>
  ${discount > 0 ? `<div class="sum-row"><span>Discount</span><span>-${escapeHtml(formatCurrency(discount))}</span></div>` : ''}
  ${(isInclusive || discount > 0) ? `<div class="sum-row"><span>Taxable Value</span><span>${escapeHtml(formatCurrency(taxableValue))}</span></div>` : ''}
  <div class="sum-row"><span>${isInclusive ? 'CGST (incl.)' : 'CGST'}</span><span>${escapeHtml(formatCurrency(cgst))}</span></div>
  <div class="sum-row"><span>${isInclusive ? 'SGST (incl.)' : 'SGST'}</span><span>${escapeHtml(formatCurrency(sgst))}</span></div>
  ${refundedAmount > 0 ? `<div class="sum-row"><span>Refunded</span><span>-${escapeHtml(formatCurrency(refundedAmount))}</span></div>` : ''}
  <div class="sum-row grand"><span>TOTAL</span><span>${escapeHtml(formatCurrency(grandTotal))}</span></div>

  <div class="footer">
    <div>${footerText}</div>
    <div class="muted" style="margin-top:3px;">Thank you! Wishing you good health.</div>
  </div>
</body>
</html>`

    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    document.body.appendChild(iframe)

    const doc = iframe.contentWindow?.document
    if (!doc) {
        document.body.removeChild(iframe)
        return
    }
    doc.open()
    doc.write(html)
    doc.close()

    const cleanup = () => {
        if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe)
        }
    }

    iframe.onload = () => {
        try {
            iframe.contentWindow.focus()
            iframe.contentWindow.print()
        } finally {
            window.setTimeout(cleanup, 1000)
        }
    }
}
