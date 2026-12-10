import { formatCurrency } from './format'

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
        const amt = formatCurrency(item.subtotal ?? qty * Number(item.price || 0), currency)
        return `${idx + 1}. ${name} x ${qty} = ${amt}`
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
        `*Total Paid:* ${formatCurrency(sale.totalAmount, currency)} (${String(sale.paymentMethod || 'cash').toUpperCase()})`,
        Number(sale.refundedAmount || 0) > 0
            ? `Refunded: ${formatCurrency(sale.refundedAmount, currency)}`
            : null,
        ``,
        `Thank you for choosing ${storeName}. Wishing you good health!`,
    ].filter((line) => line !== null)

    return lines.join('\n')
}

export const shareBillOnWhatsApp = (sale, settings = {}, overridePhone = '') => {
    if (!sale) return
    const rawPhone = overridePhone || sale.customerPhone || sale.customerId?.phone || ''
    const waPhone = sanitizePhoneForWhatsApp(rawPhone, settings?.countryCode || '+91')
    const message = encodeURIComponent(buildWhatsAppBillText(sale, settings))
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
