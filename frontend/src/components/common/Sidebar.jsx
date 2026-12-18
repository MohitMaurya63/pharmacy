import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { useUI } from '../../context/UIContext'
import { storefrontAPI } from '../../services/api'

const playOrderChime = () => {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext
        if (!AudioCtx) return
        const ctx = new AudioCtx()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(880, ctx.currentTime)
        osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14)
        gain.gain.setValueAtTime(0.08, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.36)
    } catch {
        // ignore audio autoplay restriction
    }
}

const Icon = {
    dashboard: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-8h8V3h-8v10z" />
        </svg>
    ),
    pos: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h18M7 3v4m10-4v4M5 11h4v4H5v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4zM5 17h4v4H5v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4z" />
        </svg>
    ),
    sales: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l2 2 4-4m-6-8h8a2 2 0 012 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 012-2z" />
        </svg>
    ),
    lab: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 3h6m-5 0v5.5L5.2 17.4A2 2 0 007 20h10a2 2 0 001.8-2.6L14 8.5V3" />
        </svg>
    ),
    medicines: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h12v6H6z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 9h16v12H4z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 12v6M9 15h6" />
        </svg>
    ),
    categories: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
        </svg>
    ),
    purchases: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4h16v4H4zM4 10h16v10H4z" />
        </svg>
    ),
    suppliers: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14" />
        </svg>
    ),
    customers: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 14a4 4 0 10-8 0" />
            <circle cx="12" cy="7" r="3" strokeLinecap="round" strokeLinejoin="round" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 20H4" />
        </svg>
    ),
    reports: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 19V5m4 14V9m4 10v-6m4 6V7m4 12V11" />
        </svg>
    ),
    expenses: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18m5-14H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H7" />
        </svg>
    ),
    users: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-4-4h-1m-4 6H2v-2a4 4 0 014-4h7a4 4 0 014 4v2zm-6-10a4 4 0 11-8 0 4 4 0 018 0zm8 1a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
    ),
    settings: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6a6 6 0 100 12 6 6 0 000-12zm9 6h-3m-12 0H3m15.364-4.243l-2.121 2.121M8.757 15.364l-2.121 2.121m0-12.728l2.121 2.121m8.486 8.486l2.121 2.121" />
        </svg>
    ),
    logout: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1" />
        </svg>
    ),
}

const MENU_GROUPS = [
    {
        title: 'Operations',
        items: [
            { path: '/', label: 'Dashboard', icon: Icon.dashboard, roles: ['admin', 'staff'] },
            { path: '/pos', label: 'POS Billing', icon: Icon.pos, roles: ['admin', 'staff'] },
            { path: '/sales', label: 'Sales & Invoices', icon: Icon.sales, roles: ['admin', 'staff'] },
            { path: '/online-orders', label: 'Online Orders', icon: Icon.sales, roles: ['admin', 'staff'], requiresOnlineStoreEnabled: true },
            { path: '/lab-tests', label: 'Lab & Checkups', icon: Icon.lab, roles: ['admin', 'staff'], requiresLabEnabled: true },
        ],
    },
    {
        title: 'Inventory',
        items: [
            { path: '/medicines', label: 'Medicines', icon: Icon.medicines, roles: ['admin', 'staff'] },
            { path: '/categories', label: 'Categories', icon: Icon.categories, roles: ['admin', 'staff'] },
            { path: '/purchases', label: 'Purchases', icon: Icon.purchases, roles: ['admin'] },
            { path: '/suppliers', label: 'Suppliers', icon: Icon.suppliers, roles: ['admin'] },
            { path: '/reports?tab=batches', label: 'Batch & Expiry', icon: Icon.lab, roles: ['admin', 'staff'] },
            { path: '/reports?tab=movements', label: 'Stock Ledger', icon: Icon.reports, roles: ['admin', 'staff'] },
        ],
    },
    {
        title: 'Management',
        items: [
            { path: '/customers', label: 'Customers', icon: Icon.customers, roles: ['admin', 'staff'] },
            { path: '/reports?tab=expenses', label: 'Expenses', icon: Icon.expenses, roles: ['admin'] },
            { path: '/reports', label: 'Reports', icon: Icon.reports, roles: ['admin', 'staff'] },
            { path: '/users', label: 'Staff & Profile', icon: Icon.users, roles: ['admin', 'staff'] },
            { path: '/settings', label: 'Settings', icon: Icon.settings, roles: ['admin'] },
        ],
    },
]

export default function Sidebar({ collapsed, mobileOpen, onClose, onToggleCollapse }) {
    const { user, logout } = useAuth()
    const { settings } = useSettings()
    const { toast } = useUI()
    const location = useLocation()
    const navigate = useNavigate()
    const [pendingOnlineCount, setPendingOnlineCount] = useState(0)
    const prevCountRef = useRef(null)

    useEffect(() => {
        if (!user || !settings?.onlineStoreEnabled) {
            setPendingOnlineCount(0)
            prevCountRef.current = null
            return undefined
        }
        let cancelled = false
        const fetchPending = async () => {
            try {
                const { data } = await storefrontAPI.getOrders({ status: 'pending' })
                const count = Number(data?.summary?.pending ?? data?.data?.length ?? 0)
                if (cancelled) return
                if (prevCountRef.current !== null && count > prevCountRef.current) {
                    playOrderChime()
                    toast.info(`New online order received! (${count} pending)`)
                }
                prevCountRef.current = count
                setPendingOnlineCount(count)
            } catch {
                // ignore background poll error
            }
        }
        fetchPending()
        const timer = setInterval(fetchPending, 20000)
        return () => {
            cancelled = true
            clearInterval(timer)
        }
    }, [user, settings?.onlineStoreEnabled])

    const handleLogout = () => {
        onClose?.()
        logout()
        navigate('/login')
    }

    const isActive = (path) => {
        const isExpensesRoute = location.pathname === '/reports' && location.search.includes('tab=expenses')
        const isBatchesRoute = location.pathname === '/reports' && location.search.includes('tab=batches')
        const isMovementsRoute = location.pathname === '/reports' && location.search.includes('tab=movements')
        const matched =
            path === '/reports?tab=expenses'
                ? isExpensesRoute
                : path === '/reports?tab=batches'
                    ? isBatchesRoute
                    : path === '/reports?tab=movements'
                        ? isMovementsRoute
                        : path === '/reports'
                            ? location.pathname === '/reports' && !isExpensesRoute && !isBatchesRoute && !isMovementsRoute
                            : location.pathname === path
        return matched
            ? 'bg-teal-50 text-teal-800 font-semibold ring-1 ring-teal-200/80'
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
    }

    const visibleGroups = MENU_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
            (item) =>
                item.roles.includes(user?.role) &&
                (!item.requiresLabEnabled || Boolean(settings?.labTestsEnabled)) &&
                (!item.requiresOnlineStoreEnabled || Boolean(settings?.onlineStoreEnabled))
        ),
    })).filter((group) => group.items.length > 0)

    const opening = settings?.businessHours?.opening || '09:00'
    const closing = settings?.businessHours?.closing || '21:00'

    return (
        <>
            {mobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
                    onClick={onClose}
                />
            )}
            <aside
                className={`fixed z-50 inset-y-0 left-0 flex flex-col bg-white border-r border-slate-200 transition-all duration-200 lg:top-12 lg:h-[calc(100vh-3rem)] ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                    } ${collapsed ? 'w-16' : 'w-52'}`}
            >
                <div
                    className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'
                        } px-3 py-2 border-b border-slate-100 shrink-0`}
                >
                    {!collapsed && (
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            Menu
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={onToggleCollapse}
                        className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-teal-700 hover:border-teal-300 transition"
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    >
                        {collapsed ? (
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l6 7-6 7" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-6 7 6 7" />
                            </svg>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="lg:hidden h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:text-slate-900"
                        aria-label="Close menu"
                    >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2 space-y-2">
                    {visibleGroups.map((group) => (
                        <div key={group.title} className="space-y-0.5">
                            {!collapsed && (
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2.5 pt-1 pb-0.5">
                                    {group.title}
                                </p>
                            )}
                            {group.items.map((item) => (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] whitespace-nowrap transition ${collapsed ? 'justify-center px-0' : ''
                                        } ${isActive(item.path)}`}
                                    title={collapsed ? item.label : undefined}
                                    onClick={onClose}
                                >
                                    {item.icon}
                                    {!collapsed && (
                                        <span className="flex-1 flex items-center justify-between gap-1.5 min-w-0">
                                            <span className="truncate">{item.label}</span>
                                            {item.path === '/online-orders' && pendingOnlineCount > 0 && (
                                                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono leading-none animate-pulse">
                                                    {pendingOnlineCount}
                                                </span>
                                            )}
                                        </span>
                                    )}
                                </Link>
                            ))}
                        </div>
                    ))}
                </nav>

                <div className="px-2 py-1.5 border-t border-slate-100 space-y-1.5 bg-slate-50/70 shrink-0">
                    <button
                        type="button"
                        onClick={handleLogout}
                        title={collapsed ? 'Logout' : undefined}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition w-full ${
                            collapsed ? 'justify-center px-0' : ''
                        }`}
                    >
                        {Icon.logout}
                        {!collapsed && <span>Logout</span>}
                    </button>

                    {collapsed ? (
                        <div
                            className="flex items-center justify-center py-1"
                            title={`Hours: ${opening} - ${closing} | ${settings?.currency || 'INR'}`}
                        >
                            <span className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
                        </div>
                    ) : (
                        <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                                <span className="truncate font-mono">
                                    {opening}–{closing}
                                </span>
                            </div>
                            <span className="font-mono font-semibold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                                {settings?.currency || 'INR'}
                            </span>
                        </div>
                    )}
                </div>
            </aside>
        </>
    )
}
