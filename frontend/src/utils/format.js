let currentCurrency = 'INR'

export const setDefaultCurrency = (currency) => {
    if (currency && typeof currency === 'string') {
        currentCurrency = currency.toUpperCase()
    }
}

export const getDefaultCurrency = () => currentCurrency

export const formatCurrency = (value, options = {}) => {
    const numberValue = Number(value || 0)
    const {
        minimumFractionDigits = 2,
        maximumFractionDigits = 2,
        prefix = currentCurrency,
    } = options
    const formatted = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits,
        maximumFractionDigits,
    }).format(numberValue)
    return prefix ? `${prefix} ${formatted}` : formatted
}
