import { formatCurrency } from './format'

const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

const buildBarcodeSvg = (codeValue) => {
    const text = String(codeValue || '000000')
    let x = 2
    const rects = []
    for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i)
        const bars = (code % 3) + 2
        for (let j = 0; j < bars; j += 1) {
            const width = j % 2 === 0 ? 2 : 1
            const height = 28 + ((code + j) % 6)
            rects.push(`<rect x="${x}" y="${34 - height}" width="${width}" height="${height}" fill="#111827" />`)
            x += width + 1.2
        }
        x += 2
    }
    const totalWidth = Math.max(80, Math.ceil(x + 2))
    return `<svg viewBox="0 0 ${totalWidth} 36" width="100%" height="34" preserveAspectRatio="xMidYMid meet">${rects.join('')}</svg>`
}

export const printBarcodeSheet = (medicine, count = 12, settings = {}) => {
    if (!medicine) return

    const totalLabels = Math.min(60, Math.max(1, Number(count) || 12))
    const pharmacyName = escapeHtml(settings?.pharmacyName || 'Pharmacy POS')
    const barcodeText = medicine.barcode || medicine.batchNumber || medicine._id || 'MED000'
    const svgMarkup = buildBarcodeSvg(barcodeText)
    const expText = medicine.expiryDate ? new Date(medicine.expiryDate).toLocaleDateString() : '-'
    const priceText = escapeHtml(formatCurrency(medicine.mrp || medicine.price || 0))

    const labelsHtml = Array.from({ length: totalLabels })
        .map(
            () => `
            <div class="label">
                <div class="shop">${pharmacyName}</div>
                <div class="name">${escapeHtml(medicine.name)}</div>
                <div class="meta">B: ${escapeHtml(medicine.batchNumber || '-')} | Exp: ${escapeHtml(expText)}</div>
                <div class="bars">${svgMarkup}</div>
                <div class="bottom">
                    <span class="code">${escapeHtml(barcodeText)}</span>
                    <span class="price">${priceText}</span>
                </div>
            </div>
        `
        )
        .join('')

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Barcodes - ${escapeHtml(medicine.name)}</title>
<style>
  @page { size: A4; margin: 8mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: system-ui, -apple-system, sans-serif;
    color: #0f172a;
    background: #fff;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6mm;
  }
  .label {
    border: 1px dashed #94a3b8;
    border-radius: 4px;
    padding: 3mm;
    page-break-inside: avoid;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .shop { font-size: 8px; font-weight: 700; text-transform: uppercase; color: #475569; }
  .name { font-size: 10px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .meta { font-size: 8px; color: #475569; }
  .bars { margin: 2px 0; }
  .bottom { display: flex; justify-content: space-between; align-items: center; font-family: monospace; font-size: 9px; font-weight: 700; }
</style>
</head>
<body>
  <div class="grid">${labelsHtml}</div>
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
