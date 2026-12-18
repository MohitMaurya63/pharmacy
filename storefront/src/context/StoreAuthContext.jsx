import React, { createContext, useContext, useEffect, useState } from 'react'
import { storefrontAPI } from '../services/api'

const TOKEN_KEY = 'pharmacy_storefront_token'
const CUSTOMER_KEY = 'pharmacy_storefront_customer'
const CART_KEY = 'pharmacy_storefront_cart'
const WISHLIST_KEY = 'pharmacy_storefront_wishlist'
const PINCODE_KEY = 'pharmacy_storefront_pincode'

const StoreAuthContext = createContext(null)

export function StoreAuthProvider({ children }) {
    const [token, setToken] = useState(() => {
        try {
            return localStorage.getItem(TOKEN_KEY) || ''
        } catch {
            return ''
        }
    })
    const [customer, setCustomer] = useState(() => {
        try {
            const raw = localStorage.getItem(CUSTOMER_KEY)
            return raw ? JSON.parse(raw) : null
        } catch {
            return null
        }
    })
    const [cart, setCart] = useState(() => {
        try {
            const raw = localStorage.getItem(CART_KEY)
            return raw ? JSON.parse(raw) : []
        } catch {
            return []
        }
    })
    const [wishlist, setWishlist] = useState(() => {
        try {
            const raw = localStorage.getItem(WISHLIST_KEY)
            return raw ? JSON.parse(raw) : []
        } catch {
            return []
        }
    })
    const [pincode, setPincodeState] = useState(() => {
        try {
            return localStorage.getItem(PINCODE_KEY) || ''
        } catch {
            return ''
        }
    })
    const [toast, setToast] = useState(null)
    const [authModalOpen, setAuthModalOpen] = useState(false)
    const [authModalMode, setAuthModalMode] = useState('login')

    const openAuthModal = (mode = 'login') => {
        setAuthModalMode(mode)
        setAuthModalOpen(true)
    }

    const closeAuthModal = () => setAuthModalOpen(false)

    const showToast = (message, tone = 'success') => {
        setToast({ id: Date.now(), message, tone })
    }

    useEffect(() => {
        if (!toast) return
        const timer = setTimeout(() => setToast(null), 2400)
        return () => clearTimeout(timer)
    }, [toast])

    const setPincode = (pin) => {
        const clean = String(pin || '').replace(/\D/g, '').slice(0, 6)
        setPincodeState(clean)
        try {
            if (clean) localStorage.setItem(PINCODE_KEY, clean)
            else localStorage.removeItem(PINCODE_KEY)
        } catch {
            // ignore
        }
        if (clean.length === 6) {
            showToast(`Express delivery available for ${clean}`)
        }
    }

    useEffect(() => {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(cart))
        } catch {
            // ignore
        }
    }, [cart])

    useEffect(() => {
        try {
            localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist))
        } catch {
            // ignore
        }
    }, [wishlist])

    const saveSession = (nextToken, nextCustomer) => {
        setToken(nextToken)
        setCustomer(nextCustomer)
        try {
            if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken)
            else localStorage.removeItem(TOKEN_KEY)
            if (nextCustomer) localStorage.setItem(CUSTOMER_KEY, JSON.stringify(nextCustomer))
            else localStorage.removeItem(CUSTOMER_KEY)
        } catch {
            // ignore
        }
    }

    const login = async (payload) => {
        const { data } = await storefrontAPI.login(payload)
        saveSession(data.token, data.customer)
        return data.customer
    }

    const register = async (payload) => {
        const { data } = await storefrontAPI.register(payload)
        saveSession(data.token, data.customer)
        return data.customer
    }

    const logout = () => {
        saveSession('', null)
    }

    const updateProfile = async (payload) => {
        const { data } = await storefrontAPI.updateMe(payload)
        saveSession(token, data.customer)
        return data.customer
    }

    const addItem = (product, qty = 1) => {
        setCart((prev) => {
            const existing = prev.find((i) => i._id === product._id)
            const maxQ = Number(product.quantityMax ?? product.quantity ?? 99)
            if (existing) {
                return prev.map((i) =>
                    i._id === product._id
                        ? { ...i, quantity: Math.min(maxQ, i.quantity + qty) }
                        : i
                )
            }
            return [...prev, { ...product, quantityMax: maxQ, quantity: Math.min(maxQ, qty) }]
        })
        showToast(`${product.name} added to cart`)
    }

    const updateQty = (id, nextQty) => {
        if (nextQty <= 0) {
            setCart((prev) => prev.filter((i) => i._id !== id))
            return
        }
        setCart((prev) =>
            prev.map((i) =>
                i._id === id ? { ...i, quantity: Math.min(Number(i.quantityMax || 999), nextQty) } : i
            )
        )
    }

    const clearCart = () => setCart([])

    const toggleWishlist = (product) => {
        setWishlist((prev) => {
            const exists = prev.some((item) => item._id === product._id)
            if (exists) {
                showToast(`Removed ${product.name} from saved`, 'info')
                return prev.filter((item) => item._id !== product._id)
            }
            showToast(`Saved ${product.name}`)
            return [product, ...prev]
        })
    }

    const isWishlisted = (id) => wishlist.some((item) => item._id === id)

    return (
        <StoreAuthContext.Provider
            value={{
                token,
                customer,
                isAuthenticated: Boolean(token && customer),
                login,
                register,
                logout,
                updateProfile,
                cart,
                addItem,
                updateQty,
                clearCart,
                wishlist,
                toggleWishlist,
                isWishlisted,
                pincode,
                setPincode,
                showToast,
                authModalOpen,
                authModalMode,
                setAuthModalMode,
                openAuthModal,
                closeAuthModal,
            }}
        >
            {children}
            {toast && (
                <div className="fixed bottom-16 sm:bottom-5 right-3 sm:right-5 z-[60] animate-bounce-once">
                    <div
                        className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold shadow-lg border flex items-center gap-2 ${
                            toast.tone === 'info'
                                ? 'bg-slate-900 text-white border-slate-700'
                                : 'bg-teal-700 text-white border-teal-600'
                        }`}
                    >
                        <span className="h-2 w-2 rounded-full bg-emerald-300 shrink-0" />
                        <span>{toast.message}</span>
                    </div>
                </div>
            )}
        </StoreAuthContext.Provider>
    )
}

export function useStoreAuth() {
    const ctx = useContext(StoreAuthContext)
    if (!ctx) {
        throw new Error('useStoreAuth must be used inside StoreAuthProvider')
    }
    return ctx
}
