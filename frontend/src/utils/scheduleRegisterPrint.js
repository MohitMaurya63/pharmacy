const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

export const printScheduleRegister = (entries = [], settings = {}, meta = {}) => {
    const pharmacyName = escapeHtml(settings?.pharmacyName || 'Pharmacy POS')
    const address = escapeHtml(settings?.address || settings?.pharmacyAddress || '')
    const phone = escapeHtml(settings?.phone || settings?.pharmacyPhone || '')
    const gstin = escapeHtml(settings?.gstin || '')
    const periodLabel =
        meta.startDate || meta.endDate
            ? `${meta.startDate || 'Start'} to ${meta.endDate || 'Present'}`
            : 'All Dates'
    const scheduleLabel =
        meta.scheduleFilter === 'all'
            ? 'All Scheduled Drugs (H / H1 / X)'
            : meta.scheduleFilter === 'H'
              ? 'Schedule H'
              : meta.scheduleFilter === 'X'
                ? 'Schedule X'
                : meta.scheduleFilter === 'H1'
                  ? 'Schedule H1'
                  : 'Schedule H1 & X (Statutory Register)'

    const rowsHtml = entries
        .map(
            (e, idx) => `
            <tr>
                <td class="num">${idx + 1}</td>
                <td>${escapeHtml(e.date ? new Date(e.date).toLocaleDateString() : '-')}</td>
                <td class="mono">${escapeHtml(e.billNumber)}</td>
                <td>${escapeHtml(e.patientName || 'Walk-in Patient')}${e.patientPhone ? `<div class="sub">${escapeHtml(e.patientPhone)}</div>` : ''}</td>
                <td>${escapeHtml(e.doctorName || '-')}</td>
                <td class="mono">${escapeHtml(e.prescriptionNumber || '-')}</td>
                <td>${escapeHtml(e.medicineName)}${e.genericSalt ? `<div class="sub">${escapeHtml(e.genericSalt)}</div>` : ''}</td>
                <td class="mono">${escapeHtml(e.batchNumber || '-')}</td>
                <td class="center bold">${escapeHtml(e.scheduleType)}</td>
                <td class="num bold">${Number(e.quantity || 0)}</td>
            </tr>
        `
        )
        .join('')

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Schedule H1 Drug Register - ${pharmacyName}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; font-size: 11px; line-height: 1.35; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
  .title { font-size: 15px; font-weight: 700; text-transform: uppercase; }
  .sub { font-size: 9px; color: #475569; }
  .meta { text-align: right; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; }
  .num { text-align: right; font-family: monospace; }
  .mono { font-family: monospace; }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .footer { margin-top: 18px; display: flex; justify-content: space-between; font-size: 10px; color: #475569; }
  .sig { border-top: 1px solid #475569; padding-top: 4px; width: 200px; text-align: center; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">${pharmacyName}</div>
      ${address ? `<div class="sub">${address}</div>` : ''}
      <div class="sub">${phone ? `Ph: ${phone}` : ''}${phone && gstin ? ' | ' : ''}${gstin ? `GSTIN: ${gstin}` : ''}</div>
    </div>
    <div class="meta">
      <div class="bold">${escapeHtml(scheduleLabel)}</div>
      <div>Period: ${escapeHtml(periodLabel)}</div>
      <div>Entries: ${entries.length} | Printed: ${escapeHtml(new Date().toLocaleString())}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="num">S.No</th>
        <th>Date</th>
        <th>Bill #</th>
        <th>Patient</th>
        <th>Doctor Name</th>
        <th>Rx #</th>
        <th>Medicine &amp; Salt</th>
        <th>Batch</th>
        <th class="center">Sch</th>
        <th class="num">Qty</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="10" class="center">No records found for this period.</td></tr>'}
    </tbody>
  </table>
  <div class="footer">
    <div>Generated from ${pharmacyName} Inventory &amp; Billing System</div>
    <div class="sig">Pharmacist / Drug Inspector Signature</div>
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
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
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
