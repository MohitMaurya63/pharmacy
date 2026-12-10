const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

export const printReportDocument = ({
    title,
    subtitle = '',
    pharmacy = {},
    period = '',
    kpis = [],
    columns = [],
    rows = [],
    footerNote = '',
}) => {
    const pharmacyName = escapeHtml(pharmacy?.pharmacyName || 'Pharmacy POS')
    const address = escapeHtml(pharmacy?.address || '')
    const phone = escapeHtml(pharmacy?.phone || '')
    const gstin = escapeHtml(pharmacy?.gstin || '')
    const generatedAt = new Date().toLocaleString()

    const kpiHtml = kpis.length
        ? `<div class="kpi-grid">${kpis
              .map(
                  (k) => `<div class="kpi-card">
                      <div class="kpi-label">${escapeHtml(k.label)}</div>
                      <div class="kpi-val">${escapeHtml(k.value)}</div>
                  </div>`
              )
              .join('')}</div>`
        : ''

    const thHtml = columns
        .map(
            (col) =>
                `<th class="${col.align === 'right' ? 'right' : col.align === 'center' ? 'center' : 'left'}">${escapeHtml(col.label)}</th>`
        )
        .join('')

    const bodyHtml = rows.length
        ? rows
              .map(
                  (row) =>
                      `<tr>${row
                          .map((cell, idx) => {
                              const align = columns[idx]?.align || 'left'
                              return `<td class="${align}">${escapeHtml(cell)}</td>`
                          })
                          .join('')}</tr>`
              )
              .join('')
        : `<tr><td colspan="${Math.max(1, columns.length)}" class="center empty">No records available for the selected filters.</td></tr>`

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} - ${pharmacyName}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 11px; line-height: 1.4; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 12px; }
  .brand-row { display: flex; align-items: center; gap: 10px; }
  .rx-badge { width: 30px; height: 30px; border-radius: 7px; background: #0f766e; color: #fff; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; }
  .shop-name { font-size: 16px; font-weight: 700; color: #0f172a; }
  .meta { font-size: 10px; color: #475569; margin-top: 2px; }
  .report-title { text-align: right; }
  .report-title h1 { font-size: 15px; font-weight: 700; color: #0f766e; }
  .report-title p { font-size: 10px; color: #475569; margin-top: 2px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(${Math.min(4, Math.max(1, kpis.length))}, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
  .kpi-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 9px; background: #f8fafc; }
  .kpi-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 700; }
  .kpi-val { font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px; font-family: monospace; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th { background: #f1f5f9; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; padding: 6px 7px; font-size: 9.5px; text-transform: uppercase; color: #334155; font-weight: 700; }
  td { border-bottom: 1px solid #e2e8f0; padding: 5px 7px; font-size: 10.5px; vertical-align: top; }
  tr:nth-child(even) td { background: #fafcff; }
  .left { text-align: left; }
  .right { text-align: right; font-family: monospace; }
  .center { text-align: center; }
  .empty { padding: 18px; color: #64748b; }
  .footer { margin-top: 18px; padding-top: 10px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand-row">
        <div class="rx-badge">Rx</div>
        <div>
          <div class="shop-name">${pharmacyName}</div>
          ${address ? `<div class="meta">${address}</div>` : ''}
          <div class="meta">${[phone ? `Ph: ${phone}` : '', gstin ? `GSTIN: ${gstin}` : ''].filter(Boolean).join(' • ')}</div>
        </div>
      </div>
    </div>
    <div class="report-title">
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
      ${period ? `<p>Period: ${escapeHtml(period)}</p>` : ''}
      <p>Generated: ${escapeHtml(generatedAt)}</p>
    </div>
  </div>

  ${kpiHtml}

  <table>
    <thead><tr>${thHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>

  <div class="footer">
    <span>${escapeHtml(footerNote || `${pharmacyName} — System Generated Report`)}</span>
    <span>Authorized Signatory: _______________________</span>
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

    iframe.onload = () => {
        setTimeout(() => {
            iframe.contentWindow?.focus()
            iframe.contentWindow?.print()
            setTimeout(() => {
                if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
            }, 800)
        }, 120)
    }
}
