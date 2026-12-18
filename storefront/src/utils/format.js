export const formatCurrency = (amount, currency = 'INR') => {
    const num = Number(amount || 0)
    return `${currency} ${num.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`
}
