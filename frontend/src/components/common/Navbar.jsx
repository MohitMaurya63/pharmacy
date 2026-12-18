import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { reportAPI, resolveMediaUrl } from '../../services/api'

export default function Navbar({ onToggleSidebar }) {
    const { user } = useAuth()
    const { settings } = useSettings()
    const location = useLocation()
    const [bellOpen, setBellOpen] = useState(false)
    const [alerts, setAlerts] = useState({
        lowStockCount: 0,
        expiringCount: 0,
        expiredCount: 0,
        lowStockMedicines: [],
        expiringMedicines: [],
    })
    const bellRef = useRef(null)

    const loadAlerts = async () => {
        if (!user) return
        try {
            const { data } = await reportAPI.getDashboard()
            setAlerts({
                lowStockCount: data?.lowStockCount || 0,
                expiringCount: data?.expiringCount || 0,
                expiredCount: data?.expiredCount || 0,
                lowStockMedicines: data?.lowStockMedicines || [],
                expiringMedicines: data?.expiringMedicines || [],
            })
        } catch (err) {
            // Ignore transient alert fetch failures
        }
    }

    useEffect(() => {
        loadAlerts()
    }, [user, location.pathname])

    useEffect(() => {
        if (!bellOpen) return
        const handleOutside = (e) => {
            if (bellRef.current && !bellRef.current.contains(e.target)) {
                setBellOpen(false)
            }
        }
        const handleEsc = (e) => {
            if (e.key === 'Escape') setBellOpen(false)
        }
        document.addEventListener('mousedown', handleOutside)
        window.addEventListener('keydown', handleEsc)
        return () => {
            document.removeEventListener('mousedown', handleOutside)
            window.removeEventListener('keydown', handleEsc)
        }
    }, [bellOpen])

    const totalAlerts = alerts.lowStockCount + alerts.expiringCount + alerts.expiredCount

    const initials = (user?.name || 'U')
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()

    return (
        <header className="sticky top-0 z-30 h-12 border-b border-slate-200 bg-white">
            <div className="w-full h-full px-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <button
                        type="button"
                        onClick={onToggleSidebar}
                        className="lg:hidden h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0"
                        aria-label="Open menu"
                    >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                    </button>
                    <Link to="/" className="flex items-center gap-2 min-w-0">
                        {settings?.logoUrl ? (
                            <img
                                src={resolveMediaUrl(settings.logoUrl)}
                                alt={settings?.pharmacyName || 'Pharmacy Logo'}
                                className="h-7 w-7 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                            />
                        ) : (
                            <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
                                Rx
                            </span>
                        )}
                        <div className="min-w-0 hidden sm:flex items-center gap-2">
                            <p className="font-display text-sm font-bold text-slate-900 truncate">
                                {settings?.pharmacyName || 'Pharmacy POS'}
                            </p>
                            {settings?.gstin && (
                                <span className="hidden md:inline-block font-mono text-[11px] text-slate-400">
                                    • {settings.gstin}
                                </span>
                            )}
                        </div>
                    </Link>
                </div>

                {user && (
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('open-command-palette'))}
                            className="hidden sm:inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50/80 text-slate-500 hover:text-slate-800 hover:border-teal-300 text-xs transition"
                            title="Global Command Search (Ctrl+K)"
                        >
                            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <circle cx="11" cy="11" r="7" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M20 20l-3.5-3.5" />
                            </svg>
                            <span>Quick Jump...</span>
                            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-500">
                                Ctrl+K
                            </kbd>
                        </button>
                        <div ref={bellRef} className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    const next = !bellOpen
                                    setBellOpen(next)
                                    if (next) loadAlerts()
                                }}
                                className="relative h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 flex items-center justify-center transition"
                                aria-label="Inventory alerts"
                            >
                                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                                    />
                                </svg>
                                {totalAlerts > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                                        {totalAlerts > 99 ? '99+' : totalAlerts}
                                    </span>
                                )}
                            </button>

                            {bellOpen && (
                                <div className="absolute right-0 mt-2 w-72 sm:w-80 surface-card shadow-xl border border-slate-200 p-3 space-y-2.5 z-50">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                        <span className="text-xs font-bold text-slate-900">Inventory Alerts</span>
                                        <span className="pill text-[10px]">{totalAlerts} active</span>
                                    </div>

                                    <div className="grid grid-cols-3 gap-1.5 text-center">
                                        <Link
                                            to="/medicines?filter=lowStock"
                                            onClick={() => setBellOpen(false)}
                                            className="rounded-lg border border-amber-200 bg-amber-50/70 px-2 py-1.5 hover:bg-amber-100/70 transition"
                                        >
                                            <p className="font-mono text-sm font-bold text-amber-800">{alerts.lowStockCount}</p>
                                            <p className="text-[10px] font-semibold text-amber-700">Low Stock</p>
                                        </Link>
                                        <Link
                                            to="/medicines?filter=expiring"
                                            onClick={() => setBellOpen(false)}
                                            className="rounded-lg border border-sky-200 bg-sky-50/70 px-2 py-1.5 hover:bg-sky-100/70 transition"
                                        >
                                            <p className="font-mono text-sm font-bold text-sky-800">{alerts.expiringCount}</p>
                                            <p className="text-[10px] font-semibold text-sky-700">Expiring</p>
                                        </Link>
                                        <Link
                                            to="/medicines?filter=expired"
                                            onClick={() => setBellOpen(false)}
                                            className="rounded-lg border border-rose-200 bg-rose-50/70 px-2 py-1.5 hover:bg-rose-100/70 transition"
                                        >
                                            <p className="font-mono text-sm font-bold text-rose-800">{alerts.expiredCount}</p>
                                            <p className="text-[10px] font-semibold text-rose-700">Expired</p>
                                        </Link>
                                    </div>

                                    {(alerts.lowStockMedicines.length > 0 || alerts.expiringMedicines.length > 0) ? (
                                        <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pt-1">
                                            {alerts.lowStockMedicines.slice(0, 3).map((m) => (
                                                <Link
                                                    key={`low-${m._id}`}
                                                    to="/medicines?filter=lowStock"
                                                    onClick={() => setBellOpen(false)}
                                                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 text-xs"
                                                >
                                                    <span className="font-medium text-slate-800 truncate">{m.name}</span>
                                                    <span className="badge badge-warning shrink-0">Qty: {m.quantity}</span>
                                                </Link>
                                            ))}
                                            {alerts.expiringMedicines.slice(0, 3).map((m) => (
                                                <Link
                                                    key={`exp-${m._id}`}
                                                    to="/medicines?filter=expiring"
                                                    onClick={() => setBellOpen(false)}
                                                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 text-xs"
                                                >
                                                    <span className="font-medium text-slate-800 truncate">{m.name}</span>
                                                    <span className="badge badge-danger shrink-0">
                                                        Exp {new Date(m.expiryDate).toLocaleDateString()}
                                                    </span>
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-500 text-center py-2">
                                            All stock levels and expiry dates look healthy.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {location.pathname !== '/pos' && (
                            <Link to="/pos" className="hidden md:inline-flex btn-primary py-1 px-2.5 text-xs">
                                + POS Bill
                            </Link>
                        )}

                        <Link
                            to="/users"
                            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 hover:bg-slate-100 transition"
                        >
                            {user?.avatarUrl ? (
                                <img
                                    src={resolveMediaUrl(user.avatarUrl)}
                                    alt={user.name}
                                    className="h-6 w-6 rounded-md object-cover border border-slate-200 shrink-0"
                                />
                            ) : (
                                <span className="h-6 w-6 rounded-md bg-teal-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                                    {initials}
                                </span>
                            )}
                            <div className="hidden sm:flex items-center gap-1.5 leading-none">
                                <span className="text-xs font-semibold text-slate-800">{user.name}</span>
                                <span className="text-[11px] text-slate-400 capitalize">({user.role})</span>
                            </div>
                        </Link>
                    </div>
                )}
            </div>
        </header>
    )
}
