import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import CartDrawer from '../components/CartDrawer'
import { UploadRxModal, TrackOrderModal, WishlistDrawer } from '../components/StoreModals'
import StoreHeader, { MobileBottomNav } from '../components/StoreHeader'
import StoreFooter from '../components/StoreFooter'
import AppDownloadBanner from '../components/AppDownloadBanner'
import {
    CartIcon,
    CheckIcon,
    FlaskIcon,
    HeartIcon,
    MedicineTypeIcon,
    MinusIcon,
    PackageIcon,
    PhoneIcon,
    PlusIcon,
    ShieldIcon,
    StoreIcon,
    TruckIcon,
    UploadIcon,
    UserIcon,
} from '../components/Icons'

const PAGE_SIZE = 12

const SORT_OPTIONS = [
    { value: 'name', label: 'Sort: Name (A-Z)' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'discount', label: 'Highest Discount' },
]

const CAT_COLORS = [
    'bg-teal-50 text-teal-700 border-teal-100',
    'bg-sky-50 text-sky-700 border-sky-100',
    'bg-emerald-50 text-emerald-700 border-emerald-100',
    'bg-amber-50 text-amber-700 border-amber-100',
    'bg-indigo-50 text-indigo-700 border-indigo-100',
    'bg-rose-50 text-rose-700 border-rose-100',
]

const ConcernIcon = ({ kind }) => {
    switch (kind) {
        case 'fever':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
                    <path d="M12 14v-3" />
                </svg>
            )
        case 'cold':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
                    <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
                    <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
                </svg>
            )
        case 'diabetes':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                </svg>
            )
        case 'heart':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                    <path d="M3.22 12H9.5l1.5-3 2 6 1.5-3h6.28" />
                </svg>
            )
        case 'stomach':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 4v3a5 5 0 0 0 5 5h1a4 4 0 0 1 4 4v1a3 3 0 0 1-3 3H9a4 4 0 0 1-4-4v-2" />
                    <circle cx="12" cy="12" r="1" />
                </svg>
            )
        case 'vitamins':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
                    <path d="m8.5 8.5 7 7" />
                </svg>
            )
        case 'skin':
            return (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z" />
                </svg>
            )
        default:
            return <ShieldIcon className="h-4 w-4" />
    }
}

const HEALTH_CONCERNS = [
    { label: 'Fever & Pain', query: 'Paracetamol', kind: 'fever', tone: 'bg-rose-50/70 border-rose-200/80 text-rose-800', iconBg: 'bg-rose-100 text-rose-700' },
    { label: 'Cold & Allergy', query: 'Allergy', kind: 'cold', tone: 'bg-sky-50/70 border-sky-200/80 text-sky-800', iconBg: 'bg-sky-100 text-sky-700' },
    { label: 'Diabetes Care', query: 'Diabetes', kind: 'diabetes', tone: 'bg-amber-50/70 border-amber-200/80 text-amber-800', iconBg: 'bg-amber-100 text-amber-700' },
    { label: 'Heart & BP', query: 'Cardiology', kind: 'heart', tone: 'bg-red-50/70 border-red-200/80 text-red-800', iconBg: 'bg-red-100 text-red-700' },
    { label: 'Stomach & Acidity', query: 'Antacids', kind: 'stomach', tone: 'bg-emerald-50/70 border-emerald-200/80 text-emerald-800', iconBg: 'bg-emerald-100 text-emerald-700' },
    { label: 'Vitamins & Immunity', query: 'Vitamins', kind: 'vitamins', tone: 'bg-indigo-50/70 border-indigo-200/80 text-indigo-800', iconBg: 'bg-indigo-100 text-indigo-700' },
    { label: 'Skin & Gel', query: 'Dermatology', kind: 'skin', tone: 'bg-teal-50/70 border-teal-200/80 text-teal-800', iconBg: 'bg-teal-100 text-teal-700' },
    { label: 'Antibiotics', query: 'Antibiotics', kind: 'antibiotics', tone: 'bg-purple-50/70 border-purple-200/80 text-purple-800', iconBg: 'bg-purple-100 text-purple-700' },
]

const FAQS = [
    {
        q: 'How fast is Home Delivery & Click & Collect?',
        a: 'Local home deliveries are dispatched same-day. With Click & Collect, your order is packed and ready at the pharmacy counter within 30 minutes.',
    },
    {
        q: 'Do I need a prescription for all medicines?',
        a: 'OTC products can be ordered directly. For Schedule H / H1 medicines, simply upload a photo of your doctor prescription during checkout or via Upload Rx.',
    },
    {
        q: 'How can I track my order or download my GST bill?',
        a: 'Click "Track Order" anytime using your Order Number or Phone Number. Logged-in customers can also cancel pending orders and download GST Bill PDFs from My Account.',
    },
    {
        q: 'Which coupon codes are currently active?',
        a: 'Use FIRST10 for 10% OFF (up to 100) on orders 199+, or HEALTH50 for flat 50 OFF on orders 399+. Orders 499+ qualify for FREE Home Delivery.',
    },
]

function MedicinePlaceholder({ name, category, packType }) {
    return (
        <div className="flex flex-col items-center justify-center gap-1 text-teal-600/55">
            <MedicineTypeIcon name={name} category={category} packType={packType} className="h-9 w-9" />
            <span className="text-[9px] font-semibold uppercase tracking-wider text-teal-700/65 max-w-[95px] truncate">
                {category || packType || 'Medicine'}
            </span>
        </div>
    )
}

function MedicineCard({ med, inCart, saved, currency, onToggleWishlist, onAdd, onUpdateQty }) {
    const [imgFailed, setImgFailed] = useState(false)
    const mrp = Number(med.mrp || 0)
    const price = Number(med.price || 0)
    const offPct = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0

    return (
        <div className="rounded-2xl bg-white border border-slate-200/90 p-2.5 flex flex-col justify-between gap-2 hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 transition-all relative">
            <button
                type="button"
                onClick={() => onToggleWishlist(med)}
                title={saved ? 'Remove from Saved' : 'Save Medicine'}
                className={`absolute top-3 right-3 z-10 h-6 w-6 rounded-full flex items-center justify-center border transition ${
                    saved
                        ? 'bg-rose-50 border-rose-200 text-rose-600'
                        : 'bg-white/95 border-slate-200 text-slate-400 hover:text-rose-500'
                }`}
            >
                <HeartIcon className="h-3 w-3" filled={saved} />
            </button>

            <Link to={`/product/${med._id}`} state={{ product: med }} className="space-y-1.5 block">
                <div className="relative h-24 sm:h-28 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-center overflow-hidden">
                    {med.imageUrl && !imgFailed ? (
                        <img
                            src={resolveMediaUrl(med.imageUrl)}
                            alt={med.name}
                            loading="lazy"
                            onError={() => setImgFailed(true)}
                            className="h-full w-full object-contain p-1.5"
                        />
                    ) : (
                        <MedicinePlaceholder name={med.name} category={med.category} packType={med.packType} />
                    )}
                    {offPct > 0 && (
                        <span className="absolute top-1.5 left-1.5 rounded-md bg-rose-600 text-white px-1.5 py-0.5 text-[8.5px] font-bold leading-none shadow-xs">
                            {offPct}% OFF
                        </span>
                    )}
                    {med.scheduleType && med.scheduleType !== 'OTC' && (
                        <span className="absolute bottom-1.5 left-1.5 rounded-md bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[8.5px] font-bold leading-none">
                            Rx
                        </span>
                    )}
                    {Number(med.quantity || 0) > 0 && Number(med.quantity || 0) <= 5 && (
                        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 px-1.5 py-0.5 text-[8.5px] font-bold leading-none">
                            Only {med.quantity} left
                        </span>
                    )}
                </div>

                <div>
                    <p className="text-[9.5px] font-semibold uppercase tracking-wide text-teal-700 truncate">
                        {med.manufacturer || med.category}
                    </p>
                    <h3 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug mt-0.5 min-h-[2.1rem]">
                        {med.name}
                    </h3>
                    {med.genericSalt && (
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                            {med.genericSalt}
                        </p>
                    )}
                </div>
            </Link>

            <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
                <div className="flex items-baseline justify-between gap-1">
                    <div className="flex items-baseline flex-wrap gap-x-1 min-w-0">
                        <span className="font-mono text-[11px] sm:text-xs font-bold text-slate-900 whitespace-nowrap">
                            {formatCurrency(price, currency)}
                        </span>
                        {mrp > price && (
                            <span className="font-mono text-[9.5px] sm:text-[10px] text-slate-400 line-through whitespace-nowrap">
                                {formatCurrency(mrp, currency)}
                            </span>
                        )}
                    </div>
                    <span className="text-[9px] sm:text-[9.5px] font-semibold text-slate-500 shrink-0 whitespace-nowrap">
                        {med.packType || 'Strip'}
                        {Number(med.unitsPerPack || 1) > 1 ? ` (${med.unitsPerPack})` : ''}
                    </span>
                </div>

                {inCart ? (
                    <div className="flex items-center justify-between rounded-xl border border-teal-300 bg-teal-50/50 px-1.5 py-1">
                        <button
                            type="button"
                            onClick={() => onUpdateQty(med._id, inCart.quantity - 1)}
                            className="h-5 w-6 rounded-md bg-white border border-teal-200 flex items-center justify-center text-teal-800"
                        >
                            <MinusIcon className="h-3 w-3" />
                        </button>
                        <span className="text-xs font-mono font-bold text-teal-900">
                            {inCart.quantity}
                        </span>
                        <button
                            type="button"
                            onClick={() => onUpdateQty(med._id, inCart.quantity + 1)}
                            className="h-5 w-6 rounded-md bg-white border border-teal-200 flex items-center justify-center text-teal-800"
                        >
                            <PlusIcon className="h-3 w-3" />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => onAdd({ ...med, quantityMax: med.quantity }, 1)}
                        className="btn-primary w-full py-1.5 text-[11px]"
                    >
                        <CartIcon className="h-3.5 w-3.5" />
                        <span>Add</span>
                    </button>
                )}
            </div>
        </div>
    )
}

export default function StorefrontHome() {
    const [searchParams] = useSearchParams()
    const {
        isAuthenticated,
        cart,
        addItem,
        updateQty,
        clearCart,
        wishlist,
        toggleWishlist,
        isWishlisted,
        openAuthModal,
        showToast,
    } = useStoreAuth()

    const [store, setStore] = useState(null)
    const [categories, setCategories] = useState([])
    const [products, setProducts] = useState([])
    const [topDeals, setTopDeals] = useState([])
    const [totalProducts, setTotalProducts] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [labTests, setLabTests] = useState([])
    const [search, setSearch] = useState(() => searchParams.get('search') || '')
    const [activeCategory, setActiveCategory] = useState(() => searchParams.get('category') || '')
    const [filterMode, setFilterMode] = useState('all')
    const [sortBy, setSortBy] = useState('name')
    const [page, setPage] = useState(1)
    const [heroSlide, setHeroSlide] = useState(0)
    const [openFaq, setOpenFaq] = useState(0)
    const [loading, setLoading] = useState(true)
    const [cartOpen, setCartOpen] = useState(false)
    const [rxOpen, setRxOpen] = useState(false)
    const [trackOpen, setTrackOpen] = useState(false)
    const [wishlistOpen, setWishlistOpen] = useState(false)
    const [sortOpen, setSortOpen] = useState(false)
    const sortRef = useRef(null)

    useEffect(() => {
        const handleOutside = (e) => {
            if (sortRef.current && !sortRef.current.contains(e.target)) {
                setSortOpen(false)
            }
        }
        document.addEventListener('mousedown', handleOutside)
        return () => document.removeEventListener('mousedown', handleOutside)
    }, [])

    useEffect(() => {
        setPage(1)
    }, [search, activeCategory, filterMode, sortBy])

    useEffect(() => {
        const timer = setTimeout(() => {
            loadCatalog()
        }, 200)
        return () => clearTimeout(timer)
    }, [search, activeCategory, filterMode, sortBy, page])

    useEffect(() => {
        const slideTimer = setInterval(() => {
            setHeroSlide((prev) => (prev + 1) % 3)
        }, 5500)
        return () => clearInterval(slideTimer)
    }, [])

    const loadCatalog = async () => {
        try {
            setLoading(true)
            const params = {
                page,
                limit: PAGE_SIZE,
                filter: filterMode,
                sort: sortBy,
            }
            if (search.trim()) params.search = search.trim()
            if (activeCategory) params.category = activeCategory
            const { data } = await storefrontAPI.getCatalog(params)
            setStore(data?.store || null)
            if (data?.store?.pharmacyName) {
                document.title = `${data.store.pharmacyName} — Online Pharmacy`
            }
            setCategories(data?.categories || [])
            setProducts(data?.products || [])
            setTopDeals(data?.topDeals || [])
            setTotalProducts(Number(data?.totalProducts ?? data?.products?.length ?? 0))
            setTotalPages(Number(data?.totalPages ?? 1))
            setLabTests(data?.labTests || [])
        } catch {
            // ignore
        } finally {
            setLoading(false)
        }
    }

    const brands = useMemo(() => {
        const set = new Set()
        ;[...products, ...topDeals].forEach((p) => {
            const b = String(p.manufacturer || '').trim()
            if (b) set.add(b)
        })
        return Array.from(set).slice(0, 8)
    }, [products, topDeals])

    const currency = store?.currency || 'INR'
    const isDefaultHome = !search && !activeCategory && filterMode === 'all' && page === 1

    const heroSlides = [
        {
            badge: 'Licensed E-Pharmacy • 100% Genuine Stock',
            title: store?.storeBannerTitle || 'Medicines, Health Essentials & Lab Tests — Delivered Fast',
            subtitle:
                store?.storeBannerSubtitle ||
                `Order directly from ${store?.pharmacyName || 'our pharmacy'}. Choose doorstep delivery or skip the queue with 30-min Click & Collect.`,
            gradient: 'from-teal-800 via-teal-700 to-emerald-600',
        },
        {
            badge: 'Special Online Savings • Code: FIRST10',
            title: 'Get 10% OFF on Your First Medicine Order + Free Delivery at 499+',
            subtitle: 'Use coupon code FIRST10 at checkout, or HEALTH50 for flat 50 OFF on orders 399+.',
            gradient: 'from-slate-900 via-teal-900 to-teal-700',
        },
        {
            badge: '30-Min Express Pickup • No Queue',
            title: 'Order Online, Pick Up Ready Medicines at Counter in 30 Mins',
            subtitle: 'Upload your doctor prescription photo and our pharmacist will pack and verify everything before you arrive.',
            gradient: 'from-emerald-800 via-teal-700 to-cyan-700',
        },
    ]
    const activeSlide = heroSlides[heroSlide]

    if (!loading && store && !store.onlineStoreEnabled) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="surface-card max-w-md w-full p-6 text-center space-y-3">
                    <div className="h-12 w-12 mx-auto rounded-2xl bg-teal-600 text-white flex items-center justify-center font-bold text-lg">
                        Rx
                    </div>
                    <h1 className="text-base font-bold text-slate-900">{store.pharmacyName}</h1>
                    <p className="text-xs text-slate-500">
                        Online storefront is currently offline. Please contact the pharmacy directly{store.phone ? ` at ${store.phone}` : ''}.
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col pb-24 sm:pb-0">
            <StoreHeader
                store={store}
                search={search}
                onSearchChange={setSearch}
                categories={categories}
                activeCategory={activeCategory}
                onCategoryChange={setActiveCategory}
                onOpenCart={() => setCartOpen(true)}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
                onOpenWishlist={() => setWishlistOpen(true)}
            />

            <main className="flex-1 w-full px-3 sm:px-6 pt-3 sm:pt-4 space-y-3.5 sm:space-y-6">
                {/* 1. Interactive Hero Carousel + Quick Service Tiles */}
                {!search && !activeCategory && (
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                        <div className={`lg:col-span-7 rounded-2xl bg-gradient-to-br ${activeSlide.gradient} text-white p-3.5 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4 shadow-sm relative overflow-hidden transition-all duration-500`}>
                            <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                            <div className="flex items-center justify-between gap-4 relative z-10">
                                <div className="space-y-1.5 sm:space-y-2 max-w-lg">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-wider">
                                        <ShieldIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                        <span>{activeSlide.badge}</span>
                                    </span>
                                    <h1 className="text-base sm:text-2xl font-extrabold leading-tight">
                                        {activeSlide.title}
                                    </h1>
                                    <p className="hidden sm:block text-sm text-teal-50/90">
                                        {activeSlide.subtitle}
                                    </p>
                                </div>
                                <div className="hidden xl:flex flex-col items-center gap-1.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs px-4 py-3 shrink-0 text-center">
                                    <svg className="h-12 w-12 text-white/90" viewBox="0 0 64 64" fill="none">
                                        <rect x="8" y="8" width="48" height="48" rx="14" fill="white" fillOpacity="0.18" />
                                        <path d="M32 19v26M19 32h26" stroke="white" strokeWidth="5.5" strokeLinecap="round" />
                                    </svg>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-50">
                                        30-Min Dispatch
                                    </span>
                                    <span className="text-[9.5px] text-white/75">Pharmacist Checked</span>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' })
                                        }}
                                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-teal-900 text-xs font-bold hover:bg-teal-50 transition shadow-sm"
                                    >
                                        <CartIcon className="h-4 w-4" />
                                        <span>Shop Medicines →</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFilterMode('discount')
                                            document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' })
                                        }}
                                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 transition"
                                    >
                                        <HeartIcon className="h-4 w-4" />
                                        <span>Best Offers</span>
                                    </button>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        aria-label="Previous slide"
                                        onClick={() => setHeroSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)}
                                        className="hidden sm:inline-flex h-6 w-6 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-xs font-bold transition"
                                    >
                                        ‹
                                    </button>
                                    {heroSlides.map((_, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            aria-label={`Slide ${idx + 1}`}
                                            onClick={() => setHeroSlide(idx)}
                                            className={`h-2 rounded-full transition-all ${
                                                heroSlide === idx ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                                            }`}
                                        />
                                    ))}
                                    <button
                                        type="button"
                                        aria-label="Next slide"
                                        onClick={() => setHeroSlide((prev) => (prev + 1) % heroSlides.length)}
                                        className="hidden sm:inline-flex h-6 w-6 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-xs font-bold transition"
                                    >
                                        ›
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-5 grid grid-cols-4 sm:grid-cols-2 gap-1.5 sm:gap-2.5">
                            <button
                                type="button"
                                onClick={() => setRxOpen(true)}
                                className="group surface-card p-2 sm:p-3.5 text-center sm:text-left hover:border-teal-300 hover:shadow-md transition flex flex-col items-center sm:items-start justify-between gap-1.5 sm:gap-2.5"
                            >
                                <div className="w-full flex items-center justify-center sm:justify-between">
                                    <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                                        <UploadIcon className="h-4 w-4" />
                                    </span>
                                    <span className="hidden sm:inline text-xs text-slate-300 group-hover:text-teal-600 group-hover:translate-x-0.5 transition">→</span>
                                </div>
                                <div>
                                    <p className="text-[10px] sm:text-xs font-bold text-slate-900 leading-tight">Order Rx</p>
                                    <p className="hidden sm:block text-[11px] text-slate-500 mt-0.5">Upload doctor slip &amp; relax</p>
                                </div>
                            </button>
                            {store?.labTestsEnabled && labTests.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        document.getElementById('lab-tests-section')?.scrollIntoView({ behavior: 'smooth' })
                                    }}
                                    className="group surface-card p-2 sm:p-3.5 text-center sm:text-left hover:border-indigo-300 hover:shadow-md transition flex flex-col items-center sm:items-start justify-between gap-1.5 sm:gap-2.5"
                                >
                                    <div className="w-full flex items-center justify-center sm:justify-between">
                                        <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                                            <FlaskIcon className="h-4 w-4" />
                                        </span>
                                        <span className="hidden sm:inline text-xs text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition">→</span>
                                    </div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-slate-900 leading-tight">Lab Tests</p>
                                        <p className="hidden sm:block text-[11px] text-slate-500 mt-0.5">Blood tests &amp; full checkups</p>
                                    </div>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setFilterMode('discount')}
                                    className="group surface-card p-2 sm:p-3.5 text-center sm:text-left hover:border-rose-300 hover:shadow-md transition flex flex-col items-center sm:items-start justify-between gap-1.5 sm:gap-2.5"
                                >
                                    <div className="w-full flex items-center justify-center sm:justify-between">
                                        <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                            <HeartIcon className="h-4 w-4" filled />
                                        </span>
                                        <span className="hidden sm:inline text-xs text-slate-300 group-hover:text-rose-500 group-hover:translate-x-0.5 transition">→</span>
                                    </div>
                                    <div>
                                        <p className="text-[10px] sm:text-xs font-bold text-slate-900 leading-tight">Top Offers</p>
                                        <p className="hidden sm:block text-[11px] text-slate-500 mt-0.5">Best discounts on medicines</p>
                                    </div>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() =>
                                    showToast(
                                        `Free delivery on orders above ${formatCurrency(store?.freeDeliveryThreshold || 499, currency)}!`
                                    )
                                }
                                className="group surface-card p-2 sm:p-3.5 text-center sm:text-left hover:border-emerald-300 hover:shadow-md transition flex flex-col items-center sm:items-start justify-between gap-1.5 sm:gap-2.5"
                            >
                                <div className="w-full flex items-center justify-center sm:justify-between">
                                    <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                        <TruckIcon className="h-4 w-4" />
                                    </span>
                                    <span className="hidden sm:inline text-xs text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition">→</span>
                                </div>
                                <div>
                                    <p className="text-[10px] sm:text-xs font-bold text-slate-900 leading-tight">Fast Delivery</p>
                                    <p className="hidden sm:block text-[11px] text-slate-500 mt-0.5">Same-day local dispatch</p>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setTrackOpen(true)}
                                className="group surface-card p-2 sm:p-3.5 text-center sm:text-left hover:border-amber-300 hover:shadow-md transition flex flex-col items-center sm:items-start justify-between gap-1.5 sm:gap-2.5"
                            >
                                <div className="w-full flex items-center justify-center sm:justify-between">
                                    <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                                        <StoreIcon className="h-4 w-4" />
                                    </span>
                                    <span className="hidden sm:inline text-xs text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition">→</span>
                                </div>
                                <div>
                                    <p className="text-[10px] sm:text-xs font-bold text-slate-900 leading-tight">Store Pickup</p>
                                    <p className="hidden sm:block text-[11px] text-slate-500 mt-0.5">Pick up ready order fast</p>
                                </div>
                            </button>
                        </div>
                    </section>
                )}

                {/* 2. Shop by Health Concerns */}
                {!search && !activeCategory && (
                    <section className="space-y-2.5">
                        <div>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Browse by Health Concern</h2>
                            <p className="text-[11px] text-slate-500">Quick-find medicines for everyday health needs</p>
                        </div>
                        <div className="grid grid-cols-4 lg:grid-cols-8 gap-1.5 sm:gap-2">
                            {HEALTH_CONCERNS.map((c) => (
                                <button
                                    key={c.label}
                                    type="button"
                                    onClick={() => setSearch(c.query)}
                                    className={`rounded-2xl border p-2 sm:p-2.5 text-center sm:text-left transition hover:shadow-sm hover:-translate-y-0.5 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 ${c.tone}`}
                                >
                                    <span className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${c.iconBg}`}>
                                        <ConcernIcon kind={c.kind} />
                                    </span>
                                    <span className="text-[10px] sm:text-xs font-bold leading-tight line-clamp-2">{c.label}</span>
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* 3. Shop by Health Categories */}
                {!search && categories.length > 0 && (
                    <section className="space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-sm sm:text-base font-bold text-slate-900">Shop by Health Categories</h2>
                                <p className="text-[11px] text-slate-500">Select a category to filter medicines instantly</p>
                            </div>
                            {activeCategory && (
                                <button
                                    type="button"
                                    onClick={() => setActiveCategory('')}
                                    className="btn-secondary py-1 px-2.5 text-[11px] text-teal-700"
                                >
                                    Clear Filter
                                </button>
                            )}
                        </div>
                        <div className="flex overflow-x-auto snap-x gap-2 pb-1 no-scrollbar sm:grid sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                            {categories.slice(0, 8).map((cat, idx) => {
                                const selected = activeCategory === cat
                                const tone = CAT_COLORS[idx % CAT_COLORS.length]
                                return (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setActiveCategory(selected ? '' : cat)}
                                        className={`shrink-0 sm:shrink snap-start rounded-xl sm:rounded-2xl px-2.5 py-2 sm:p-3 text-left border transition flex items-center gap-2 ${
                                            selected
                                                ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                                                : 'bg-white text-slate-800 border-slate-200/90 hover:border-teal-300 hover:shadow-sm'
                                        }`}
                                    >
                                        <span
                                            className={`h-7 w-7 sm:h-8 sm:w-8 rounded-lg sm:rounded-xl flex items-center justify-center text-[10px] sm:text-[11px] font-bold shrink-0 border ${
                                                selected ? 'bg-white/20 text-white border-white/20' : tone
                                            }`}
                                        >
                                            {cat.slice(0, 2).toUpperCase()}
                                        </span>
                                        <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap sm:truncate">{cat}</span>
                                    </button>
                                )
                            })}
                        </div>
                    </section>
                )}

                {/* 4. Top Savings / Best Deals Row (Only on Default Home) */}
                {isDefaultHome && topDeals.length > 0 && (
                    <section className="space-y-2.5 rounded-2xl bg-gradient-to-r from-rose-50/70 via-white to-teal-50/70 border border-slate-200/80 p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="rounded-md bg-rose-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                                        Best Value
                                    </span>
                                    <h2 className="text-sm sm:text-base font-bold text-slate-900">Top Deals &amp; Savings</h2>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">Maximum discount on popular essentials</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFilterMode('discount')}
                                className="btn-secondary py-1 px-3 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50"
                            >
                                View All Offers →
                            </button>
                        </div>
                        <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar sm:grid sm:grid-cols-3 lg:grid-cols-6">
                            {topDeals.map((med) => (
                                <div key={med._id} className="min-w-[48%] sm:min-w-0 snap-start flex">
                                    <div className="w-full">
                                        <MedicineCard
                                            med={med}
                                            inCart={cart.find((c) => c._id === med._id)}
                                            saved={isWishlisted(med._id)}
                                            currency={currency}
                                            onToggleWishlist={toggleWishlist}
                                            onAdd={addItem}
                                            onUpdateQty={updateQty}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 5. Paginated Medicine Catalog (Controlled Count per Page) */}
                <section id="catalog-section" className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200/90 rounded-2xl px-3.5 py-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                {activeCategory ? activeCategory : search ? `Results for "${search}"` : 'All Medicines & Healthcare'}
                            </h2>
                            <span className="pill bg-teal-50 text-teal-700">{totalProducts} items</span>
                            {(search || activeCategory || filterMode !== 'all') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('')
                                        setActiveCategory('')
                                        setFilterMode('all')
                                    }}
                                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                                >
                                    Clear All
                                </button>
                            )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                            <div className="grid grid-cols-4 gap-1.5 w-full sm:flex sm:w-auto">
                                {[
                                    { id: 'all', label: 'All' },
                                    { id: 'otc', label: 'OTC' },
                                    { id: 'rx', label: 'Rx' },
                                    { id: 'discount', label: 'On Offer' },
                                ].map((f) => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => setFilterMode(f.id)}
                                        className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap text-center ${
                                            filterMode === f.id
                                                ? 'bg-teal-600 text-white border-teal-600'
                                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-300'
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>

                            <div ref={sortRef} className="relative w-full sm:w-44 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setSortOpen((o) => !o)}
                                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-slate-50/70 sm:bg-white text-slate-700 hover:border-teal-400 transition"
                                >
                                    <span className="truncate">
                                        {SORT_OPTIONS.find((o) => o.value === sortBy)?.label || 'Sort: Name (A-Z)'}
                                    </span>
                                    <svg
                                        className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform ${sortOpen ? 'rotate-180' : ''}`}
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="m6 9 6 6 6-6" />
                                    </svg>
                                </button>
                                {sortOpen && (
                                    <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden divide-y divide-slate-100">
                                        {SORT_OPTIONS.map((opt) => {
                                            const active = opt.value === sortBy
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => {
                                                        setSortBy(opt.value)
                                                        setSortOpen(false)
                                                    }}
                                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-left transition ${
                                                        active
                                                            ? 'bg-teal-50 text-teal-800 font-bold'
                                                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                                                    }`}
                                                >
                                                    <span>{opt.label}</span>
                                                    {active && <CheckIcon className="h-3.5 w-3.5 text-teal-600 shrink-0" />}
                                                </button>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                            {[...Array(12)].map((_, i) => (
                                <div key={i} className="h-52 rounded-2xl bg-white border border-slate-200 animate-pulse" />
                            ))}
                        </div>
                    ) : products.length === 0 ? (
                        <div className="surface-card p-8 text-center space-y-2">
                            <p className="text-xs font-semibold text-slate-600">No medicines match your current filter or search.</p>
                            <div className="flex items-center justify-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFilterMode('all')
                                        setActiveCategory('')
                                        setSearch('')
                                    }}
                                    className="btn-secondary text-xs"
                                >
                                    Reset Filters
                                </button>
                                <button type="button" onClick={() => setRxOpen(true)} className="btn-primary text-xs">
                                    <UploadIcon className="h-3.5 w-3.5" />
                                    <span>Upload Prescription</span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                                {products.map((med) => (
                                    <MedicineCard
                                        key={med._id}
                                        med={med}
                                        inCart={cart.find((c) => c._id === med._id)}
                                        saved={isWishlisted(med._id)}
                                        currency={currency}
                                        onToggleWishlist={toggleWishlist}
                                        onAdd={addItem}
                                        onUpdateQty={updateQty}
                                    />
                                ))}
                            </div>

                            {totalPages > 1 && (
                                <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-[11px] sm:text-xs">
                                    <span className="text-slate-500 whitespace-nowrap">
                                        {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalProducts)} of{' '}
                                        <strong className="text-slate-800">{totalProducts}</strong>
                                        <span className="hidden sm:inline"> medicines</span>
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            disabled={page <= 1}
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                            className="btn-secondary py-1 px-2 text-[11px] whitespace-nowrap shrink-0 disabled:opacity-40"
                                        >
                                            ← Prev
                                        </button>
                                        <span className="px-1.5 font-mono font-bold text-slate-700 whitespace-nowrap shrink-0">
                                            {page}/{totalPages}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={page >= totalPages}
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                            className="btn-secondary py-1 px-2 text-[11px] whitespace-nowrap shrink-0 disabled:opacity-40"
                                        >
                                            Next →
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>

                {/* 6. Popular Pharma Brands */}
                {!search && !activeCategory && brands.length > 0 && (
                    <section className="space-y-2.5">
                        <div>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Trusted Pharmaceutical Brands</h2>
                            <p className="text-[11px] text-slate-500">Tap any manufacturer to view their products</p>
                        </div>
                        <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 sm:flex-wrap">
                            {brands.map((brand) => (
                                <button
                                    key={brand}
                                    type="button"
                                    onClick={() => setSearch(brand)}
                                    className="surface-card shrink-0 px-3 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-bold text-slate-700 hover:border-teal-400 hover:text-teal-800 transition whitespace-nowrap"
                                >
                                    {brand}
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* 7. Pharmacist Help & Upload Prescription Banner */}
                {!search && !activeCategory && (
                    <section className="rounded-2xl bg-slate-900 text-white p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                        <div className="space-y-1 max-w-2xl">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                                Pharmacist Assistance &amp; Quick Rx Order
                            </p>
                            <h2 className="text-sm sm:text-base font-bold">
                                Need help reading a prescription or checking medicine availability?
                            </h2>
                            <p className="text-xs text-slate-300">
                                Upload your prescription photo for quick packing or call our licensed pharmacist directly.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {store?.phone && (
                                <a
                                    href={`tel:${store.phone}`}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/20 transition"
                                >
                                    <PhoneIcon className="h-3.5 w-3.5" />
                                    <span>Call {store.phone}</span>
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={() => setRxOpen(true)}
                                className="btn-primary py-2.5 px-4 text-xs"
                            >
                                <UploadIcon className="h-4 w-4" />
                                <span>Upload Rx Now</span>
                            </button>
                        </div>
                    </section>
                )}

                {/* 8. Lab Tests & Health Packages (if enabled) */}
                {store?.labTestsEnabled && labTests.length > 0 && !search && !activeCategory && (
                    <section id="lab-tests-section" className="space-y-2.5">
                        <div>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Diagnostic Lab Tests &amp; Health Packages</h2>
                            <p className="text-[11px] text-slate-500">Book blood tests, vitals &amp; full-body checkups</p>
                        </div>
                        <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar sm:grid sm:grid-cols-2 lg:grid-cols-4">
                            {labTests.slice(0, 8).map((test) => {
                                const inCart = cart.find((c) => c._id === test._id)
                                return (
                                    <div key={test._id} className="min-w-[74%] sm:min-w-0 snap-start surface-card p-3 flex items-center justify-between gap-2.5 hover:border-indigo-300 transition">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <span className={`pill text-[9.5px] ${test.isCombo ? 'bg-indigo-50 text-indigo-700' : 'bg-sky-50 text-sky-700'}`}>
                                                    {test.isCombo ? 'Health Combo' : test.sampleType || 'Lab Test'}
                                                </span>
                                                <span className="text-[10px] text-slate-400">{test.turnaroundTime}</span>
                                            </div>
                                            <p className="text-xs font-bold text-slate-900 truncate mt-1">{test.name}</p>
                                            <p className="font-mono text-xs font-bold text-teal-700 mt-0.5">
                                                {formatCurrency(test.price, currency)}
                                            </p>
                                        </div>
                                        {inCart ? (
                                            <button
                                                type="button"
                                                onClick={() => setCartOpen(true)}
                                                className="btn-secondary py-1.5 px-2.5 text-[11px] shrink-0 border-teal-300 text-teal-700"
                                            >
                                                <CheckIcon className="h-3.5 w-3.5" />
                                                <span>In Cart ({inCart.quantity})</span>
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => addItem({ ...test, packType: 'Test', quantityMax: 10 }, 1)}
                                                className="btn-primary py-1.5 px-3 text-[11px] shrink-0"
                                            >
                                                <FlaskIcon className="h-3.5 w-3.5" />
                                                <span>Book</span>
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                )}

                {/* 9. How Ordering Works + FAQs */}
                {!search && !activeCategory && (
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-5 space-y-2.5">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">How Online Ordering Works</h2>
                            <div className="space-y-2">
                                <div className="surface-card p-3 flex items-start gap-3">
                                    <span className="h-7 w-7 rounded-xl bg-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                        1
                                    </span>
                                    <div>
                                        <p className="text-xs font-bold text-slate-900">Search Medicines or Upload Rx</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">Add items to cart or upload your doctor prescription photo.</p>
                                    </div>
                                </div>
                                <div className="surface-card p-3 flex items-start gap-3">
                                    <span className="h-7 w-7 rounded-xl bg-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                        2
                                    </span>
                                    <div>
                                        <p className="text-xs font-bold text-slate-900">Pharmacist Verification</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">Licensed pharmacist verifies stock, batch &amp; expiry before packing.</p>
                                    </div>
                                </div>
                                <div className="surface-card p-3 flex items-start gap-3">
                                    <span className="h-7 w-7 rounded-xl bg-teal-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                        3
                                    </span>
                                    <div>
                                        <p className="text-xs font-bold text-slate-900">Fast Delivery or Counter Pickup</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">Same-day doorstep delivery or 30-min Click &amp; Collect.</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-7 space-y-2.5">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Frequently Asked Questions</h2>
                            <div className="surface-card divide-y divide-slate-100">
                                {FAQS.map((item, idx) => (
                                    <div key={idx} className="p-3">
                                        <button
                                            type="button"
                                            onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                                            className="w-full flex items-center justify-between gap-2 text-left text-xs font-bold text-slate-900"
                                        >
                                            <span>{item.q}</span>
                                            <span className="text-teal-700 font-mono text-sm shrink-0">
                                                {openFaq === idx ? '−' : '+'}
                                            </span>
                                        </button>
                                        {openFaq === idx && (
                                            <p className="text-[11.5px] text-slate-600 mt-1.5 leading-relaxed">
                                                {item.a}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {!search && !activeCategory && <AppDownloadBanner store={store} />}
            </main>

            <StoreFooter
                store={store}
                categories={categories}
                onSelectCategory={setActiveCategory}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
            />

            {cart.length > 0 && !cartOpen && (
                <div className="sm:hidden fixed bottom-16 left-3 right-3 z-30">
                    <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className="w-full rounded-2xl bg-teal-700 text-white px-4 py-2.5 shadow-lg shadow-teal-900/25 flex items-center justify-between text-xs font-bold active:scale-[0.99] transition"
                    >
                        <span className="inline-flex items-center gap-2">
                            <CartIcon className="h-4 w-4" />
                            <span>
                                {cart.reduce((s, i) => s + i.quantity, 0)}{' '}
                                {cart.reduce((s, i) => s + i.quantity, 0) === 1 ? 'Item' : 'Items'} •{' '}
                                <span className="font-mono">
                                    {formatCurrency(
                                        cart.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 0), 0),
                                        currency
                                    )}
                                </span>
                            </span>
                        </span>
                        <span className="bg-white/20 px-2.5 py-1 rounded-lg">View Cart →</span>
                    </button>
                </div>
            )}

            <MobileBottomNav
                onHome={() => {
                    setActiveCategory('')
                    setSearch('')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
                onOpenCart={() => setCartOpen(true)}
            />

            <CartDrawer
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                cart={cart}
                onUpdateQty={updateQty}
                onClearCart={clearCart}
                store={store}
            />
            <WishlistDrawer
                open={wishlistOpen}
                onClose={() => setWishlistOpen(false)}
                wishlist={wishlist}
                onRemove={toggleWishlist}
                onAddToCart={(med) => {
                    addItem({ ...med, quantityMax: med.quantity }, 1)
                    setWishlistOpen(false)
                    setCartOpen(true)
                }}
                currency={currency}
            />
            <UploadRxModal open={rxOpen} onClose={() => setRxOpen(false)} store={store} />
            <TrackOrderModal open={trackOpen} onClose={() => setTrackOpen(false)} currency={currency} />
        </div>
    )
}
