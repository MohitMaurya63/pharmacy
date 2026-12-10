import React from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { resolveMediaUrl } from '../services/api'

const isStoreOpenNow = (opening = '09:00', closing = '21:00') => {
    const [openH, openM] = String(opening).split(':').map(Number)
    const [closeH, closeM] = String(closing).split(':').map(Number)
    if (Number.isNaN(openH) || Number.isNaN(closeH)) return null
    const now = new Date()
    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    const openMinutes = openH * 60 + (openM || 0)
    const closeMinutes = closeH * 60 + (closeM || 0)
    return currentMinutes >= openMinutes && currentMinutes <= closeMinutes
}

const CAPABILITIES = [
    {
        title: 'POS & Generic Salt Search',
        desc: 'Search by brand, generic salt composition, batch, or barcode with F2/F4/F8 counter shortcuts and park-bill support.',
        tag: 'Counter POS',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z" />
            </svg>
        ),
    },
    {
        title: 'FEFO Batch & Expiry Guard',
        desc: 'Nearest-expiry batches surface first on POS with Sell First badges, rack locations, and hard blocks on expired stock.',
        tag: 'FEFO Control',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
            </svg>
        ),
    },
    {
        title: 'Schedule H / H1 Drug Register',
        desc: 'Capture prescribing doctor and Rx numbers at checkout and export drug-inspector-ready Schedule H1/X logs anytime.',
        tag: 'Rx Compliance',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
        ),
    },
    {
        title: 'Flexible GST & 80mm Receipts',
        desc: 'Switch between Exclusive or MRP-Inclusive GST modes, auto-split CGST/SGST, and print 80mm thermal or PDF bills.',
        tag: 'GST & Print',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
        ),
    },
    {
        title: 'Suppliers & 1-Click PO Receive',
        desc: 'Raise multi-item distributor purchase orders and update batch quantities, purchase rates, and expiry in a single click.',
        tag: 'Procurement',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h11v10H3V7zm11 3h4l3 3v4h-7v-7zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z" />
            </svg>
        ),
    },
    {
        title: 'Profit Margins & JSON Backups',
        desc: 'Monitor item-wise margins, COGS analytics, partial sales returns, role permissions, and 1-click full database backups.',
        tag: 'Analytics',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
            </svg>
        ),
    },
]

const WORKFLOW_STEPS = [
    {
        step: '01',
        title: 'Procure & Stock Batches',
        desc: 'Log supplier POs with batch numbers, rack locations, salt composition, and expiry dates in one click.',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
            </svg>
        ),
    },
    {
        step: '02',
        title: 'Dispense & Bill (FEFO)',
        desc: 'Scan barcodes or search by salt, sell nearest-expiry stock first, record Rx details, and print 80mm/PDF receipts.',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 5h12m-8 3a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z" />
            </svg>
        ),
    },
    {
        step: '03',
        title: 'Audit, GST & Grow',
        desc: 'Review item-wise profit margins, GST slab summaries, Schedule H1 registers, and export compliance reports.',
        icon: (
            <svg className="w-4 h-4 text-teal-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
        ),
    },
]

export default function Landing() {
    const { user } = useAuth()
    const { settings } = useSettings()

    const pharmacyName = settings?.pharmacyName || 'Pharmacy POS'
    const opening = settings?.businessHours?.opening || '09:00'
    const closing = settings?.businessHours?.closing || '21:00'
    const openNow = isStoreOpenNow(opening, closing)
    const stats = settings?.publicStats || {}
    const topCategories = Array.isArray(stats.topCategories) ? stats.topCategories : []
    const maxCatCount = topCategories.reduce((max, c) => Math.max(max, Number(c.count || 0)), 1)
    const year = new Date().getFullYear()
    const gstModeLabel = settings?.gstMode === 'inclusive' ? 'MRP Incl.' : 'Excl.'

    return (
        <div className="min-h-screen flex flex-col bg-slate-50/70">
            {/* Sticky Public Header */}
            <header className="sticky top-0 z-30 h-12 border-b border-slate-200 bg-white/95 backdrop-blur">
                <div className="container h-full flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Link to="/" className="flex items-center gap-2 min-w-0">
                            {settings?.logoUrl ? (
                                <img
                                    src={resolveMediaUrl(settings.logoUrl)}
                                    alt={pharmacyName}
                                    className="h-7 w-7 rounded-lg object-cover border border-slate-200 bg-white shadow-sm shrink-0"
                                />
                            ) : (
                                <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center font-display font-bold text-xs shadow-sm shrink-0">
                                    Rx
                                </span>
                            )}
                            <span className="font-display text-sm font-bold text-slate-900 truncate">
                                {pharmacyName}
                            </span>
                        </Link>
                        {openNow !== null && (
                            <span
                                className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                    openNow
                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                                }`}
                            >
                                <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                        openNow ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                                    }`}
                                />
                                {openNow ? 'Open Now' : 'Closed'}
                            </span>
                        )}
                    </div>

                    <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-slate-600">
                        <a href="#features" className="hover:text-teal-700 transition">Features</a>
                        <a href="#departments" className="hover:text-teal-700 transition">Departments</a>
                        <a href="#workflow" className="hover:text-teal-700 transition">Workflow</a>
                        <a href="#contact" className="hover:text-teal-700 transition">Contact</a>
                    </nav>

                    <div className="flex items-center gap-2 shrink-0">
                        {user ? (
                            <Link to="/" className="btn-primary py-1 px-3">
                                Open Dashboard →
                            </Link>
                        ) : (
                            <>
                                <Link to="/login" className="btn-secondary py-1 px-2.5">
                                    Sign In
                                </Link>
                                <Link to="/register" className="btn-primary py-1 px-3">
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main className="flex-1">
                {/* Clinical Hero Band */}
                <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-teal-50/75 via-white to-emerald-50/40">
                    <div className="pointer-events-none absolute inset-0 opacity-[0.04]">
                        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                            <defs>
                                <pattern id="landing-rx-cross" width="60" height="60" patternUnits="userSpaceOnUse">
                                    <path d="M28 20h4v8h8v4h-8v8h-4v-8h-8v-4h8v-8z" fill="#0f766e" />
                                </pattern>
                            </defs>
                            <rect width="100%" height="100%" fill="url(#landing-rx-cross)" />
                        </svg>
                    </div>

                    <div className="container relative py-5 sm:py-6">
                        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] gap-4 items-center">
                            <div className="space-y-2.5">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                                    <svg className="w-3 h-3 text-teal-600" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z" />
                                    </svg>
                                    Pharmacy Operations • FEFO & Schedule H1 Ready
                                </span>

                                <h1 className="section-title text-2xl sm:text-3xl lg:text-[34px] text-slate-900 leading-tight">
                                    Smart Pharmacy Dispensing, Batch Inventory & GST Billing
                                </h1>

                                <p className="text-xs sm:text-sm text-slate-600 max-w-xl leading-relaxed">
                                    Search medicines by generic salt or barcode, prioritize nearest-expiry batches with FEFO,
                                    maintain Schedule H1 registers, and print GST-compliant 80mm bills from one clinical workspace.
                                </p>

                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                    {user ? (
                                        <Link to="/" className="btn-primary py-2 px-4">
                                            Go to Dashboard →
                                        </Link>
                                    ) : (
                                        <>
                                            <Link to="/login" className="btn-primary py-2 px-4 shadow-sm shadow-teal-600/20">
                                                Sign In to Workspace →
                                            </Link>
                                            <Link to="/register" className="btn-secondary py-2 px-4">
                                                Create Staff Account
                                            </Link>
                                        </>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    <span className="pill bg-white border border-slate-200 text-slate-700 text-[10px]">FEFO Sorting</span>
                                    <span className="pill bg-white border border-slate-200 text-slate-700 text-[10px]">Salt Search</span>
                                    <span className="pill bg-white border border-slate-200 text-slate-700 text-[10px]">GST {gstModeLabel}</span>
                                    <span className="pill bg-white border border-slate-200 text-slate-700 text-[10px]">80mm Thermal Print</span>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-slate-200/80 text-[11px] text-slate-500">
                                    <span>
                                        Currency: <strong className="font-mono text-slate-800">{settings?.currency || 'INR'}</strong>
                                    </span>
                                    <span>
                                        Default GST: <strong className="font-mono text-slate-800">{settings?.defaultGSTRate ?? 18}% ({gstModeLabel})</strong>
                                    </span>
                                    <span>
                                        Hours: <strong className="font-mono text-slate-800">{opening}–{closing}</strong>
                                    </span>
                                    {settings?.gstin && (
                                        <span>
                                            GSTIN: <strong className="font-mono text-slate-800">{settings.gstin}</strong>
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Live Store Snapshot Card */}
                            <div className="relative overflow-hidden rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-slate-950 via-teal-950 to-emerald-950 text-white shadow-xl shadow-slate-900/10 border border-teal-900/40">
                                <svg
                                    className="pointer-events-none absolute -bottom-2 right-2 w-56 h-20 text-teal-300/10"
                                    viewBox="0 0 300 90"
                                    fill="none"
                                >
                                    <path
                                        d="M0 52 H65 L82 22 L98 76 L116 14 L132 66 L146 52 H215 C228 52 238 40 250 40 C262 40 272 52 285 52 H300"
                                        stroke="currentColor"
                                        strokeWidth="2.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>

                                <div className="relative flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                                            Live Dispensary Snapshot
                                        </p>
                                        <p className="font-display text-base font-bold truncate mt-0.5">{pharmacyName}</p>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shrink-0">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        Real-Time
                                    </span>
                                </div>

                                <div className="relative grid grid-cols-2 gap-2 mt-3">
                                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5">
                                        <p className="text-[10px] text-slate-300">In-Stock Medicines</p>
                                        <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                                            {stats.inStockMedicines ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5">
                                        <p className="text-[10px] text-slate-300">Drug Categories</p>
                                        <p className="font-mono tabular-nums text-xl font-bold text-teal-300 mt-0.5">
                                            {stats.totalCategories ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5">
                                        <p className="text-[10px] text-slate-300">Active Suppliers</p>
                                        <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                                            {stats.activeSuppliers ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5">
                                        <p className="text-[10px] text-slate-300">Expiry Alert Window</p>
                                        <p className="font-mono tabular-nums text-xl font-bold text-emerald-300 mt-0.5">
                                            {settings?.expiryAlertDays ?? 30}d
                                        </p>
                                    </div>
                                </div>

                                <div className="relative mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                                    <span>F2 Salt/Barcode • F4 Hold • F8 Checkout</span>
                                    <span className="font-mono text-teal-300 font-semibold">Schedule H1 Ready</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Unified Compact Content Sections */}
                <div className="container py-4 space-y-3.5">
                    {/* Core Capabilities */}
                    <section id="features" className="space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
                            <div>
                                <p className="field-label text-teal-700">Pharmacy Capabilities</p>
                                <h2 className="section-title text-lg sm:text-xl text-slate-900">
                                    Built for Daily Dispensary & Counter Operations
                                </h2>
                            </div>
                            <span className="text-[11px] text-slate-500">POS, batch control, Rx compliance & reports</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {CAPABILITIES.map((cap) => (
                                <div
                                    key={cap.title}
                                    className="surface-card p-3.5 space-y-1.5 hover:border-teal-300 transition"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="h-7 w-7 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
                                            {cap.icon}
                                        </span>
                                        <span className="pill bg-teal-50 text-teal-700 text-[10px]">{cap.tag}</span>
                                    </div>
                                    <h3 className="font-display text-sm font-bold text-slate-900">{cap.title}</h3>
                                    <p className="text-xs text-slate-600 leading-relaxed">{cap.desc}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Live Pharmacy Departments */}
                    <section id="departments" className="surface-card p-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-3">
                            <div>
                                <p className="field-label text-teal-700">Live Catalog Shelves</p>
                                <h2 className="section-title text-lg sm:text-xl text-slate-900">
                                    Available Medicine Departments
                                </h2>
                            </div>
                            <span className="pill font-mono text-[11px]">{stats.totalCategories ?? 0} active categories</span>
                        </div>

                        {topCategories.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                                Medicine departments will appear here automatically as inventory is added.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {topCategories.map((cat) => {
                                    const pct = Math.max(12, Math.round((Number(cat.count || 0) / maxCatCount) * 100))
                                    return (
                                        <div
                                            key={cat.name}
                                            className="rounded-lg border border-slate-200/80 bg-slate-50/60 px-3 py-2.5 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="h-5 w-5 rounded bg-teal-100/80 text-teal-700 flex items-center justify-center shrink-0">
                                                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                                                            <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z" />
                                                        </svg>
                                                    </span>
                                                    <span className="font-semibold text-xs sm:text-sm text-slate-800 truncate">
                                                        {cat.name}
                                                    </span>
                                                </div>
                                                <span className="pill bg-teal-50 text-teal-800 font-mono text-[10px] shrink-0">
                                                    {cat.count} SKUs
                                                </span>
                                            </div>
                                            <div className="h-1 w-full rounded-full bg-slate-200/80 overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-teal-500"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {/* 3-Step Dispensary Workflow */}
                    <section id="workflow" className="space-y-2">
                        <div>
                            <p className="field-label text-teal-700">Dispensary Workflow</p>
                            <h2 className="section-title text-lg sm:text-xl text-slate-900">
                                Simple 3-Step Pharmacy Flow
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            {WORKFLOW_STEPS.map((item) => (
                                <div key={item.step} className="surface-card p-3.5 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-xs font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                                            Step {item.step}
                                        </span>
                                        <span className="h-7 w-7 rounded-lg bg-slate-100 flex items-center justify-center">
                                            {item.icon}
                                        </span>
                                    </div>
                                    <h3 className="font-display text-sm font-bold text-slate-900">{item.title}</h3>
                                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Store Contact & Launch Banner */}
                    <section id="contact" className="surface-card p-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] gap-4 items-center">
                        <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="field-label text-teal-700">Store Information</p>
                                {settings?.gstin && (
                                    <span className="pill font-mono text-[10px]">GSTIN: {settings.gstin}</span>
                                )}
                            </div>
                            <h2 className="section-title text-lg sm:text-xl text-slate-900">
                                {pharmacyName}
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 pt-0.5">
                                <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Address</p>
                                    <p className="font-medium text-slate-800 mt-0.5">
                                        {settings?.address || 'Configured in Store Settings'}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Business Hours</p>
                                    <p className="font-mono font-medium text-slate-800 mt-0.5">
                                        {opening} – {closing}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Phone</p>
                                    <p className="font-mono font-medium text-slate-800 mt-0.5">
                                        {settings?.phone || '-'}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400">Email</p>
                                    <p className="font-medium text-slate-800 mt-0.5 truncate">
                                        {settings?.email || '-'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl bg-gradient-to-br from-slate-900 via-teal-950 to-emerald-950 text-white p-4 space-y-2.5">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                Counter & Admin Access
                            </span>
                            <h3 className="font-display text-base sm:text-lg font-bold">
                                Ready to access the pharmacy workspace?
                            </h3>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                Sign in with your pharmacist or admin credentials to start billing and managing batches.
                            </p>
                            <div className="flex flex-wrap gap-2 pt-0.5">
                                {user ? (
                                    <Link to="/" className="btn-primary text-xs py-2 px-4">
                                        Open Dashboard →
                                    </Link>
                                ) : (
                                    <>
                                        <Link to="/login" className="btn-primary text-xs py-2 px-4">
                                            Sign In
                                        </Link>
                                        <Link
                                            to="/register"
                                            className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition"
                                        >
                                            Register Staff
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>
                </div>
            </main>

            {/* Public Footer */}
            <footer className="relative overflow-hidden bg-slate-950 text-slate-300">
                <div className="h-0.5 w-full bg-gradient-to-r from-teal-500 via-emerald-500 to-cyan-500" />

                <div className="container py-7">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)_minmax(0,0.9fr)_minmax(0,1.15fr)] gap-6">
                        {/* Col 1: Brand & Pharmacy Identity */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2.5">
                                <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white flex items-center justify-center font-display font-extrabold text-sm shadow-lg shadow-teal-500/20 shrink-0">
                                    Rx
                                </span>
                                <div className="min-w-0">
                                    <p className="font-display text-base font-bold text-white truncate">
                                        {pharmacyName}
                                    </p>
                                    <p className="text-[11px] text-teal-300/90">Medical Inventory & POS Platform</p>
                                </div>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                                Clinical dispensary management with FEFO batch control, generic salt lookup, Schedule H1 compliance, and GST-ready billing.
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {openNow !== null && (
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                            openNow
                                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                                                : 'bg-white/5 text-slate-300 border-white/10'
                                        }`}
                                    >
                                        <span
                                            className={`h-1.5 w-1.5 rounded-full ${
                                                openNow ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                                            }`}
                                        />
                                        {openNow ? 'Open Now' : 'Closed'}
                                    </span>
                                )}
                                {settings?.gstin && (
                                    <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-teal-200">
                                        GSTIN: {settings.gstin}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Col 2: Quick Navigation */}
                        <div className="space-y-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                                Navigation
                            </p>
                            <ul className="space-y-1.5 text-xs">
                                <li>
                                    <a href="#features" className="text-slate-400 hover:text-white transition">
                                        Capabilities
                                    </a>
                                </li>
                                <li>
                                    <a href="#departments" className="text-slate-400 hover:text-white transition">
                                        Medicine Departments
                                    </a>
                                </li>
                                <li>
                                    <a href="#workflow" className="text-slate-400 hover:text-white transition">
                                        Dispensary Workflow
                                    </a>
                                </li>
                                <li>
                                    <a href="#contact" className="text-slate-400 hover:text-white transition">
                                        Store Contact
                                    </a>
                                </li>
                            </ul>
                        </div>

                        {/* Col 3: Staff & Portal Access */}
                        <div className="space-y-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                                Staff Portal
                            </p>
                            <ul className="space-y-1.5 text-xs">
                                {user ? (
                                    <li>
                                        <Link to="/" className="text-slate-300 hover:text-teal-300 font-semibold transition">
                                            Open Dashboard →
                                        </Link>
                                    </li>
                                ) : (
                                    <>
                                        <li>
                                            <Link to="/login" className="text-slate-400 hover:text-white transition">
                                                Sign In
                                            </Link>
                                        </li>
                                        <li>
                                            <Link to="/register" className="text-slate-400 hover:text-white transition">
                                                Register Staff
                                            </Link>
                                        </li>
                                        <li>
                                            <Link to="/forgot-password" className="text-slate-400 hover:text-white transition">
                                                Forgot Password
                                            </Link>
                                        </li>
                                    </>
                                )}
                            </ul>
                            <div className="flex flex-wrap gap-1 pt-1">
                                <span className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-teal-200">
                                    Schedule H1
                                </span>
                                <span className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-teal-200">
                                    FEFO
                                </span>
                                <span className="rounded-md bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-teal-200">
                                    GST Ready
                                </span>
                            </div>
                        </div>

                        {/* Col 4: Dispensary Contact & Hours */}
                        <div className="space-y-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                                Dispensary & Hours
                            </p>
                            <div className="space-y-2 text-xs text-slate-400">
                                <div className="flex items-start gap-2">
                                    <svg className="w-3.5 h-3.5 text-teal-400 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    <span>{settings?.address || 'Configured in Store Settings'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <svg className="w-3.5 h-3.5 text-teal-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <span className="font-mono text-slate-200">{opening} – {closing}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <svg className="w-3.5 h-3.5 text-teal-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                    <span className="font-mono text-slate-200">{settings?.phone || '-'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <svg className="w-3.5 h-3.5 text-teal-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                    <span className="truncate">{settings?.email || '-'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="border-t border-white/10">
                    <div className="container py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
                        <p>© {year} {pharmacyName}. All rights reserved.</p>
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono text-slate-300">
                                {settings?.currency || 'INR'} • GST {settings?.defaultGSTRate ?? 18}% ({gstModeLabel})
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                Dispensary Online
                            </span>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    )
}
