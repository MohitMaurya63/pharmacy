import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import {
    CartIcon,
    HeartIcon,
    HomeIcon,
    MapPinIcon,
    PackageIcon,
    SearchIcon,
    UploadIcon,
    UserIcon,
} from './Icons'

const RECENT_SEARCH_KEY = 'pharmacy_storefront_recent_searches'

export default function StoreHeader({
    store,
    search,
    onSearchChange,
    categories = [],
    activeCategory = '',
    onCategoryChange,
    onOpenCart,
    onOpenRx,
    onOpenTrack,
    onOpenWishlist,
}) {
    const navigate = useNavigate()
    const { isAuthenticated, customer, cart, wishlist, addItem, pincode, setPincode, openAuthModal, showToast } = useStoreAuth()
    const [localQuery, setLocalQuery] = useState(search || '')
    const [suggestions, setSuggestions] = useState([])
    const [showSuggest, setShowSuggest] = useState(false)
    const [pinEditing, setPinEditing] = useState(false)
    const [pinInput, setPinInput] = useState(pincode || '')
    const [pinInfo, setPinInfo] = useState(null)
    const [installPrompt, setInstallPrompt] = useState(null)
    const [recentSearches, setRecentSearches] = useState(() => {
        try {
            const raw = localStorage.getItem(RECENT_SEARCH_KEY)
            const parsed = raw ? JSON.parse(raw) : []
            return Array.isArray(parsed) ? parsed.slice(0, 6) : []
        } catch {
            return []
        }
    })
    const [popularSearches, setPopularSearches] = useState([])
    const searchWrapRef = useRef(null)

    useEffect(() => {
        let active = true
        storefrontAPI
            .getCatalog({ limit: 6, sort: 'discount' })
            .then(({ data }) => {
                if (!active) return
                const names = (data?.products || [])
                    .map((p) => p.name)
                    .filter(Boolean)
                    .slice(0, 6)
                setPopularSearches(names)
            })
            .catch(() => {
                if (active) setPopularSearches([])
            })
        return () => {
            active = false
        }
    }, [])

    const saveRecentSearch = (term) => {
        const clean = String(term || '').trim()
        if (clean.length < 2) return
        setRecentSearches((prev) => {
            const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6)
            try {
                localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next))
            } catch {
                // ignore
            }
            return next
        })
    }

    const clearRecentSearches = () => {
        setRecentSearches([])
        try {
            localStorage.removeItem(RECENT_SEARCH_KEY)
        } catch {
            // ignore
        }
    }

    useEffect(() => {
        const handler = (e) => {
            e.preventDefault()
            setInstallPrompt(e)
        }
        window.addEventListener('beforeinstallprompt', handler)
        return () => window.removeEventListener('beforeinstallprompt', handler)
    }, [])

    const isControlled = typeof onSearchChange === 'function'
    const queryValue = isControlled ? search : localQuery

    const cartCount = cart.reduce((s, i) => s + i.quantity, 0)
    const firstName = customer?.name ? customer.name.split(' ')[0] : 'Account'
    const currency = store?.currency || 'INR'

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
                setShowSuggest(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    useEffect(() => {
        const q = String(queryValue || '').trim()
        if (q.length < 2) {
            setSuggestions([])
            return
        }
        const timer = setTimeout(async () => {
            try {
                const { data } = await storefrontAPI.getCatalog({ search: q, limit: 6 })
                setSuggestions(data?.products || [])
            } catch {
                setSuggestions([])
            }
        }, 200)
        return () => clearTimeout(timer)
    }, [queryValue])

    const handleInput = (val) => {
        setShowSuggest(true)
        if (isControlled) {
            onSearchChange(val)
        } else {
            setLocalQuery(val)
        }
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        const q = String(queryValue || '').trim()
        if (q.length >= 2) saveRecentSearch(q)
        setShowSuggest(false)
        if (!isControlled) {
            navigate(q ? `/?search=${encodeURIComponent(q)}` : '/')
        }
    }

    const handleSavePincode = async (e) => {
        e.preventDefault()
        setPincode(pinInput)
        setPinEditing(false)
        if (pinInput.length === 6) {
            try {
                const { data } = await storefrontAPI.checkPincode(pinInput)
                setPinInfo(data)
            } catch {
                setPinInfo(null)
            }
        }
    }

    return (
        <>
            {/* Top Trust & Pincode Strip */}
            <div className="bg-teal-700 text-teal-50 text-[10px] py-1 px-3 sm:px-6">
                <div className="w-full flex items-center justify-between gap-2">
                    <span className="hidden sm:inline truncate font-medium">
                        100% Genuine Medicines • Free Delivery above {formatCurrency(store?.freeDeliveryThreshold || 499, currency)}
                    </span>
                    <span className="sm:hidden truncate font-medium">
                        Free Delivery {formatCurrency(store?.freeDeliveryThreshold || 499, currency)}+
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                        {pinEditing ? (
                            <form onSubmit={handleSavePincode} className="flex items-center gap-1">
                                <input
                                    type="text"
                                    maxLength={6}
                                    placeholder="6-digit PIN"
                                    value={pinInput}
                                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    className="w-20 px-1.5 py-0.5 rounded bg-white text-slate-900 text-[10px] font-mono outline-none"
                                    autoFocus
                                />
                                <button type="submit" className="px-1.5 py-0.5 rounded bg-teal-900 text-white text-[10px] font-bold">
                                    OK
                                </button>
                            </form>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setPinInput(pincode || '')
                                    setPinEditing(true)
                                }}
                                className="inline-flex items-center gap-1 hover:underline font-medium"
                            >
                                <MapPinIcon className="h-3 w-3" />
                                <span>
                                    {pincode
                                        ? pinInfo?.areaName
                                            ? `${pinInfo.areaName} (${pincode}) • ${pinInfo.etaText}`
                                            : `Deliver to: ${pincode}`
                                        : 'Check Pincode'}
                                </span>
                            </button>
                        )}
                        {installPrompt && (
                            <button
                                type="button"
                                onClick={async () => {
                                    installPrompt.prompt()
                                    await installPrompt.userChoice
                                    setInstallPrompt(null)
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 text-white font-semibold transition"
                            >
                                <span>Install App</span>
                            </button>
                        )}
                        {store?.phone && (
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard?.writeText(store.phone)
                                    showToast(`Helpline ${store.phone} copied!`)
                                }}
                                className="font-mono hidden md:inline hover:underline"
                                title="Click to copy helpline number"
                            >
                                Helpline: {store.phone}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Persistent Sticky Header */}
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
                <div className="w-full px-3 sm:px-6 py-2 flex items-center justify-between gap-2.5">
                    <Link to="/" className="flex items-center gap-2 min-w-0 shrink-0">
                        {store?.logoUrl ? (
                            <img
                                src={resolveMediaUrl(store.logoUrl)}
                                alt={store.pharmacyName}
                                className="h-8 w-8 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                        ) : (
                            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-sm shrink-0">
                                Rx
                            </div>
                        )}
                        <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
                                {store?.pharmacyName || 'MedCare Pharmacy'}
                            </p>
                            <p className="text-[10px] text-emerald-700 font-semibold truncate">
                                {pincode ? `Express Delivery • ${pincode}` : 'Verified E-Pharmacy'}
                            </p>
                        </div>
                    </Link>

                    {/* Desktop Search with Live Autocomplete */}
                    <div ref={searchWrapRef} className="hidden md:block flex-1 max-w-2xl relative">
                        <form onSubmit={handleSubmit} className="relative">
                            <SearchIcon className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="search"
                                placeholder="Search medicines, salts (e.g. Paracetamol), brands..."
                                value={queryValue}
                                onFocus={() => setShowSuggest(true)}
                                onChange={(e) => handleInput(e.target.value)}
                                className="input-field bg-slate-50/90 py-1.5 pl-8"
                            />
                        </form>

                        {showSuggest && (!queryValue || queryValue.trim().length < 2) && (
                            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-50 space-y-2.5">
                                {recentSearches.length > 0 && (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                Recent Searches
                                            </span>
                                            <button
                                                type="button"
                                                onClick={clearRecentSearches}
                                                className="text-[10px] font-semibold text-rose-600 hover:underline"
                                            >
                                                Clear
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {recentSearches.map((term) => (
                                                <button
                                                    key={term}
                                                    type="button"
                                                    onClick={() => {
                                                        handleInput(term)
                                                        saveRecentSearch(term)
                                                        setShowSuggest(false)
                                                        if (!isControlled) navigate(`/?search=${encodeURIComponent(term)}`)
                                                    }}
                                                    className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-[11px] font-medium text-slate-700 transition"
                                                >
                                                    {term}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {popularSearches.length > 0 && (
                                    <div className="space-y-1.5">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                            Popular Searches
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {popularSearches.map((term) => (
                                                <button
                                                    key={term}
                                                    type="button"
                                                    onClick={() => {
                                                        handleInput(term)
                                                        saveRecentSearch(term)
                                                        setShowSuggest(false)
                                                        if (!isControlled) navigate(`/?search=${encodeURIComponent(term)}`)
                                                    }}
                                                    className="px-2.5 py-1 rounded-full border border-slate-200 hover:border-teal-300 hover:bg-teal-50/60 text-[11px] font-medium text-slate-700 transition"
                                                >
                                                    {term}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {showSuggest && queryValue?.trim().length >= 2 && suggestions.length > 0 && (
                            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50 divide-y divide-slate-100">
                                {suggestions.map((item) => (
                                    <div key={item._id} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50">
                                        <Link
                                            to={`/product/${item._id}`}
                                            onClick={() => {
                                                saveRecentSearch(item.name)
                                                setShowSuggest(false)
                                            }}
                                            className="flex items-center gap-2.5 min-w-0 flex-1"
                                        >
                                            <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                                                {item.imageUrl ? (
                                                    <img
                                                        src={resolveMediaUrl(item.imageUrl)}
                                                        alt={item.name}
                                                        className="h-full w-full object-contain p-0.5"
                                                    />
                                                ) : (
                                                    <span className="text-[10px] font-bold text-teal-700">Rx</span>
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                                                <p className="text-[10px] text-slate-400 truncate">
                                                    {item.genericSalt || item.manufacturer || item.category}
                                                </p>
                                            </div>
                                        </Link>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-mono text-xs font-bold text-teal-700">
                                                {formatCurrency(item.price, currency)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    addItem({ ...item, quantityMax: item.quantity }, 1)
                                                    setShowSuggest(false)
                                                }}
                                                className="btn-primary py-1 px-2 text-[10px]"
                                            >
                                                + Add
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {typeof onOpenRx === 'function' && (
                            <button
                                type="button"
                                onClick={onOpenRx}
                                className="hidden lg:inline-flex btn-secondary py-1.5 px-2.5 text-[11px] border-teal-200 text-teal-800 bg-teal-50/50 hover:bg-teal-50"
                            >
                                <UploadIcon className="h-3.5 w-3.5" />
                                <span>Upload Rx</span>
                            </button>
                        )}
                        {typeof onOpenTrack === 'function' && (
                            <button
                                type="button"
                                onClick={onOpenTrack}
                                className="hidden sm:inline-flex btn-secondary py-1.5 px-2.5 text-[11px]"
                            >
                                <PackageIcon className="h-3.5 w-3.5" />
                                <span>Track Order</span>
                            </button>
                        )}
                        {typeof onOpenWishlist === 'function' && (
                            <button
                                type="button"
                                onClick={onOpenWishlist}
                                className="btn-secondary py-1.5 px-2.5 text-[11px] relative"
                                title="Saved Medicines"
                            >
                                <HeartIcon className="h-3.5 w-3.5 text-rose-500" filled={wishlist.length > 0} />
                                <span className="hidden xl:inline">Saved</span>
                                {wishlist.length > 0 && (
                                    <span className="rounded-full bg-rose-100 text-rose-700 px-1.5 text-[10px] font-mono font-bold">
                                        {wishlist.length}
                                    </span>
                                )}
                            </button>
                        )}
                        {isAuthenticated ? (
                            <Link
                                to="/account"
                                className="hidden sm:inline-flex btn-secondary py-1.5 px-2.5 text-[11px]"
                            >
                                <UserIcon className="h-3.5 w-3.5 text-teal-700" />
                                <span>{firstName}</span>
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={() => openAuthModal('login')}
                                className="hidden sm:inline-flex btn-secondary py-1.5 px-2.5 text-[11px]"
                            >
                                <UserIcon className="h-3.5 w-3.5 text-teal-700" />
                                <span>Login</span>
                            </button>
                        )}
                        {typeof onOpenCart === 'function' && (
                            <button
                                type="button"
                                onClick={onOpenCart}
                                className="hidden sm:inline-flex btn-primary py-1.5 px-3 text-xs relative"
                            >
                                <CartIcon className="h-3.5 w-3.5" />
                                <span>Cart</span>
                                {cartCount > 0 && (
                                    <span className="ml-0.5 rounded-full bg-white text-teal-700 px-1.5 text-[10px] font-mono font-bold">
                                        {cartCount}
                                    </span>
                                )}
                            </button>
                        )}
                    </div>
                </div>

                {/* Mobile Search + Optional Category Strip */}
                {(typeof onSearchChange === 'function' || categories.length > 0) && (
                    <div className="w-full px-3 sm:px-6 pb-1.5 space-y-1.5 md:space-y-1">
                        <form onSubmit={handleSubmit} className="md:hidden relative">
                            <SearchIcon className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="search"
                                placeholder="Search medicines, salt composition, brands..."
                                value={queryValue}
                                onFocus={() => setShowSuggest(true)}
                                onChange={(e) => handleInput(e.target.value)}
                                className="input-field bg-slate-50/90 py-1.5 pl-8"
                            />
                        </form>
                        {showSuggest && (!queryValue || queryValue.trim().length < 2) && (recentSearches.length > 0 || popularSearches.length > 0) && (
                            <div className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                                <span className="text-[10px] font-bold text-slate-400 shrink-0">
                                    {recentSearches.length > 0 ? 'Recent:' : 'Trending:'}
                                </span>
                                {(recentSearches.length > 0 ? recentSearches : popularSearches).map((term) => (
                                    <button
                                        key={term}
                                        type="button"
                                        onClick={() => {
                                            handleInput(term)
                                            saveRecentSearch(term)
                                            setShowSuggest(false)
                                            if (!isControlled) navigate(`/?search=${encodeURIComponent(term)}`)
                                        }}
                                        className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10.5px] font-medium whitespace-nowrap shrink-0"
                                    >
                                        {term}
                                    </button>
                                ))}
                            </div>
                        )}
                        {categories.length > 0 && typeof onCategoryChange === 'function' && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                <button
                                    type="button"
                                    onClick={() => onCategoryChange('')}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition ${
                                        !activeCategory
                                            ? 'bg-teal-600 text-white border-teal-600'
                                            : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                                    }`}
                                >
                                    All Medicines
                                </button>
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => onCategoryChange(cat === activeCategory ? '' : cat)}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition ${
                                            activeCategory === cat
                                                ? 'bg-teal-600 text-white border-teal-600'
                                                : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </header>
        </>
    )
}

export function MobileBottomNav({ onHome, onOpenRx, onOpenTrack, onOpenCart }) {
    const { pathname } = useLocation()
    const { isAuthenticated, cart, openAuthModal } = useStoreAuth()
    const cartCount = cart.reduce((s, i) => s + i.quantity, 0)
    const isHome = pathname === '/' || pathname === '/shop'
    const isAccount = pathname === '/account' || pathname === '/login' || pathname === '/register'

    return (
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-lg select-none">
            <Link
                to="/"
                onClick={onHome}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold px-2.5 py-1 rounded-xl active:scale-90 transition ${
                    isHome ? 'text-teal-700 bg-teal-50' : 'text-slate-500'
                }`}
            >
                <HomeIcon className="h-4 w-4" />
                <span>Home</span>
            </Link>
            {typeof onOpenRx === 'function' && (
                <button
                    type="button"
                    onClick={onOpenRx}
                    className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-500 px-2.5 py-1 rounded-xl active:scale-90 transition"
                >
                    <UploadIcon className="h-4 w-4" />
                    <span>Upload Rx</span>
                </button>
            )}
            {typeof onOpenTrack === 'function' && (
                <button
                    type="button"
                    onClick={onOpenTrack}
                    className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-500 px-2.5 py-1 rounded-xl active:scale-90 transition"
                >
                    <PackageIcon className="h-4 w-4" />
                    <span>Track</span>
                </button>
            )}
            {isAuthenticated ? (
                <Link
                    to="/account"
                    className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold px-2.5 py-1 rounded-xl active:scale-90 transition ${
                        isAccount ? 'text-teal-700 bg-teal-50' : 'text-slate-500'
                    }`}
                >
                    <UserIcon className="h-4 w-4" />
                    <span>Account</span>
                </Link>
            ) : (
                <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="flex flex-col items-center gap-0.5 text-[10px] font-semibold px-2.5 py-1 rounded-xl active:scale-90 transition text-slate-500"
                >
                    <UserIcon className="h-4 w-4" />
                    <span>Login</span>
                </button>
            )}
            {typeof onOpenCart === 'function' && (
                <button
                    type="button"
                    onClick={onOpenCart}
                    className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-slate-600 px-2.5 py-1 rounded-xl active:scale-90 transition relative"
                >
                    <CartIcon className="h-4 w-4" />
                    <span>Cart {cartCount > 0 ? `(${cartCount})` : ''}</span>
                    {cartCount > 0 && (
                        <span className="absolute top-0.5 right-1.5 h-2 w-2 rounded-full bg-teal-600" />
                    )}
                </button>
            )}
        </nav>
    )
}
