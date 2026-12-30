import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import CartDrawer from '../components/CartDrawer'
import { UploadRxModal, TrackOrderModal, WishlistDrawer } from '../components/StoreModals'
import StoreHeader, { MobileBottomNav } from '../components/StoreHeader'
import StoreFooter from '../components/StoreFooter'
import ComplianceCard from '../components/ComplianceCard'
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

const BRAND_STYLES = [
    { match: /sanofi/i, label: 'sanofi', bg: 'bg-[#F5F0FF]', text: 'text-[#6B21A8]', accent: '#7A00E6', sub: 'INDIA' },
    { match: /gsk|glaxo/i, label: 'GSK', bg: 'bg-[#FFF3EC]', text: 'text-[#E85D04]', accent: '#F36633', sub: 'PHARMA' },
    { match: /alembic/i, label: 'Alembic', bg: 'bg-[#FFF1F2]', text: 'text-[#BE123C]', accent: '#E11D48', sub: '1907' },
    { match: /pfizer/i, label: 'Pfizer', bg: 'bg-[#EFF6FF]', text: 'text-[#0070BA]', accent: '#0093D0', sub: 'LTD' },
    { match: /win-?medicare/i, label: 'WIN', bg: 'bg-[#ECFDF5]', text: 'text-[#047857]', accent: '#059669', sub: 'MEDICARE' },
    { match: /micro\s*labs/i, label: 'MICRO', bg: 'bg-[#F0FDFA]', text: 'text-[#0F766E]', accent: '#0D9488', sub: 'LABS' },
    { match: /usv/i, label: 'USV', bg: 'bg-[#EEF2FF]', text: 'text-[#1D4ED8]', accent: '#1E40AF', sub: 'PVT LTD' },
    { match: /abbott/i, label: 'Abbott', bg: 'bg-[#F0F9FF]', text: 'text-[#0284C7]', accent: '#009CDE', sub: 'HEALTH' },
    { match: /cipla/i, label: 'Cipla', bg: 'bg-[#EFF6FF]', text: 'text-[#004B87]', accent: '#004B87', sub: 'CARING' },
    { match: /sun\s*pharma/i, label: 'SUN', bg: 'bg-[#FFFBEB]', text: 'text-[#B45309]', accent: '#D97706', sub: 'PHARMA' },
    { match: /reddy/i, label: "Dr.Reddy's", bg: 'bg-[#F5F3FF]', text: 'text-[#5B21B6]', accent: '#6D28D9', sub: 'LABS' },
    { match: /mankind/i, label: 'Mankind', bg: 'bg-[#FEF2F2]', text: 'text-[#B91C1C]', accent: '#DC2626', sub: 'PHARMA' },
    { match: /torrent/i, label: 'torrent', bg: 'bg-[#F0F9FF]', text: 'text-[#0369A1]', accent: '#0284C7', sub: 'PHARMA' },
    { match: /lupin/i, label: 'LUPIN', bg: 'bg-[#F0FDF4]', text: 'text-[#15803D]', accent: '#16A34A', sub: 'LTD' },
    { match: /zydus/i, label: 'Zydus', bg: 'bg-[#EEF2FF]', text: 'text-[#4338CA]', accent: '#4F46E5', sub: 'LIFE' },
    { match: /romsons/i, label: 'ROMSONS', bg: 'bg-[#EFF6FF]', text: 'text-[#1D4ED8]', accent: '#2563EB', sub: 'SURGICAL' },
    { match: /morepen/i, label: 'MOREPEN', bg: 'bg-[#ECFDF5]', text: 'text-[#047857]', accent: '#059669', sub: 'CARE' },
    { match: /roche/i, label: 'ROCHE', bg: 'bg-[#EFF6FF]', text: 'text-[#1E40AF]', accent: '#2563EB', sub: 'DIABETES' },
    { match: /3m/i, label: '3M', bg: 'bg-[#FEF2F2]', text: 'text-[#DC2626]', accent: '#DC2626', sub: 'INDIA' },
]

function BrandMedallion({ brand, idx }) {
    const matched = BRAND_STYLES.find((b) => b.match.test(brand))
    const fallbackTone = CAT_COLORS[idx % CAT_COLORS.length]
    const cleanWords = brand.replace(/^dr\.?\s*/i, '').trim().split(/\s+/)
    const firstWord = cleanWords[0] || brand
    const shortMark = firstWord.length <= 7 ? firstWord : firstWord.slice(0, 6)

    return (
        <span className="h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-white border border-slate-200/90 shadow-sm flex items-center justify-center p-1">
            <span
                className={`h-full w-full rounded-full flex flex-col items-center justify-center leading-none px-1 ${
                    matched ? `${matched.bg} ${matched.text}` : fallbackTone
                }`}
            >
                <span className="font-extrabold text-[9.5px] sm:text-[10.5px] tracking-tight truncate max-w-full">
                    {matched ? matched.label : shortMark.toUpperCase()}
                </span>
                {matched?.sub && (
                    <span className="text-[6.5px] font-bold tracking-widest opacity-75 mt-0.5">
                        {matched.sub}
                    </span>
                )}
            </span>
        </span>
    )
}

function LabTestIllustration({ test }) {
    if (test.imageUrl) {
        return (
            <img
                src={resolveMediaUrl(test.imageUrl)}
                alt={test.name}
                loading="lazy"
                className="h-12 w-12 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
            />
        )
    }
    const text = `${test.name || ''} ${test.sampleType || ''} ${test.category || ''}`.toLowerCase()
    if (test.isCombo || /package|combo|full body|checkup/.test(text)) {
        return (
            <span className="h-12 w-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none">
                    <rect x="8" y="6" width="24" height="28" rx="4" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="1.8" />
                    <path d="M15 6h10v4H15z" fill="#4F46E5" />
                    <path d="M20 15v8M16 19h8" stroke="#4338CA" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
            </span>
        )
    }
    if (/vitals|bp|ecg|oximeter|pulse|nebul/.test(text)) {
        return (
            <span className="h-12 w-12 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none">
                    <rect x="6" y="8" width="28" height="24" rx="5" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.8" />
                    <path d="M10 21h5l3-6 4 11 3-5h5" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </span>
        )
    }
    if (/urine/.test(text)) {
        return (
            <span className="h-12 w-12 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none">
                    <rect x="12" y="7" width="16" height="4" rx="1.5" fill="#D97706" />
                    <path d="M13 11h14l-1.5 21a2.5 2.5 0 0 1-2.5 2.5h-6a2.5 2.5 0 0 1-2.5-2.5L13 11Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.7" />
                    <path d="M15 22h10" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
            </span>
        )
    }
    return (
        <span className="h-12 w-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none">
                <rect x="15" y="6" width="10" height="4" rx="1.5" fill="#E11D48" />
                <path d="M16 10h8v19a4 4 0 0 1-8 0V10Z" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.7" />
                <path d="M16 21h8v8a4 4 0 0 1-8 0v-8Z" fill="#FB7185" />
            </svg>
        </span>
    )
}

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

function MedicineCard({ med, inCart, saved, currency, storePhone, pharmacyName, onToggleWishlist, onAdd, onUpdateQty }) {
    const [imgFailed, setImgFailed] = useState(false)
    const mrp = Number(med.mrp || 0)
    const price = Number(med.price || 0)
    const outOfStock = Number(med.quantity || 0) <= 0
    const offPct = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0
    const rawPhone = String(storePhone || '').replace(/\D/g, '')
    const waNumber = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone
    const waHref = waNumber
        ? `https://wa.me/${waNumber}?text=${encodeURIComponent(
              `Hi ${pharmacyName || 'Pharmacy'}, please let me know when "${med.name}" is back in stock.`
          )}`
        : ''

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
                <div className={`relative h-24 sm:h-28 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-center overflow-hidden ${outOfStock ? 'opacity-65 grayscale-[35%]' : ''}`}>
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
                    {outOfStock ? (
                        <span className="absolute top-1.5 left-1.5 rounded-md bg-slate-900/85 text-white px-1.5 py-0.5 text-[8.5px] font-bold leading-none shadow-xs">
                            Out of Stock
                        </span>
                    ) : offPct > 0 ? (
                        <span className="absolute top-1.5 left-1.5 rounded-md bg-rose-600 text-white px-1.5 py-0.5 text-[8.5px] font-bold leading-none shadow-xs">
                            {offPct}% OFF
                        </span>
                    ) : null}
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

                {outOfStock ? (
                    waHref ? (
                        <a
                            href={waHref}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full py-1.5 px-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10.5px] font-bold inline-flex items-center justify-center gap-1 transition"
                        >
                            <span>Ask on WhatsApp</span>
                        </a>
                    ) : (
                        <Link
                            to={`/product/${med._id}`}
                            state={{ product: med }}
                            className="w-full py-1.5 px-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 text-[10.5px] font-bold inline-flex items-center justify-center transition"
                        >
                            View Substitutes
                        </Link>
                    )
                ) : inCart ? (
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
    const [categoryShelves, setCategoryShelves] = useState([])
    const [totalProducts, setTotalProducts] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [labTests, setLabTests] = useState([])
    const [storeStats, setStoreStats] = useState(null)
    const [search, setSearch] = useState(() => searchParams.get('search') || '')
    const [activeCategory, setActiveCategory] = useState(() => searchParams.get('category') || '')
    const [filterMode, setFilterMode] = useState('all')
    const [sortBy, setSortBy] = useState('name')
    const [page, setPage] = useState(1)
    const [heroSlide, setHeroSlide] = useState(0)
    const [openFaq, setOpenFaq] = useState(0)
    const [loading, setLoading] = useState(true)
    const [slowLoading, setSlowLoading] = useState(false)
    const [stockLastUpdated, setStockLastUpdated] = useState('')
    const [viewMode, setViewMode] = useState('grid')
    const [reorderItems, setReorderItems] = useState([])
    const [cartOpen, setCartOpen] = useState(false)
    const [rxOpen, setRxOpen] = useState(false)
    const [trackOpen, setTrackOpen] = useState(false)
    const [wishlistOpen, setWishlistOpen] = useState(false)
    const [brandsModalOpen, setBrandsModalOpen] = useState(false)
    const [sortOpen, setSortOpen] = useState(false)
    const sortRef = useRef(null)

    useEffect(() => {
        if (!loading) {
            setSlowLoading(false)
            return
        }
        const t = setTimeout(() => setSlowLoading(true), 2500)
        return () => clearTimeout(t)
    }, [loading])

    useEffect(() => {
        if (!isAuthenticated) {
            setReorderItems([])
            return
        }
        let active = true
        storefrontAPI
            .getMe()
            .then(({ data }) => {
                if (!active) return
                const orders = Array.isArray(data?.orders) ? data.orders : []
                const seen = new Set()
                const picks = []
                for (const ord of orders) {
                    if (ord.status === 'cancelled') continue
                    for (const it of ord.items || []) {
                        const id = it.medicineId?._id || it.medicineId
                        if (!id || seen.has(String(id))) continue
                        seen.add(String(id))
                        picks.push({
                            _id: id,
                            name: it.medicineName || it.name,
                            price: it.price,
                            packType: it.packType || 'Strip',
                            imageUrl: it.medicineId?.imageUrl || it.imageUrl || '',
                            quantityMax: 99,
                        })
                        if (picks.length >= 8) break
                    }
                    if (picks.length >= 8) break
                }
                setReorderItems(picks)
            })
            .catch(() => {
                // ignore silently if profile fetch fails
            })
        return () => {
            active = false
        }
    }, [isAuthenticated])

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

    useEffect(() => {
        const onFocus = () => {
            storefrontAPI
                .getCatalog({ limit: 1 })
                .then(({ data }) => {
                    if (data?.store) setStore(data.store)
                })
                .catch(() => {})
        }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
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
            try {
                if (!sessionStorage.getItem('storefront_visited')) {
                    params.visit = '1'
                    sessionStorage.setItem('storefront_visited', '1')
                }
            } catch {
                // ignore
            }
            const { data } = await storefrontAPI.getCatalog(params)
            setStore(data?.store || null)
            setStockLastUpdated(data?.stockLastUpdated || '')
            if (data?.storeStats) setStoreStats(data.storeStats)
            if (data?.store?.pharmacyName) {
                document.title = `${data.store.pharmacyName} — Online Pharmacy`
            }
            setCategories(data?.categories || [])
            setProducts(data?.products || [])
            setTopDeals(data?.topDeals || [])
            setCategoryShelves(data?.categoryShelves || [])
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
        const shelfItems = categoryShelves.flatMap((s) => s.items || [])
        ;[...products, ...topDeals, ...shelfItems].forEach((p) => {
            const b = String(p.manufacturer || '').trim()
            if (b) set.add(b)
        })
        return Array.from(set)
    }, [products, topDeals, categoryShelves])

    const currency = store?.currency || 'INR'
    const isDefaultHome = !search && !activeCategory && filterMode === 'all' && page === 1

    const activeCoupons = store?.coupons?.length
        ? store.coupons
        : [
              { code: 'FIRST10', type: 'percent', value: 10, maxDiscount: 100, minOrder: 199 },
              { code: 'HEALTH50', type: 'flat', value: 50, maxDiscount: 50, minOrder: 399 },
          ]
    const primaryCoupon = activeCoupons[0]
    const freeThreshold = Number(store?.freeDeliveryThreshold ?? 499)
    const dynamicFaqs = [
        ...FAQS.slice(0, 3),
        {
            q: 'Which coupon codes are currently active?',
            a: `${activeCoupons
                .map(
                    (c) =>
                        `${c.code} (${c.type === 'percent' ? `${c.value}% OFF` : `${formatCurrency(c.value, currency)} OFF`}${
                            c.minOrder ? ` on ${formatCurrency(c.minOrder, currency)}+` : ''
                        })`
                )
                .join(', ')}. ${
                freeThreshold > 0
                    ? `Orders ${formatCurrency(freeThreshold, currency)}+ qualify for FREE Home Delivery.`
                    : 'All orders qualify for FREE Home Delivery.'
            }`,
        },
    ]

    const heroSlides = [
        {
            badge: 'Licensed E-Pharmacy • 100% Genuine Stock',
            title: store?.storeBannerTitle || 'Medicines, Health Essentials & Lab Tests — Delivered Fast',
            subtitle:
                store?.storeBannerSubtitle ||
                `Order directly from ${store?.pharmacyName || 'our pharmacy'}. Choose doorstep delivery or skip the queue with 30-min Click & Collect.`,
            gradient: 'from-teal-800 via-teal-700 to-emerald-600',
            image: '/images/hero-pharmacy-bg.jpg',
        },
        {
            badge: `Special Online Savings • Code: ${primaryCoupon.code}`,
            title: `Get ${primaryCoupon.type === 'percent' ? `${primaryCoupon.value}% OFF` : `${formatCurrency(primaryCoupon.value, currency)} OFF`} on Orders ${primaryCoupon.minOrder || 199}+ & Free Delivery at ${freeThreshold}+`,
            subtitle: `Use coupon code ${primaryCoupon.code} at checkout for instant savings on medicines & healthcare.`,
            gradient: 'from-slate-900 via-teal-900 to-teal-700',
            image: '/images/hero-offers-bg.jpg',
        },
        {
            badge: '30-Min Express Pickup • No Queue',
            title: 'Order Online, Pick Up Ready Medicines at Counter in 30 Mins',
            subtitle: 'Upload your doctor prescription photo and our pharmacist will pack and verify everything before you arrive.',
            gradient: 'from-emerald-800 via-teal-700 to-cyan-700',
            image: '/images/hero-pickup-bg.jpg',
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
                        <div className={`lg:col-span-7 rounded-2xl bg-gradient-to-br ${activeSlide.gradient} text-white p-3.5 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4 shadow-sm relative overflow-hidden transition-all duration-700`}>
                            {heroSlides.map((s, idx) => (
                                <img
                                    key={s.image}
                                    src={s.image}
                                    alt=""
                                    aria-hidden="true"
                                    className={`absolute inset-0 h-full w-full object-cover object-right pointer-events-none transition-all duration-700 ease-out ${
                                        idx === heroSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
                                    }`}
                                />
                            ))}
                            <div className="absolute inset-0 bg-gradient-to-r from-teal-950/90 via-teal-900/75 to-teal-900/20 pointer-events-none transition-opacity duration-700" />
                            <div key={heroSlide} className="relative z-10 transition-all duration-500">
                                <div className="space-y-1.5 sm:space-y-2 max-w-lg">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-xs px-2.5 py-0.5 text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-wider">
                                        <ShieldIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                        <span>{activeSlide.badge}</span>
                                    </span>
                                    <h1 className="text-base sm:text-2xl font-extrabold leading-tight drop-shadow-xs">
                                        {activeSlide.title}
                                    </h1>
                                    <p className="hidden sm:block text-sm text-teal-50/95">
                                        {activeSlide.subtitle}
                                    </p>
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
                                        freeThreshold > 0
                                            ? `Free delivery on orders above ${formatCurrency(freeThreshold, currency)}!`
                                            : 'Free home delivery on all orders!'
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
                        <div className="flex items-start sm:items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                    <span className="rounded-md bg-rose-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0">
                                        Best Value
                                    </span>
                                    <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">Top Deals &amp; Savings</h2>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">Maximum discount on popular essentials</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFilterMode('discount')}
                                className="btn-secondary py-1.5 px-2.5 sm:px-3 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50 whitespace-nowrap shrink-0"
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

                {/* 5. Pharmacist Help & Upload Prescription Banner */}
                {!search && !activeCategory && (
                    <section className="rounded-2xl bg-white border border-slate-200/90 text-slate-900 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden shadow-xs">
                        <img
                            src="/images/rx-banner-bg.jpg"
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 h-full w-full object-cover object-right saturate-150 pointer-events-none"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-white/95 via-white/90 to-white/75 sm:bg-gradient-to-r sm:from-white sm:via-white/85 sm:to-transparent pointer-events-none" />
                        <div className="flex items-start gap-3.5 max-w-2xl relative z-10">
                            <span className="hidden sm:flex h-12 w-12 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 items-center justify-center font-extrabold text-sm shrink-0">
                                Rx
                            </span>
                            <div className="space-y-1.5">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                                    Pharmacist Assistance &amp; Quick Rx Order
                                </p>
                                <h2 className="text-sm sm:text-base font-extrabold leading-snug text-slate-900">
                                    Need help reading a prescription or checking medicine availability?
                                </h2>
                                <p className="text-xs text-slate-600">
                                    Upload your prescription photo for quick packing or connect with our licensed pharmacist directly.
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    <span className="rounded-full bg-white/90 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                        ✓ Free Rx Reading
                                    </span>
                                    <span className="rounded-full bg-white/90 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                        ✓ 10-Min Callback
                                    </span>
                                    <span className="rounded-full bg-white/90 border border-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                        ✓ Same-Day Packing
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto shrink-0 relative z-10">
                            {store?.phone && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard?.writeText(store.phone)
                                        showToast(`Pharmacist Helpline ${store.phone} copied!`)
                                    }}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-semibold hover:border-teal-300 hover:bg-slate-50 transition shadow-2xs whitespace-nowrap"
                                    title="Click to copy helpline number"
                                >
                                    <PhoneIcon className="h-3.5 w-3.5 text-teal-700 shrink-0" />
                                    <span>Call {store.phone}</span>
                                </button>
                            )}
                            {store?.phone && (
                                <a
                                    href={`https://wa.me/${
                                        String(store.phone).replace(/\D/g, '').length === 10
                                            ? `91${String(store.phone).replace(/\D/g, '')}`
                                            : String(store.phone).replace(/\D/g, '')
                                    }?text=${encodeURIComponent(
                                        `Hi ${store?.pharmacyName || 'Pharmacy'}, I want to share my prescription / check medicine availability.`
                                    )}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold transition shadow-sm whitespace-nowrap"
                                >
                                    <span>WhatsApp Rx</span>
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={() => setRxOpen(true)}
                                className="btn-primary col-span-2 sm:col-span-1 justify-center py-2.5 px-4 text-xs shadow-sm whitespace-nowrap"
                            >
                                <UploadIcon className="h-4 w-4 shrink-0" />
                                <span>Upload Rx Now</span>
                            </button>
                        </div>
                    </section>
                )}

                {/* 5a. Quick Reorder Bar for Logged-In Customers */}
                {isDefaultHome && isAuthenticated && reorderItems.length > 0 && (
                    <section className="rounded-2xl bg-white border border-teal-200/80 p-3.5 space-y-2.5 shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="rounded-md bg-teal-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                                    Buy Again
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">Quick Reorder from Past Orders</h2>
                            </div>
                            <Link to="/account" className="text-[11px] font-semibold text-teal-700 hover:underline whitespace-nowrap shrink-0">
                                View Orders →
                            </Link>
                        </div>
                        <div className="flex overflow-x-auto snap-x snap-mandatory gap-2 pb-1 no-scrollbar">
                            {reorderItems.map((item) => {
                                const inCart = cart.find((c) => c._id === item._id)
                                return (
                                    <div
                                        key={item._id}
                                        className="min-w-[195px] max-w-[215px] snap-start rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 flex items-center justify-between gap-2 shrink-0"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                                            <p className="text-[11px] font-mono font-bold text-teal-700 mt-0.5">
                                                {formatCurrency(item.price, currency)}
                                            </p>
                                        </div>
                                        {inCart ? (
                                            <button
                                                type="button"
                                                onClick={() => setCartOpen(true)}
                                                className="px-2 py-1 rounded-lg bg-teal-50 border border-teal-300 text-teal-700 text-[10px] font-bold whitespace-nowrap shrink-0"
                                            >
                                                In Cart ({inCart.quantity})
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => addItem(item, 1)}
                                                className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold whitespace-nowrap shrink-0 transition"
                                            >
                                                + Reorder
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                )}

                {/* 5b. Paginated Medicine Catalog (Controlled Count per Page) */}
                <section id="catalog-section" className="space-y-3">
                    {isDefaultHome && store && (
                        <ComplianceCard store={store} stockLastUpdated={stockLastUpdated} compact />
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200/90 rounded-2xl px-3.5 py-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                {activeCategory ? activeCategory : search ? `Results for "${search}"` : 'All Medicines & Healthcare'}
                            </h2>
                            <span className="pill bg-teal-50 text-teal-700">{totalProducts} items</span>
                            {stockLastUpdated && (
                                <span className="pill bg-slate-100 text-slate-600 text-[10.5px] font-medium">
                                    Stock Last Updated:{' '}
                                    {new Date(stockLastUpdated).toLocaleString('en-IN', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}
                                </span>
                            )}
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

                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('grid')}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition whitespace-nowrap ${
                                        viewMode === 'grid'
                                            ? 'bg-white text-teal-700 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Grid View
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('list')}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition whitespace-nowrap ${
                                        viewMode === 'list'
                                            ? 'bg-white text-teal-700 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    FSDA Stock List
                                </button>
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
                        <div className="space-y-2.5">
                            {slowLoading && (
                                <div className="flex items-center justify-center gap-2 rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-[11px] font-semibold text-teal-800">
                                    <span className="h-2 w-2 rounded-full bg-teal-600 animate-ping" />
                                    <span>Connecting to pharmacy server (first load may take a few seconds)...</span>
                                </div>
                            )}
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                                {[...Array(12)].map((_, i) => (
                                    <div key={i} className="rounded-2xl bg-white border border-slate-200 p-2.5 space-y-2.5 animate-pulse">
                                        <div className="h-24 rounded-xl bg-slate-100" />
                                        <div className="space-y-1.5">
                                            <div className="h-3 w-4/5 rounded bg-slate-200" />
                                            <div className="h-2.5 w-3/5 rounded bg-slate-100" />
                                        </div>
                                        <div className="flex items-center justify-between pt-1">
                                            <div className="h-3.5 w-12 rounded bg-slate-200" />
                                            <div className="h-6 w-14 rounded-lg bg-teal-100" />
                                        </div>
                                    </div>
                                ))}
                            </div>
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
                            {viewMode === 'list' ? (
                                <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                                    {/* Mobile Stock List Cards */}
                                    <div className="md:hidden divide-y divide-slate-100">
                                        {products.map((med) => {
                                            const inStock = Number(med.quantity || 0) > 0
                                            const inCart = cart.find((c) => c._id === med._id)
                                            return (
                                                <div key={med._id} className="p-3 space-y-1.5">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <Link to={`/product/${med._id}`} className="text-xs font-bold text-slate-900 hover:text-teal-700">
                                                                {med.name}
                                                            </Link>
                                                            {med.genericSalt && (
                                                                <p className="text-[11px] text-slate-500 truncate">{med.genericSalt}</p>
                                                            )}
                                                        </div>
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                                inStock
                                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            }`}
                                                        >
                                                            {inStock ? `In Stock (${med.quantity})` : 'Out of Stock'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                                                        <span className="truncate">{med.packType || 'Pack'} • {med.manufacturer || 'Standard'}</span>
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            <span className="font-mono font-bold text-teal-700">
                                                                MRP {formatCurrency(med.mrp || med.price, currency)}
                                                            </span>
                                                            {inStock && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => addItem({ ...med, quantityMax: med.quantity }, 1)}
                                                                    className="px-2 py-0.5 rounded-md bg-teal-600 text-white text-[10px] font-bold"
                                                                >
                                                                    {inCart ? `In Cart (${inCart.quantity})` : '+ Add'}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                    {/* Desktop FSDA Stock Table */}
                                    <div className="hidden md:block overflow-x-auto">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                                                <tr>
                                                    <th className="py-2.5 px-3">Medicine Name</th>
                                                    <th className="py-2.5 px-3">Generic Salt / Composition</th>
                                                    <th className="py-2.5 px-3">Pack &amp; Manufacturer</th>
                                                    <th className="py-2.5 px-3 text-center">Available Status / Qty</th>
                                                    <th className="py-2.5 px-3 text-right">MRP</th>
                                                    <th className="py-2.5 px-3 text-right">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {products.map((med) => {
                                                    const inStock = Number(med.quantity || 0) > 0
                                                    const inCart = cart.find((c) => c._id === med._id)
                                                    return (
                                                        <tr key={med._id} className="hover:bg-slate-50/70">
                                                            <td className="py-2 px-3 font-semibold text-slate-900">
                                                                <Link to={`/product/${med._id}`} className="hover:text-teal-700">
                                                                    {med.name}
                                                                </Link>
                                                            </td>
                                                            <td className="py-2 px-3 text-slate-600 max-w-[220px] truncate">{med.genericSalt || '-'}</td>
                                                            <td className="py-2 px-3 text-slate-500">
                                                                {med.packType || 'Pack'} • {med.manufacturer || '-'}
                                                            </td>
                                                            <td className="py-2 px-3 text-center">
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                        inStock
                                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                                    }`}
                                                                >
                                                                    {inStock ? `In Stock (${med.quantity})` : 'Out of Stock'}
                                                                </span>
                                                            </td>
                                                            <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800">
                                                                {formatCurrency(med.mrp || med.price, currency)}
                                                            </td>
                                                            <td className="py-2 px-3 text-right">
                                                                <button
                                                                    type="button"
                                                                    disabled={!inStock}
                                                                    onClick={() => addItem({ ...med, quantityMax: med.quantity }, 1)}
                                                                    className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-semibold transition"
                                                                >
                                                                    {inCart ? `In Cart (${inCart.quantity})` : inStock ? '+ Add' : 'Unavailable'}
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                                    {products.map((med) => (
                                        <MedicineCard
                                            key={med._id}
                                            med={med}
                                            inCart={cart.find((c) => c._id === med._id)}
                                            saved={isWishlisted(med._id)}
                                            currency={currency}
                                            storePhone={store?.phone}
                                            pharmacyName={store?.pharmacyName}
                                            onToggleWishlist={toggleWishlist}
                                            onAdd={addItem}
                                            onUpdateQty={updateQty}
                                        />
                                    ))}
                                </div>
                            )}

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

                {/* 5b. Dynamic Category Medicine Shelves (Tata 1mg Style) */}
                {isDefaultHome && categoryShelves.length > 0 && (
                    <div className="space-y-4 sm:space-y-6">
                        {categoryShelves.map((shelf) => (
                            <section key={shelf.category} className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-sm sm:text-base font-bold text-slate-900">{shelf.category}</h2>
                                        <div className="h-0.5 w-14 bg-gradient-to-r from-teal-600 to-transparent rounded-full mt-0.5" />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveCategory(shelf.category)
                                            document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' })
                                        }}
                                        className="btn-secondary py-1 px-2.5 text-[11px] text-teal-700 border-teal-200 hover:bg-teal-50"
                                    >
                                        See all ›
                                    </button>
                                </div>
                                <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar sm:grid sm:grid-cols-3 lg:grid-cols-6">
                                    {shelf.items.map((med) => (
                                        <div key={med._id} className="min-w-[48%] sm:min-w-0 snap-start flex">
                                            <div className="w-full">
                                                <MedicineCard
                                                    med={med}
                                                    inCart={cart.find((c) => c._id === med._id)}
                                                    saved={isWishlisted(med._id)}
                                                    currency={currency}
                                                    storePhone={store?.phone}
                                                    pharmacyName={store?.pharmacyName}
                                                    onToggleWishlist={toggleWishlist}
                                                    onAdd={addItem}
                                                    onUpdateQty={updateQty}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                )}

                {/* 5c. 2-Card Dynamic Offer Strip (Tata 1mg Style) */}
                {isDefaultHome && (
                    <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 flex items-center justify-between gap-3 shadow-xs hover:border-teal-300 transition relative overflow-hidden">
                            <img
                                src="/images/offer-medicines-bg.jpg"
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 h-full w-full object-cover object-right saturate-150 pointer-events-none"
                            />
                            <div className="absolute inset-0 bg-gradient-to-b from-white/95 via-white/90 to-white/75 sm:bg-gradient-to-r sm:from-white sm:via-white/85 sm:to-transparent pointer-events-none" />
                            <div className="space-y-1 relative z-10">
                                <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider">
                                    Active Store Offer
                                </span>
                                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                                    {primaryCoupon.type === 'percent'
                                        ? `Flat ${primaryCoupon.value}% OFF`
                                        : `Save ${formatCurrency(primaryCoupon.value, currency)}`}{' '}
                                    {freeThreshold > 0 ? `+ Free Delivery ${formatCurrency(freeThreshold, currency)}+` : '+ Free Delivery'}
                                </h3>
                                <p className="text-[11px] text-slate-600">
                                    Tap to copy code <strong className="font-mono text-slate-900">{primaryCoupon.code}</strong> and apply in cart.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard?.writeText(primaryCoupon.code)
                                    showToast(`Coupon ${primaryCoupon.code} copied!`)
                                }}
                                className="shrink-0 relative z-10 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-3.5 py-2 text-xs font-extrabold font-mono shadow-xs transition active:scale-95"
                            >
                                {primaryCoupon.code}
                            </button>
                        </div>

                        {(() => {
                            const maxDealPct = topDeals.reduce((best, m) => {
                                const mrp = Number(m.mrp || 0)
                                const price = Number(m.price || 0)
                                const pct = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0
                                return Math.max(best, pct)
                            }, 0)
                            const minLabPrice = labTests.reduce(
                                (min, t) => (Number(t.price || 0) > 0 ? Math.min(min, Number(t.price)) : min),
                                Infinity
                            )
                            const showLabOffer = store?.labTestsEnabled && labTests.length > 0 && minLabPrice < Infinity
                            return (
                                <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 flex items-center justify-between gap-3 shadow-xs hover:border-indigo-300 transition relative overflow-hidden">
                                    <img
                                        src="/images/offer-lab-bg.jpg"
                                        alt=""
                                        aria-hidden="true"
                                        className="absolute inset-0 h-full w-full object-cover object-right saturate-150 pointer-events-none"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-b from-white/95 via-white/90 to-white/75 sm:bg-gradient-to-r sm:from-white sm:via-white/85 sm:to-transparent pointer-events-none" />
                                    <div className="space-y-1 relative z-10">
                                        <span className="inline-block rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider">
                                            {showLabOffer ? 'Diagnostics & Health' : 'Best Value Deals'}
                                        </span>
                                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                                            {showLabOffer
                                                ? `Book Lab Tests from ${formatCurrency(minLabPrice, currency)}`
                                                : `Up to ${maxDealPct || 20}% OFF on Top Medicines`}
                                        </h3>
                                        <p className="text-[11px] text-slate-600">
                                            {showLabOffer
                                                ? `${labTests.length} tests & full-body packages with home collection.`
                                                : 'Verified batches with maximum MRP savings.'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (showLabOffer) {
                                                document.getElementById('lab-tests-section')?.scrollIntoView({ behavior: 'smooth' })
                                            } else {
                                                setFilterMode('discount')
                                                document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' })
                                            }
                                        }}
                                        className="shrink-0 relative z-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs transition active:scale-95"
                                    >
                                        {showLabOffer ? 'Book Now →' : 'View Deals →'}
                                    </button>
                                </div>
                            )
                        })()}
                    </section>
                )}

                {/* 6. Featured Pharmaceutical Brands (Tata 1mg Style) */}
                {!search && !activeCategory && brands.length > 0 && (
                    <section className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm sm:text-base font-bold text-slate-900">Featured Brands</h2>
                                <div className="h-0.5 w-16 bg-gradient-to-r from-teal-600 to-transparent rounded-full mt-0.5" />
                            </div>
                            <button
                                type="button"
                                onClick={() => setBrandsModalOpen(true)}
                                className="btn-secondary py-1 px-2.5 text-[11px] text-teal-700 border-teal-200 hover:bg-teal-50"
                            >
                                See all ({brands.length}) ›
                            </button>
                        </div>
                        <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar sm:grid sm:grid-cols-4 lg:grid-cols-8">
                            {brands.slice(0, 8).map((brand, idx) => (
                                <button
                                    key={brand}
                                    type="button"
                                    onClick={() => {
                                        setSearch(brand)
                                        document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' })
                                    }}
                                    className="min-w-[28%] sm:min-w-0 snap-start rounded-2xl bg-white border border-slate-200/80 p-3 flex flex-col items-center justify-center gap-2 hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 transition-all"
                                >
                                    <BrandMedallion brand={brand} idx={idx} />
                                    <span className="text-[10.5px] sm:text-[11px] font-bold text-slate-800 text-center truncate w-full">
                                        {brand}
                                    </span>
                                </button>
                            ))}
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
                                    <div key={test._id} className="min-w-[78%] sm:min-w-0 snap-start surface-card p-3 flex items-center justify-between gap-2.5 hover:border-indigo-300 transition">
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <LabTestIllustration test={test} />
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <span className={`pill text-[9.5px] ${test.isCombo ? 'bg-indigo-50 text-indigo-700' : 'bg-sky-50 text-sky-700'}`}>
                                                        {test.isCombo ? 'Health Combo' : test.sampleType || 'Lab Test'}
                                                    </span>
                                                    <span className="pill text-[9px] bg-emerald-50 text-emerald-700">
                                                        {String(test.sampleType || '').toLowerCase().includes('vital') ? 'Walk-in' : 'Home / Walk-in'}
                                                    </span>
                                                    {test.turnaroundTime && (
                                                        <span className="text-[10px] text-slate-400">{test.turnaroundTime}</span>
                                                    )}
                                                </div>
                                                <p className="text-xs font-bold text-slate-900 truncate mt-1">{test.name}</p>
                                                {test.normalRange && (
                                                    <p className="text-[10px] text-slate-500 truncate">Ref: {test.normalRange}</p>
                                                )}
                                                <p className="font-mono text-xs font-bold text-teal-700 mt-0.5">
                                                    {formatCurrency(test.price, currency)}
                                                </p>
                                            </div>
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

                {/* 9. Mobile App Download Banner */}
                {!search && !activeCategory && <AppDownloadBanner store={store} />}

                {/* 10. How Ordering Works + FAQs */}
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
                                {dynamicFaqs.map((item, idx) => (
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

                {/* 11. Live Store Trust Stats Strip (Before Footer) */}
                {storeStats && (
                    <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                        {[
                            {
                                value: `${Number(storeStats.visitorsCount || 1).toLocaleString('en-IN')}+`,
                                label: 'Visitors',
                                bg: 'bg-emerald-50 text-emerald-700',
                                icon: (
                                    <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none">
                                        <circle cx="14" cy="13" r="5" fill="#10B981" />
                                        <path d="M5 29c0-5 4-8 9-8s9 3 9 8" fill="#A7F3D0" />
                                        <path d="M23 19l4-4 4 4M27 15v11" stroke="#047857" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                ),
                            },
                            {
                                value: `${Number(storeStats.medicinesCount || totalProducts || 0).toLocaleString('en-IN')}+`,
                                label: 'Medicines & Essentials',
                                bg: 'bg-sky-50 text-sky-700',
                                icon: (
                                    <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none">
                                        <rect x="7" y="10" width="22" height="16" rx="4" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.8" />
                                        <path d="M18 14v8M14 18h8" stroke="#0369A1" strokeWidth="2.4" strokeLinecap="round" />
                                    </svg>
                                ),
                            },
                            {
                                value: `${Number(storeStats.ordersServedCount || 0).toLocaleString('en-IN')}+`,
                                label: 'Orders Delivered',
                                bg: 'bg-indigo-50 text-indigo-700',
                                icon: (
                                    <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none">
                                        <rect x="9" y="11" width="18" height="18" rx="3" fill="#C7D2FE" stroke="#4F46E5" strokeWidth="1.8" />
                                        <path d="M14 11V9a4 4 0 0 1 8 0v2" stroke="#4338CA" strokeWidth="1.8" />
                                        <path d="M14 20l3 3 5-5" stroke="#4338CA" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                ),
                            },
                            {
                                value: `${Number(storeStats.customersCount || 0).toLocaleString('en-IN')}+`,
                                label: 'Happy Customers',
                                bg: 'bg-rose-50 text-rose-700',
                                icon: (
                                    <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none">
                                        <path d="M18 30s-9.5-5.8-11-12.5C5.7 11.8 10 8 14.3 9.2c1.8.5 3 1.8 3.7 3 .7-1.2 1.9-2.5 3.7-3C26 8 30.3 11.8 29 17.5 27.5 24.2 18 30 18 30Z" fill="#FECDD3" stroke="#E11D48" strokeWidth="1.8" />
                                    </svg>
                                ),
                            },
                        ].map((stat) => (
                            <div
                                key={stat.label}
                                className="surface-card px-3.5 py-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5"
                            >
                                <div className="min-w-0">
                                    <p className="text-base sm:text-xl font-extrabold text-slate-900 font-mono leading-tight">
                                        {stat.value}
                                    </p>
                                    <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                                        {stat.label}
                                    </p>
                                </div>
                                <span className={`h-10 w-10 sm:h-11 sm:w-11 rounded-xl ${stat.bg} flex items-center justify-center shrink-0`}>
                                    {stat.icon}
                                </span>
                            </div>
                        ))}
                    </section>
                )}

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

            {brandsModalOpen && (
                <div
                    onClick={() => setBrandsModalOpen(false)}
                    className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
                    >
                        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">All Featured Brands ({brands.length})</h3>
                                <p className="text-[11px] text-slate-500">Tap any manufacturer to view their products</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBrandsModalOpen(false)}
                                className="btn-secondary py-1 px-2.5 text-xs"
                            >
                                Close
                            </button>
                        </div>
                        <div className="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {brands.map((brand, idx) => (
                                <button
                                    key={brand}
                                    type="button"
                                    onClick={() => {
                                        setSearch(brand)
                                        setBrandsModalOpen(false)
                                        document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' })
                                    }}
                                    className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3 flex flex-col items-center justify-center gap-2 hover:bg-white hover:border-teal-300 hover:shadow-sm transition"
                                >
                                    <BrandMedallion brand={brand} idx={idx} />
                                    <span className="text-[11px] font-bold text-slate-800 text-center truncate w-full">
                                        {brand}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
