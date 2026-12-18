import { formatCurrency } from './format'
import { saleAPI } from '../services/api'

const sanitizePhoneForWhatsApp = (rawPhone, defaultCountryCode = '+91') => {
    const digits = String(rawPhone || '').replace(/\D/g, '')
    if (!digits) return ''
    if (digits.length === 10) {
        const cc = String(defaultCountryCode || '+91').replace(/\D/g, '') || '91'
        return `${cc}${digits}`
    }
    return digits
}

export const buildWhatsAppBillText = (sale, settings = {}) => {
    if (!sale) return ''
    const storeName = settings?.pharmacyName || 'Pharmacy'
    const currency = settings?.currency || 'INR'
    const billNo = sale.billNumber || 'BILL'
    const dateStr = sale.createdAt
        ? new Date(sale.createdAt).toLocaleDateString('en-IN')
        : new Date().toLocaleDateString('en-IN')
    const customer = sale.customerName || sale.customerId?.name || 'Valued Customer'

    const itemsLines = (sale.items || []).map((item, idx) => {
        const name = item.medicineName || 'Medicine'
        const qty = Number(item.quantity || 0)
        const freeQty = Number(item.freeQuantity || 0)
        const unitLabel =
            item.itemType === 'service'
                ? 'Test'
                : item.saleUnit === 'loose'
                    ? 'Tab'
                    : item.packType || 'Strip'
        const amt = formatCurrency(item.subtotal ?? qty * Number(item.price || 0), currency)
        const freePart = freeQty > 0 ? ` (+${freeQty} Free)` : ''
        return `${idx + 1}. ${name} x ${qty} ${unitLabel}${freePart} = ${amt}`
    })

    const lines = [
        `*${storeName}*`,
        settings?.phone ? `Ph: ${settings.phone}` : null,
        settings?.drugLicenseNumber ? `DL No: ${settings.drugLicenseNumber}` : null,
        `--------------------------------`,
        `*Invoice:* ${billNo} (${dateStr})`,
        `*Customer:* ${customer}`,
        sale.doctorName ? `*Doctor:* ${sale.doctorName}` : null,
        `--------------------------------`,
        ...itemsLines,
        `--------------------------------`,
        Number(sale.discount || 0) > 0
            ? `Discount: -${formatCurrency(sale.discount, currency)}`
            : null,
        Number(sale.gstAmount ?? sale.tax ?? 0) > 0
            ? `GST (${sale.gstMode === 'inclusive' ? 'Incl.' : 'Excl.'}): ${formatCurrency(sale.gstAmount ?? sale.tax, currency)}`
            : null,
        `*Total ${sale.paymentMethod === 'credit' ? 'Bill' : 'Paid'}:* ${formatCurrency(sale.totalAmount, currency)} (${String(sale.paymentMethod || 'cash').toUpperCase()})`,
        sale.paymentMethod === 'credit'
            ? `Paid: ${formatCurrency(sale.amountPaid || 0, currency)} • Balance Due: ${formatCurrency(sale.dueAmount || 0, currency)}`
            : null,
        Number(sale.refundedAmount || 0) > 0
            ? `Refunded: ${formatCurrency(sale.refundedAmount, currency)}`
            : null,
        ``,
        `Thank you for choosing ${storeName}. Wishing you good health!`,
    ].filter((line) => line !== null)

    return lines.join('\n')
}

export const shareBillOnWhatsApp = async (sale, settings = {}, overridePhone = '') => {
    if (!sale) return
    const billNo = sale.billNumber || 'BILL'
    const text = buildWhatsAppBillText(sale, settings)

    // 1. Try native file share (shares actual PDF directly to WhatsApp on mobile / supported browsers)
    if (sale._id) {
        try {
            const response = await saleAPI.downloadPDF(sale._id)
            const blob = new Blob([response.data], { type: 'application/pdf' })
            const pdfFile = new File([blob], `Invoice_${billNo}.pdf`, { type: 'application/pdf' })

            if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                await navigator.share({
                    title: `Invoice ${billNo}`,
                    text,
                    files: [pdfFile],
                })
                return
            }

            // Desktop fallback: auto-download PDF so staff can drop it into the opened WhatsApp chat
            const dlUrl = window.URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = dlUrl
            link.setAttribute('download', `Invoice_${billNo}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.URL.revokeObjectURL(dlUrl)
        } catch (err) {
            if (err?.name === 'AbortError') return
        }
    }

    // 2. Open WhatsApp chat with formatted bill summary
    const rawPhone = overridePhone || sale.customerPhone || sale.customerId?.phone || ''
    const waPhone = sanitizePhoneForWhatsApp(rawPhone, settings?.countryCode || '+91')
    const message = encodeURIComponent(text)
    const url = waPhone
        ? `https://wa.me/${waPhone}?text=${message}`
        : `https://wa.me/?text=${message}`
    window.open(url, '_blank', 'noopener,noreferrer')
}

export const shareRefillReminderOnWhatsApp = (reminder, settings = {}) => {
    if (!reminder) return
    const storeName = settings?.pharmacyName || 'Pharmacy'
    const medList = (reminder.lastMedicines || [])
        .slice(0, 5)
        .map((m) => `• ${m.medicineName} (x${m.quantity})`)
        .join('\n')
    const lastDate = reminder.lastPurchaseAt
        ? new Date(reminder.lastPurchaseAt).toLocaleDateString('en-IN')
        : 'recently'

    const lines = [
        `Hello *${reminder.name}*,`,
        `This is a gentle medicine refill reminder from *${storeName}*.`,
        `Your last purchase was on *${lastDate}* (${reminder.daysSinceLastVisit} days ago):`,
        medList || null,
        `Reply here or visit us to refill your prescription on time. Stay healthy!`,
        settings?.phone ? `Ph: ${settings.phone}` : null,
    ].filter(Boolean)

    const waPhone = sanitizePhoneForWhatsApp(reminder.phone, settings?.countryCode || '+91')
    const message = encodeURIComponent(lines.join('\n'))
    const url = waPhone
        ? `https://wa.me/${waPhone}?text=${message}`
        : `https://wa.me/?text=${message}`
    window.open(url, '_blank', 'noopener,noreferrer')
}

export const shareUdhaarReminderOnWhatsApp = (customer, settings = {}) => {
    if (!customer) return
    const storeName = settings?.pharmacyName || 'Pharmacy'
    const currency = settings?.currency || 'INR'
    const balance = formatCurrency(customer.creditBalance || 0, currency)

    const lines = [
        `Hello *${customer.name}*,`,
        `This is a polite payment reminder from *${storeName}*.`,
        `Your current pending Khata / Udhaar balance is *${balance}*.`,
        `Kindly settle the due amount at your convenience via Cash / UPI.`,
        settings?.phone ? `For any query, contact: ${settings.phone}` : null,
        `Thank you!`,
    ].filter(Boolean)

    const waPhone = sanitizePhoneForWhatsApp(customer.phone, settings?.countryCode || '+91')
    const message = encodeURIComponent(lines.join('\n'))
    const url = waPhone
        ? `https://wa.me/${waPhone}?text=${message}`
        : `https://wa.me/?text=${message}`
    window.open(url, '_blank', 'noopener,noreferrer')
}
