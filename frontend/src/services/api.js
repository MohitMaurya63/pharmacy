import axios from 'axios'

const resolveApiBaseUrl = () => {
    const raw = (import.meta.env.VITE_API_URL || '').trim()
    if (!raw) return '/api'
    const normalized = raw.replace(/\/+$/, '')
    return normalized.endsWith('/api') ? normalized : `${normalized}/api`
}

const API_BASE_URL = resolveApiBaseUrl()

const apiClient = axios.create({
    baseURL: API_BASE_URL,
})

apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token')
            localStorage.removeItem('user')
            const p = window.location.pathname
            if (!['/login', '/register', '/forgot-password'].includes(p) && !p.startsWith('/reset-password')) {
                window.location.href = '/login'
            }
        }
        return Promise.reject(error)
    }
)

export const authAPI = {
    register: (data) => apiClient.post('/auth/register', data),
    login: (data) => apiClient.post('/auth/login', data),
    forgotPassword: (data) => apiClient.post('/auth/forgot-password', data),
    resetPassword: (data) => apiClient.post('/auth/reset-password', data),
    getProfile: () => apiClient.get('/auth/me'),
    updateProfile: (data) => apiClient.put('/auth/profile', data),
    getUsers: (params) => apiClient.get('/auth/users', { params }),
    createUser: (data) => apiClient.post('/auth/users', data),
    updateUser: (id, data) => apiClient.put(`/auth/users/${id}`, data),
}

export const medicineAPI = {
    getAll: (params) => apiClient.get('/medicines', { params }),
    getById: (id) => apiClient.get(`/medicines/${id}`),
    create: (data) => apiClient.post('/medicines', data),
    update: (id, data) => apiClient.put(`/medicines/${id}`, data),
    delete: (id) => apiClient.delete(`/medicines/${id}`),
    adjustStock: (id, data) => apiClient.post(`/medicines/${id}/adjust-stock`, data),
    getAdjustments: (id) => apiClient.get(`/medicines/${id}/adjustments`),
    getSubstitutes: (id) => apiClient.get(`/medicines/${id}/substitutes`),
    getExpiring: (params) => apiClient.get('/medicines/expiry/alert', { params }),
    getLowStock: () => apiClient.get('/medicines/stock/low'),
    getCategories: () => apiClient.get('/medicines/categories/all'),
    bulkUpdateCategory: (data) => apiClient.put('/medicines/categories/bulk', data),
    bulkImport: (data) => apiClient.post('/medicines/bulk-import', data),
    fetchImageFromUrl: (url) => apiClient.post('/medicines/fetch-image', { url }),
    bulkUpdateImages: (rows) => apiClient.post('/medicines/bulk-images', { rows }),
}

export const saleAPI = {
    getAll: (params) => apiClient.get('/sales', { params }),
    getById: (id) => apiClient.get(`/sales/${id}`),
    create: (data) => apiClient.post('/sales', data),
    getTodaysSales: () => apiClient.get('/sales/today/summary'),
    cancelSale: (id) => apiClient.put(`/sales/${id}/cancel`),
    returnItems: (id, data) => apiClient.put(`/sales/${id}/return`, data),
    updateTestResults: (id, results) => apiClient.patch(`/sales/${id}/test-results`, { results }),
    downloadPDF: (id) => apiClient.get(`/sales/${id}/download-pdf`, { responseType: 'blob' }),
    sendEmail: (id, email) => apiClient.post(`/sales/${id}/send-email`, { email }),
    syncCounter: () => apiClient.post('/sales/sync-counter'),
}

export const purchaseAPI = {
    getAll: (params) => apiClient.get('/purchases', { params }),
    getById: (id) => apiClient.get(`/purchases/${id}`),
    create: (data) => apiClient.post('/purchases', data),
    updateStatus: (id, data) => apiClient.put(`/purchases/${id}`, data),
    recordPayment: (id, data) => apiClient.post(`/purchases/${id}/payment`, data),
    delete: (id) => apiClient.delete(`/purchases/${id}`),
    getReorderSuggestions: () => apiClient.get('/purchases/reorder-suggestions'),
}

export const supplierAPI = {
    getAll: (params) => apiClient.get('/suppliers', { params }),
    getById: (id) => apiClient.get(`/suppliers/${id}`),
    create: (data) => apiClient.post('/suppliers', data),
    update: (id, data) => apiClient.put(`/suppliers/${id}`, data),
    delete: (id) => apiClient.delete(`/suppliers/${id}`),
    getReturns: () => apiClient.get('/suppliers/returns'),
    createReturn: (data) => apiClient.post('/suppliers/returns', data),
    settleReturn: (id) => apiClient.put(`/suppliers/returns/${id}/settle`),
    downloadReturnPDF: (id) => apiClient.get(`/suppliers/returns/${id}/pdf`, { responseType: 'blob' }),
    bulkImport: (data) => apiClient.post('/suppliers/bulk-import', data),
}

export const customerAPI = {
    search: (q) => apiClient.get('/customers/search', { params: { q } }),
    getRefillReminders: () => apiClient.get('/customers/refill-reminders'),
    getAll: (params) => apiClient.get('/customers', { params }),
    getById: (id) => apiClient.get(`/customers/${id}`),
    create: (data) => apiClient.post('/customers', data),
    update: (id, data) => apiClient.put(`/customers/${id}`, data),
    delete: (id) => apiClient.delete(`/customers/${id}`),
    collectPayment: (id, data) => apiClient.post(`/customers/${id}/payments`, data),
}

export const reportAPI = {
    getDashboard: (params) => apiClient.get('/reports/dashboard', { params }),
    getDailyRevenue: (params) => apiClient.get('/reports/daily-revenue', { params }),
    getMonthlyRevenue: (params) => apiClient.get('/reports/monthly-revenue', { params }),
    getMedicineSales: () => apiClient.get('/reports/medicine-sales'),
    getProfitAnalytics: (params) => apiClient.get('/reports/profit-analytics', { params }),
    getSupplierAnalytics: () => apiClient.get('/reports/supplier-analytics'),
    getGSTSummary: (params) => apiClient.get('/reports/gst-summary', { params }),
    getScheduleRegister: (params) => apiClient.get('/reports/schedule-register', { params }),
    getInventoryValuation: () => apiClient.get('/reports/inventory-valuation'),
    getStaffPerformance: (params) => apiClient.get('/reports/staff-performance', { params }),
    getReturnsAudit: (params) => apiClient.get('/reports/returns-audit', { params }),
    getLabTests: (params) => apiClient.get('/reports/lab-tests', { params }),
    getCustomers: (params) => apiClient.get('/reports/customers', { params }),
    getDoctors: (params) => apiClient.get('/reports/doctors', { params }),
    getBatches: (params) => apiClient.get('/reports/batches', { params }),
    getStockMovements: (params) => apiClient.get('/reports/stock-movements', { params }),
}

export const expenseAPI = {
    getAll: (params) => apiClient.get('/expenses', { params }),
    create: (data) => apiClient.post('/expenses', data),
    delete: (id) => apiClient.delete(`/expenses/${id}`),
}

export const storefrontAPI = {
    getCatalog: (params) => apiClient.get('/storefront/catalog', { params }),
    getProduct: (id) => apiClient.get(`/storefront/products/${id}`),
    placeOrder: (data) => apiClient.post('/storefront/orders', data),
    getOrders: (params) => apiClient.get('/storefront/orders', { params }),
    updateOrderStatus: (id, status) => apiClient.put(`/storefront/orders/${id}/status`, { status }),
    quoteOrder: (id, items) => apiClient.put(`/storefront/orders/${id}/quote`, { items }),
}

export const shiftAPI = {
    getCurrent: () => apiClient.get('/shifts/current'),
    open: (data) => apiClient.post('/shifts/open', data),
    close: (data) => apiClient.post('/shifts/close', data),
    getAll: () => apiClient.get('/shifts'),
}

export const settingsAPI = {
    getSettings: () => apiClient.get('/settings'),
    updateSettings: (data) => apiClient.put('/settings', data),
    getPharmacyDetails: () => apiClient.get('/settings/pharmacy/details'),
    downloadBackup: () => apiClient.get('/settings/backup', { responseType: 'blob' }),
}

export const uploadAPI = {
    upload: (folder, file) => {
        const formData = new FormData()
        formData.append('image', file)
        return apiClient.post(`/upload/${folder}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
    },
}

export const resolveMediaUrl = (url) => {
    if (!url) return ''
    if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url
    const apiBase = API_BASE_URL.replace(/\/api$/, '')
    if (apiBase && url.startsWith('/uploads')) {
        return `${apiBase}${url}`
    }
    return url
}

export default apiClient
