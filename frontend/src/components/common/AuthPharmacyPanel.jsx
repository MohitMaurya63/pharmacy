import React from 'react'
import { resolveMediaUrl } from '../../services/api'

const CAPABILITIES = [
    {
        title: 'FEFO Expiry Guard',
        desc: 'Nearest-expiry batches first',
        icon: (
            <svg className="w-4 h-4 text-teal-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
            </svg>
        ),
    },
    {
        title: 'Schedule H / H1 Rx',
        desc: 'Doctor & Rx register ready',
        icon: (
            <svg className="w-4 h-4 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
        ),
    },
    {
        title: 'Salt & Barcode POS',
        desc: 'Generic composition search',
        icon: (
            <svg className="w-4 h-4 text-cyan-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z" />
            </svg>
        ),
    },
    {
        title: 'GST & 80mm Receipts',
        desc: 'CGST/SGST & thermal print',
        icon: (
            <svg className="w-4 h-4 text-teal-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
        ),
    },
]

export default function AuthPharmacyPanel({ mode = 'login', settings }) {
    const pharmacyName = settings?.pharmacyName || 'Pharmacy POS'
    const opening = settings?.businessHours?.opening || '09:00'
    const closing = settings?.businessHours?.closing || '21:00'
    const publicStats = settings?.publicStats
    const topCategories = Array.isArray(publicStats?.topCategories) ? publicStats.topCategories.slice(0, 4) : []

    const headline =
        mode === 'register'
            ? 'Onboard your pharmacy team with secure, role-based access.'
            : mode === 'forgot'
                ? 'Recover your pharmacy workspace access safely in minutes.'
                : 'Dispense faster with FEFO stock, Rx compliance & GST billing.'

    const subtitle =
        mode === 'register'
            ? 'Set up pharmacist and counter staff accounts with salt search, expiry alerts, and live audit trails.'
            : mode === 'forgot'
                ? 'Verify your registered email with a 6-digit code or secure reset link to restore counter and admin access.'
                : 'Search by generic salt or barcode, enforce Schedule H1 records, and print GST-ready 80mm bills in seconds.'

    const metricValue = (val) => (typeof val === 'number' ? val.toLocaleString() : '—')

    return (
        <div className="hidden lg:flex relative overflow-hidden flex-col justify-between bg-gradient-to-br from-slate-950 via-teal-950 to-emerald-950 text-white p-7 xl:p-9">
            {/* Decorative clinical cross & radial glow background */}
            <div className="pointer-events-none absolute inset-0">
                <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-teal-500/15 blur-3xl" />
                <div className="absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />
                <svg className="absolute inset-0 w-full h-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                        <pattern id="pharma-cross-grid" width="56" height="56" patternUnits="userSpaceOnUse">
                            <path d="M26 18h4v8h8v4h-8v8h-4v-8h-8v-4h8v-8z" fill="currentColor" />
                            <circle cx="8" cy="8" r="1.2" fill="currentColor" />
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#pharma-cross-grid)" />
                </svg>
                {/* Subtle ECG heartbeat pulse & capsule watermark */}
                <svg
                    className="absolute bottom-14 right-6 w-72 h-24 text-teal-300/10"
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
            </div>

            {/* Top Brand Bar */}
            <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    {settings?.logoUrl ? (
                        <img
                            src={resolveMediaUrl(settings.logoUrl)}
                            alt={pharmacyName}
                            className="h-11 w-11 rounded-xl object-cover bg-white shadow-lg shadow-teal-500/25 shrink-0 border border-white/25"
                        />
                    ) : (
                        <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 shadow-lg shadow-teal-500/25 flex items-center justify-center shrink-0 border border-white/20">
                            <div className="flex flex-col items-center leading-none">
                                <span className="font-display text-base font-extrabold tracking-tight text-white">Rx</span>
                            </div>
                        </div>
                    )}
                    <div className="min-w-0">
                        <p className="font-display text-lg xl:text-xl font-bold truncate">{pharmacyName}</p>
                        <p className="text-xs text-teal-200/90 truncate">Medical Inventory & POS Platform</p>
                    </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-[11px] font-medium text-teal-100">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Open {opening}–{closing}
                    </span>
                    {settings?.gstin && (
                        <span className="text-[10px] font-mono text-teal-200/80">GSTIN: {settings.gstin}</span>
                    )}
                </div>
            </div>

            {/* Hero Copy & Live Store Snapshot */}
            <div className="relative z-10 space-y-5 my-auto py-4">
                <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-400/15 border border-teal-300/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-teal-200">
                        <svg className="w-3.5 h-3.5 text-emerald-300" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z" />
                        </svg>
                        Pharmacy Operations Suite
                    </span>
                    <h2 className="mt-3 font-display text-2xl xl:text-3xl font-bold leading-tight tracking-tight text-white">
                        {headline}
                    </h2>
                    <p className="mt-2 text-slate-300 max-w-lg text-xs xl:text-sm leading-relaxed">
                        {subtitle}
                    </p>
                </div>

                {/* Live Pharmacy Snapshot Glass Card */}
                <div className="rounded-2xl bg-white/[0.06] border border-white/10 backdrop-blur-md p-4 space-y-3 shadow-2xl shadow-black/20">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-200">
                            Live Store Snapshot
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 font-medium">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            Synced
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2">
                            <p className="text-[10px] text-slate-300">In-Stock Meds</p>
                            <p className="font-mono text-base xl:text-lg font-bold text-white mt-0.5">
                                {metricValue(publicStats?.inStockMedicines)}
                            </p>
                        </div>
                        <div className="rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2">
                            <p className="text-[10px] text-slate-300">Categories</p>
                            <p className="font-mono text-base xl:text-lg font-bold text-white mt-0.5">
                                {metricValue(publicStats?.totalCategories)}
                            </p>
                        </div>
                        <div className="rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2">
                            <p className="text-[10px] text-slate-300">Suppliers</p>
                            <p className="font-mono text-base xl:text-lg font-bold text-white mt-0.5">
                                {metricValue(publicStats?.activeSuppliers)}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        {CAPABILITIES.map((cap) => (
                            <div
                                key={cap.title}
                                className="flex items-start gap-2.5 rounded-xl bg-slate-900/40 border border-white/5 px-2.5 py-2"
                            >
                                <div className="mt-0.5 shrink-0 rounded-lg bg-white/10 p-1.5">{cap.icon}</div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-white truncate">{cap.title}</p>
                                    <p className="text-[10px] text-slate-300/90 truncate">{cap.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {topCategories.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                            <span className="text-[10px] text-slate-400 mr-1">Top shelves:</span>
                            {topCategories.map((cat) => (
                                <span
                                    key={cat.name}
                                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-teal-100"
                                >
                                    <span>{cat.name}</span>
                                    <span className="font-mono text-teal-300">· {cat.count}</span>
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Compliance & Contact Strip */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-teal-100/80">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="pill bg-white/10 border border-white/10 text-teal-100">Schedule H1 Ready</span>
                    <span className="pill bg-white/10 border border-white/10 text-teal-100">FEFO Tracked</span>
                    <span className="pill bg-white/10 border border-white/10 text-teal-100">GST Compliant</span>
                </div>
                {(settings?.phone || settings?.address) && (
                    <span className="truncate max-w-xs text-[11px] text-slate-300">
                        {settings?.phone ? `Tel: ${settings.phone}` : settings?.address}
                    </span>
                )}
            </div>
        </div>
    )
}
