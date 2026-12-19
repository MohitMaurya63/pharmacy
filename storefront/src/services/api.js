import axios from 'axios'

const getDefaultApiUrl = () => {
    if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL
    try {
        const saved = localStorage.getItem('pharmacy_api_url')
        if (saved) return saved
        if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
            return 'https://pharmacy-8s0r.onrender.com/api'
        }
    } catch {
        // ignore
    }
    return '/api'
}

const RAW_API_URL = getDefaultApiUrl()
const API_URL = RAW_API_URL.replace(/\/+$/, '')

const apiClient = axios.create({
    baseURL: API_URL,
})

const CUSTOMER_TOKEN_KEY = 'pharmacy_storefront_token'

apiClient.interceptors.request.use((config) => {
    try {
        const token = localStorage.getItem(CUSTOMER_TOKEN_KEY)
        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }
    } catch {
        // ignore
    }
    return config
})

const API_ORIGIN = API_URL.startsWith('http') ? API_URL.replace(/\/api\/?$/, '') : ''

export const resolveMediaUrl = (url) => {
    if (!url) return ''
    if (/^(https?:|data:|blob:)/i.test(url)) return url
    const normalized = url.startsWith('/') ? url : `/${url}`
    return API_ORIGIN ? `${API_ORIGIN}${normalized}` : normalized
}

export const storefrontAPI = {
    getCatalog: (params) => apiClient.get('/storefront/catalog', { params }),
    getProduct: (id) => apiClient.get(`/storefront/products/${id}`),
    checkPincode: (pincode) => apiClient.get('/storefront/check-pincode', { params: { pincode } }),
    placeOrder: (data) => apiClient.post('/storefront/orders', data),
    trackOrders: (q) => apiClient.get('/storefront/orders/track', { params: { q } }),
    uploadRx: (file) => {
        const form = new FormData()
        form.append('image', file)
        return apiClient.post('/storefront/upload-rx', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
    },
    register: (data) => apiClient.post('/storefront/auth/register', data),
    login: (data) => apiClient.post('/storefront/auth/login', data),
    forgotPassword: (data) => apiClient.post('/storefront/auth/forgot-password', data),
    resetPassword: (data) => apiClient.post('/storefront/auth/reset-password', data),
    getMe: () => apiClient.get('/storefront/auth/me'),
    updateMe: (data) => apiClient.put('/storefront/auth/me', data),
    cancelOrder: (id) => apiClient.put(`/storefront/auth/orders/${id}/cancel`),
    toggleRefill: (id) => apiClient.put(`/storefront/auth/orders/${id}/refill`),
    acceptQuote: (id) => apiClient.put(`/storefront/auth/orders/${id}/accept-quote`),
    downloadInvoice: (id) => apiClient.get(`/storefront/auth/orders/${id}/invoice`, { responseType: 'blob' }),
}
