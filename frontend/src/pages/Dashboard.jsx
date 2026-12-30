import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { purchaseAPI, reportAPI, saleAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { PageSkeleton } from '../components/common/Skeleton'
import {
    InteractiveAreaChart,
    InteractiveDonutChart,
    CategoryStackedBento,
} from '../components/reports/ReportCharts'

const PAYMENT_HEX = {
    cash: '#0d9488',
    card: '#0284c7',
    digital: '#10b981',
    cheque: '#f59e0b',
}

const PAYMENT_PILL = {
    cash: 'bg-teal-50 text-teal-700 border-teal-200/80',
    card: 'bg-sky-50 text-sky-700 border-sky-200/80',
    digital: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    cheque: 'bg-amber-50 text-amber-700 border-amber-200/80',
}

const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
}

const Icons = {
    refresh: (spin = false) => (
        <svg
            className={`w-3.5 h-3.5 ${spin ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
        </svg>
    ),
    pos: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
    ),
    sales: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
    ),
    medicines: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
        </svg>
    ),
    customers: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
    ),
    purchase: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
    ),
    suppliers: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
        </svg>
    ),
    settings: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
    ),
    revenue: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
    calendar: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
    ),
    alert: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
    ),
    clock: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
    download: (
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
    ),
    checkCircle: (
        <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
}

function MiniSparkline({ values = [] }) {
    if (!values || values.length < 2) return null
    const max = Math.max(...values, 1)
    const min = Math.min(...values, 0)
    const span = Math.max(max - min, 1)
    const pts = values
        .map((v, i) => {
            const x = (i / (values.length - 1)) * 56
            const y = 16 - ((v - min) / span) * 13
            return `${x.toFixed(1)},${y.toFixed(1)}`
        })
        .join(' ')

    return (
        <svg viewBox="0 0 56 18" className="w-14 h-4 shrink-0 overflow-visible" aria-hidden="true">
            <polyline
                fill="none"
                stroke="#0d9488"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pts}
            />
        </svg>
    )
}

export default function Dashboard() {
    const { user } = useAuth()
    const { settings } = useSettings()
    const isAdmin = user?.role === 'admin'

    const [metrics, setMetrics] = useState(null)
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [error, setError] = useState(null)
    const [notice, setNotice] = useState(null)
    const [trendDays, setTrendDays] = useState(7)
    const [trendMode, setTrendMode] = useState('area')
    const [autoRefresh, setAutoRefresh] = useState(false)
    const [lastUpdated, setLastUpdated] = useState(null)
    const [receivingPoId, setReceivingPoId] = useState(null)
    const [downloadingSaleId, setDownloadingSaleId] = useState(null)

    const fetchMetrics = useCallback(
        async (silent = false) => {
            try {
                if (!silent && !metrics) setLoading(true)
                else setRefreshing(true)
                setError(null)
                const response = await reportAPI.getDashboard({ days: trendDays })
                setMetrics(response.data)
                setLastUpdated(new Date())
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load dashboard metrics')
            } finally {
                setLoading(false)
                setRefreshing(false)
            }
        },
        [trendDays]
    )

    useEffect(() => {
        fetchMetrics()
    }, [fetchMetrics])

    useEffect(() => {
        if (!autoRefresh) return undefined
        const timer = setInterval(() => {
            fetchMetrics(true)
        }, 60000)
        return () => clearInterval(timer)
    }, [autoRefresh, fetchMetrics])

    const showNotice = (type, text) => {
        setNotice({ type, text })
        setTimeout(() => setNotice(null), 4000)
    }

    const handleMarkPOReceived = async (po) => {
        try {
            setReceivingPoId(po._id)
            await purchaseAPI.updateStatus(po._id, { status: 'received' })
            showNotice('success', `Order ${po.purchaseNumber} marked received and stock updated.`)
            await fetchMetrics(true)
        } catch (err) {
            showNotice('error', err.response?.data?.message || 'Failed to mark purchase as received')
        } finally {
            setReceivingPoId(null)
        }
    }

    const handleDownloadSalePDF = async (sale) => {
        try {
            setDownloadingSaleId(sale._id)
            const response = await saleAPI.downloadPDF(sale._id)
            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `Invoice_${sale.billNumber}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.parentNode.removeChild(link)
        } catch (err) {
            showNotice('error', 'Failed to download invoice PDF')
        } finally {
            setDownloadingSaleId(null)
        }
    }

    const renderGrowthBadge = (pct, label) => {
        if (pct === null) {
            return <span className="badge badge-success">New {label}</span>
        }
        if (pct === undefined) return null
        if (pct > 0) {
            return <span className="badge badge-success">+{pct}% {label}</span>
        }
        if (pct < 0) {
            return <span className="badge badge-danger">{pct}% {label}</span>
        }
        return <span className="pill">0% {label}</span>
    }

    const trend = metrics?.revenueTrend || metrics?.sevenDayTrend || []

    const trendStats = useMemo(() => {
        const total = trend.reduce((sum, d) => sum + Number(d.revenue || 0), 0)
        const avg = trend.length > 0 ? total / trend.length : 0
        let peak = null
        trend.forEach((d) => {
            if (!peak || Number(d.revenue || 0) > Number(peak.revenue || 0)) {
                peak = d
            }
        })
        const peakLabel = peak?.date
            ? trendDays === 7
                ? new Date(peak.date).toLocaleDateString(undefined, { weekday: 'short' })
                : peak.date.slice(5)
            : '—'
        return {
            total,
            avg,
            peakLabel,
            peakRevenue: Number(peak?.revenue || 0),
        }
    }, [trend, trendDays])

    const trendChartData = useMemo(
        () =>
            trend.map((day) => ({
                label: day.date,
                shortLabel:
                    trendDays === 7
                        ? new Date(day.date).toLocaleDateString(undefined, { weekday: 'short' })
                        : day.date.slice(5),
                value: Number(day.revenue || 0),
                meta: `${day.count || 0} bills`,
            })),
        [trend, trendDays]
    )

    const paymentDonutItems = useMemo(
        () =>
            (metrics?.paymentBreakdown || []).map((item) => ({
                label: item.method,
                value: Number(item.amount || 0),
                sub: `${item.count} ${item.count === 1 ? 'bill' : 'bills'}`,
                color: PAYMENT_HEX[item.method] || '#0d9488',
            })),
        [metrics?.paymentBreakdown]
    )

    const categoryBentoItems = useMemo(
        () =>
            (metrics?.categoryBreakdown || []).map((cat) => ({
                label: cat.category,
                value: Number(cat.totalValue || 0),
                pct: cat.percentage,
                sub: `${cat.count} SKUs • ${cat.totalStock} units`,
            })),
        [metrics?.categoryBreakdown]
    )

    if (loading) {
        return <PageSkeleton stats={4} rows={6} />
    }

    if (error && !metrics) {
        return (
            <div className="page-shell">
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            </div>
        )
    }

    const maxTrendRevenue = Math.max(...trend.map((d) => Number(d.revenue || 0)), 1)
    const labelStep = trend.length <= 7 ? 1 : trend.length <= 14 ? 2 : 5

    const monthlySalesCount = metrics?.monthlySalesCount || 0
    const monthlyAvg = monthlySalesCount > 0 ? Number(metrics?.monthlyRevenue || 0) / monthlySalesCount : 0
    const paymentList = metrics?.paymentBreakdown || []
    const topPayment = paymentList.reduce(
        (best, item) => (!best || Number(item.amount || 0) > Number(best.amount || 0) ? item : best),
        null
    )
    const totalCollected = paymentList.reduce((sum, item) => sum + Number(item.amount || 0), 0) || Number(metrics?.monthlyRevenue || 0)
    const cashlessTotal = paymentList.reduce(
        (sum, item) => (String(item.method || '').toLowerCase() !== 'cash' ? sum + Number(item.amount || 0) : sum),
        0
    )
    const cashlessPct = totalCollected > 0 ? ((cashlessTotal / totalCollected) * 100).toFixed(1) : '0.0'
    const totalMedicines = Math.max(metrics?.totalMedicines || 0, 1)
    const healthyPct = Math.max(
        0,
        Math.min(100, Math.round(((totalMedicines - (metrics?.lowStockCount || 0)) / totalMedicines) * 100))
    )
    const expiringAtRiskValue = (metrics?.expiringMedicines || []).reduce(
        (sum, med) => sum + Number(med.price || 0) * Number(med.quantity || 0),
        0
    )
    const maxTopRevenue = Math.max(
        ...(metrics?.topSellingMedicines || []).map((m) => Number(m.revenue || 0)),
        1
    )

    const quickActions = [
        { label: 'POS Billing', to: '/pos', icon: Icons.pos, roles: ['admin', 'staff'] },
        { label: 'Sales & Invoices', to: '/sales', icon: Icons.sales, roles: ['admin', 'staff'] },
        { label: 'Medicines', to: '/medicines', icon: Icons.medicines, roles: ['admin', 'staff'] },
        { label: 'Customers', to: '/customers', icon: Icons.customers, roles: ['admin', 'staff'] },
        { label: 'New Purchase', to: '/purchases', icon: Icons.purchase, roles: ['admin'] },
        { label: 'Suppliers', to: '/suppliers', icon: Icons.suppliers, roles: ['admin'] },
        { label: 'Settings', to: '/settings', icon: Icons.settings, roles: ['admin'] },
    ].filter((a) => a.roles.includes(user?.role))

    const statCards = [
        {
            title: 'Daily Revenue',
            value: formatCurrency(metrics?.dailyRevenue),
            badge: renderGrowthBadge(metrics?.dailyGrowthPct, 'vs yesterday'),
            to: '/sales',
            bar: 'from-teal-500 to-emerald-500',
            iconBg: 'bg-teal-50 border-teal-100 text-teal-700',
            icon: Icons.revenue,
            footer: (
                <div className="flex items-center justify-between gap-2 mt-1.5">
                    <span className="text-[11px] text-slate-500 truncate">
                        {metrics?.dailySalesCount || 0} bills today
                    </span>
                    <MiniSparkline values={trend.slice(-7).map((d) => Number(d.revenue || 0))} />
                </div>
            ),
        },
        {
            title: 'Monthly Revenue',
            value: formatCurrency(metrics?.monthlyRevenue),
            badge: renderGrowthBadge(metrics?.monthlyGrowthPct, 'vs last mo'),
            to: '/reports',
            bar: 'from-sky-500 to-cyan-500',
            iconBg: 'bg-sky-50 border-sky-100 text-sky-700',
            icon: Icons.calendar,
            footer: (
                <p className="text-[11px] text-slate-500 mt-1.5 truncate">
                    {monthlySalesCount} bills • Avg{' '}
                    <span className="font-mono font-semibold text-slate-700">
                        {formatCurrency(monthlyAvg)}
                    </span>
                    /bill
                </p>
            ),
        },
        {
            title: 'Low Stock Alerts',
            value: metrics?.lowStockCount || 0,
            badge: (
                <span className={`badge ${(metrics?.outOfStockCount || 0) > 0 ? 'badge-danger' : 'badge-warning'}`}>
                    {(metrics?.outOfStockCount || 0) > 0 ? 'Action Needed' : 'Reorder Watch'}
                </span>
            ),
            to: '/medicines?filter=lowStock',
            bar: (metrics?.outOfStockCount || 0) > 0 ? 'from-rose-500 to-pink-500' : 'from-amber-500 to-orange-400',
            iconBg:
                (metrics?.outOfStockCount || 0) > 0
                    ? 'bg-rose-50 border-rose-100 text-rose-700'
                    : 'bg-amber-50 border-amber-100 text-amber-700',
            icon: Icons.alert,
            footer: (
                <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{metrics?.outOfStockCount || 0} out of stock</span>
                        <span className="font-mono text-[10px] text-slate-600">{healthyPct}% healthy</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500"
                            style={{ width: `${healthyPct}%` }}
                        />
                    </div>
                </div>
            ),
        },
        {
            title: 'Expiry Alerts',
            value: (metrics?.expiringCount || 0) + (metrics?.expiredCount || 0),
            badge: (
                <span className={`badge ${(metrics?.expiredCount || 0) > 0 ? 'badge-danger' : 'badge-warning'}`}>
                    {(metrics?.expiredCount || 0) > 0 ? 'Expired Stock' : 'Expiring Soon'}
                </span>
            ),
            to: '/medicines?filter=expiring',
            bar: (metrics?.expiredCount || 0) > 0 ? 'from-rose-500 to-pink-500' : 'from-amber-500 to-orange-400',
            iconBg:
                (metrics?.expiredCount || 0) > 0
                    ? 'bg-rose-50 border-rose-100 text-rose-700'
                    : 'bg-amber-50 border-amber-100 text-amber-700',
            icon: Icons.clock,
            footer: (
                <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-slate-500">
                    <span className="truncate">
                        Within {metrics?.expiryAlertDays || 30}d • {metrics?.expiredCount || 0} expired
                    </span>
                    {expiringAtRiskValue > 0 && (
                        <span className="font-mono font-semibold text-rose-600 shrink-0">
                            {formatCurrency(expiringAtRiskValue)}
                        </span>
                    )}
                </div>
            ),
        },
    ]

    return (
        <div className="page-shell">
            {/* Section A: Light Clinical Mint-Teal Hero Banner */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/75 text-slate-900 p-3.5 sm:p-4 border border-teal-200/75 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-teal-200/35 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-emerald-200/30 blur-3xl" />

                <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="min-w-0">
                        <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border border-teal-200/80 px-2.5 py-0.5 text-[11px] text-teal-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="font-semibold truncate max-w-[180px] sm:max-w-none">
                                {settings?.pharmacyName || 'Pharmacy POS'}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-500">
                                {refreshing
                                    ? 'Updating...'
                                    : lastUpdated
                                        ? `Synced ${lastUpdated.toLocaleTimeString()}`
                                        : 'Live'}
                            </span>
                        </div>
                        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 mt-1.5">
                            {getGreeting()}, {user?.name || 'Team'}
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {metrics?.dailySalesCount || 0} bills billed today •{' '}
                            {metrics?.totalMedicines || 0} active SKUs tracked
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setAutoRefresh((prev) => !prev)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition inline-flex items-center gap-1.5 ${autoRefresh
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                                }`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                                    }`}
                            />
                            Auto-Refresh (60s)
                        </button>
                        <button
                            type="button"
                            onClick={() => fetchMetrics(true)}
                            disabled={refreshing}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 transition inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                            {Icons.refresh(refreshing)}
                            {refreshing ? 'Refreshing...' : 'Refresh'}
                        </button>
                        <Link
                            to="/pos"
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white shadow-sm transition inline-flex items-center gap-1.5"
                        >
                            + New POS Bill
                        </Link>
                    </div>
                </div>

                {/* Integrated Quick Launch Dock */}
                <div className="relative mt-3 pt-2.5 border-t border-teal-100/90 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                            Quick Launch
                        </span>
                        {quickActions.map((action) => (
                            <Link
                                key={action.to}
                                to={action.to}
                                className="bg-white/90 hover:bg-teal-50 border border-slate-200/90 hover:border-teal-300 text-slate-700 hover:text-teal-800 text-[11px] font-semibold px-2.5 py-1 rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition inline-flex items-center gap-1.5"
                            >
                                <span className="text-teal-600">{action.icon}</span>
                                {action.label}
                            </Link>
                        ))}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                        {metrics?.activeCustomersCount || 0} Customers • {metrics?.activeSuppliersCount || 0} Suppliers
                    </div>
                </div>
            </section>

            {notice && (
                <div
                    className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-medium ${notice.type === 'error'
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                >
                    {notice.text}
                </div>
            )}

            {/* Section B: Two-Tier Bento KPI System */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
                {statCards.map((card) => (
                    <Link
                        key={card.title}
                        to={card.to}
                        className="group relative overflow-hidden rounded-xl bg-white border border-slate-200/90 p-2.5 sm:p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-teal-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 block"
                    >
                        <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${card.bar}`} />
                        <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                <span
                                    className={`h-6 w-6 sm:h-7 sm:w-7 rounded-lg border flex items-center justify-center shrink-0 ${card.iconBg}`}
                                >
                                    {card.icon}
                                </span>
                                <p className="field-label text-[10px] sm:text-[11px] truncate">{card.title}</p>
                            </div>
                            <div className="shrink-0 hidden sm:block">{card.badge}</div>
                        </div>
                        <p className="font-mono tabular-nums text-base sm:text-xl font-bold text-slate-900 mt-1.5 sm:mt-2 tracking-tight truncate">
                            {card.value}
                        </p>
                        {card.footer}
                    </Link>
                ))}
            </div>

            {/* Secondary Telemetry Ribbon */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
                <Link
                    to="/medicines"
                    className="rounded-xl bg-gradient-to-r from-white to-slate-50/80 border border-slate-200/80 px-3 py-2.5 flex items-center justify-between gap-2.5 hover:border-teal-300 hover:shadow-sm transition"
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-9 w-9 rounded-lg bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                            {Icons.medicines}
                        </span>
                        <div className="min-w-0">
                            <p className="field-label">Inventory Value</p>
                            <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-teal-700 truncate">
                                {formatCurrency(metrics?.totalInventoryValue)}
                            </p>
                        </div>
                    </div>
                    <span className="pill font-mono shrink-0">{metrics?.totalMedicines || 0} SKUs</span>
                </Link>

                {isAdmin ? (
                    <Link
                        to="/reports?tab=profit"
                        className="rounded-xl bg-gradient-to-r from-white to-slate-50/80 border border-slate-200/80 px-3 py-2.5 flex flex-col justify-center gap-1 hover:border-teal-300 hover:shadow-sm transition"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="h-8 w-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                    {Icons.revenue}
                                </span>
                                <p className="field-label">Monthly Cashflow</p>
                            </div>
                            <span className="text-[10.5px] text-slate-500 text-right shrink-0">
                                POs:{' '}
                                <strong className="font-mono text-slate-700">
                                    {formatCurrency(metrics?.monthlyPurchaseCost)}
                                </strong>
                            </span>
                        </div>
                        <p
                            className={`font-mono tabular-nums text-sm sm:text-base font-bold pl-10 ${(metrics?.monthlyProfit || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                        >
                            {formatCurrency(metrics?.monthlyProfit)}
                        </p>
                    </Link>
                ) : (
                    <Link
                        to="/reports?tab=daily"
                        className="rounded-xl bg-gradient-to-r from-white to-slate-50/80 border border-slate-200/80 px-3 py-2.5 flex items-center justify-between gap-2.5 hover:border-teal-300 hover:shadow-sm transition"
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                {Icons.pos}
                            </span>
                            <div className="min-w-0">
                                <p className="field-label">Daily Counter</p>
                                <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-emerald-700 truncate">
                                    {formatCurrency(metrics?.dailyRevenue)}
                                </p>
                            </div>
                        </div>
                        <span className="pill font-mono shrink-0">{metrics?.dailySalesCount || 0} bills</span>
                    </Link>
                )}

                <Link
                    to="/purchases?status=pending"
                    className="rounded-xl bg-gradient-to-r from-white to-slate-50/80 border border-slate-200/80 px-3 py-2.5 flex items-center justify-between gap-2.5 hover:border-teal-300 hover:shadow-sm transition"
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-9 w-9 rounded-lg bg-amber-50 border border-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            {Icons.purchase}
                        </span>
                        <div className="min-w-0">
                            <p className="field-label">Pending Orders</p>
                            <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-slate-900 truncate">
                                {metrics?.pendingPurchasesCount || 0} POs
                            </p>
                        </div>
                    </div>
                    <span className="pill font-mono shrink-0">
                        {formatCurrency(metrics?.pendingPurchasesValue)}
                    </span>
                </Link>

                <Link
                    to="/customers"
                    className="rounded-xl bg-gradient-to-r from-white to-slate-50/80 border border-slate-200/80 px-3 py-2.5 flex items-center justify-between gap-2.5 hover:border-teal-300 hover:shadow-sm transition"
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-9 w-9 rounded-lg bg-sky-50 border border-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                            {Icons.customers}
                        </span>
                        <div className="min-w-0">
                            <p className="field-label">Network</p>
                            <p className="text-xs font-semibold text-slate-800 truncate">
                                <span className="font-mono">{metrics?.activeCustomersCount || 0}</span> Customers •{' '}
                                <span className="font-mono">{metrics?.activeSuppliersCount || 0}</span> Suppliers
                            </p>
                        </div>
                    </div>
                    <span className="text-[11px] font-semibold text-teal-700 shrink-0">View →</span>
                </Link>
            </div>

            {/* Section C: Analytics Showcase Row */}
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-2">
                <div className="surface-card p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div>
                            <h2 className="section-title text-sm sm:text-base text-slate-900">
                                Revenue Trend
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                Completed sales volume over the last {trendDays} days
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg">
                                {[
                                    { id: 'area', label: 'Area' },
                                    { id: 'bars', label: 'Bars' },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setTrendMode(m.id)}
                                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${trendMode === m.id
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg">
                                {[7, 14, 30].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setTrendDays(d)}
                                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold transition ${trendDays === d
                                            ? 'bg-teal-600 text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                    >
                                        {d}D
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Window Summary Bar */}
                    <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Window Sales
                            </p>
                            <p className="font-mono text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {formatCurrency(trendStats.total)}
                            </p>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Daily Average
                            </p>
                            <p className="font-mono text-xs sm:text-sm font-bold text-teal-700 truncate">
                                {formatCurrency(trendStats.avg)}
                            </p>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Peak Day
                            </p>
                            <p className="font-mono text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {trendStats.peakLabel}{' '}
                                <span className="text-[11px] font-semibold text-slate-500">
                                    ({formatCurrency(trendStats.peakRevenue, { minimumFractionDigits: 0, maximumFractionDigits: 0 })})
                                </span>
                            </p>
                        </div>
                    </div>

                    {trendMode === 'area' ? (
                        <InteractiveAreaChart
                            data={trendChartData}
                            height={185}
                            accent="#0d9488"
                            emptyText="No sales recorded in this window."
                        />
                    ) : (
                        <div
                            className="grid gap-1.5 items-end h-44 pt-2"
                            style={{ gridTemplateColumns: `repeat(${Math.max(trend.length, 1)}, minmax(0, 1fr))` }}
                        >
                            {trend.map((day, idx) => {
                                const heightPct = Math.max(8, Math.round((Number(day.revenue || 0) / maxTrendRevenue) * 100))
                                const showLabel = idx % labelStep === 0 || idx === trend.length - 1
                                return (
                                    <div key={day.date} className="flex flex-col items-center h-full justify-end gap-1 min-w-0 group">
                                        {trendDays <= 14 && (
                                            <span className="font-mono tabular-nums text-[10px] text-slate-500 truncate max-w-full">
                                                {day.revenue > 0
                                                    ? formatCurrency(day.revenue, {
                                                        minimumFractionDigits: 0,
                                                        maximumFractionDigits: 0,
                                                        prefix: '',
                                                    })
                                                    : ''}
                                            </span>
                                        )}
                                        <div className="w-full max-w-[34px] bg-slate-100 rounded-t-lg h-full flex items-end overflow-hidden">
                                            <div
                                                className="w-full bg-gradient-to-t from-teal-600 to-emerald-400 group-hover:from-teal-500 group-hover:to-emerald-300 rounded-t-lg transition-all duration-200"
                                                style={{ height: `${heightPct}%` }}
                                                title={`${day.date}: ${formatCurrency(day.revenue)} (${day.count || 0} bills)`}
                                            />
                                        </div>
                                        <span className="text-[10px] font-mono text-slate-500 h-4 whitespace-nowrap">
                                            {showLabel
                                                ? trendDays === 7
                                                    ? new Date(day.date).toLocaleDateString(undefined, { weekday: 'short' })
                                                    : day.date.slice(5)
                                                : ''}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                <div className="surface-card p-3 flex flex-col justify-between gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <h2 className="section-title text-sm sm:text-base text-slate-900">
                                Payment Mix
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                This month&apos;s collection channels
                            </p>
                        </div>
                        <span className="pill shrink-0">This Month</span>
                    </div>

                    <div className="flex-1 flex items-center rounded-xl border border-slate-100 bg-slate-50/40 px-2.5 py-2.5">
                        <InteractiveDonutChart
                            items={paymentDonutItems}
                            centerLabel="Collected"
                            emptyText="No completed sales this month yet."
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Top Channel
                            </p>
                            <p className="text-xs font-bold text-slate-900 capitalize truncate mt-0.5">
                                {topPayment ? topPayment.method : '—'}
                            </p>
                            <p className="text-[10px] font-mono text-slate-500 truncate">
                                {topPayment
                                    ? `${topPayment.percentage}% • ${topPayment.count} ${topPayment.count === 1 ? 'bill' : 'bills'}`
                                    : 'No bills'}
                            </p>
                        </div>
                        <div className="rounded-lg bg-teal-50/50 border border-teal-100 px-2.5 py-1.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700/80">
                                Cashless Share
                            </p>
                            <p className="font-mono text-xs font-bold text-teal-800 mt-0.5">
                                {cashlessPct}%
                            </p>
                            <p className="text-[10px] font-mono text-teal-700/80 truncate">
                                {formatCurrency(cashlessTotal)}
                            </p>
                        </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span>Total Monthly Collected</span>
                        <span className="font-mono font-bold text-slate-900">
                            {formatCurrency(metrics?.monthlyRevenue)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Section D: Clinical Risk Radar (Low Stock & Expiry) */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                {/* Low Stock Radar */}
                <div className="surface-card overflow-hidden p-0 flex flex-col">
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-8 w-8 rounded-xl bg-amber-100/80 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
                                {Icons.alert}
                            </span>
                            <div className="min-w-0">
                                <h2 className="section-title text-sm sm:text-base text-slate-900">
                                    Low Stock Radar
                                </h2>
                                <p className="text-[11px] text-slate-500 truncate">
                                    {metrics?.outOfStockCount || 0} out of stock • {metrics?.lowStockCount || 0} below reorder
                                </p>
                            </div>
                        </div>
                        <Link
                            to={isAdmin ? '/purchases' : '/medicines?filter=lowStock'}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[11px] font-semibold transition shrink-0"
                        >
                            {isAdmin ? 'Restock →' : 'View all →'}
                        </Link>
                    </div>

                    <div className="p-3 space-y-2 flex-1">
                        {(!metrics?.lowStockMedicines || metrics.lowStockMedicines.length === 0) ? (
                            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-5 flex items-center justify-center gap-2 text-xs font-medium text-emerald-700">
                                {Icons.checkCircle}
                                All stock levels are healthy.
                            </div>
                        ) : (
                            metrics.lowStockMedicines.map((med) => {
                                const qty = Number(med.quantity || 0)
                                const reorder = Math.max(Number(med.reorderLevel || 1), 1)
                                const fillRatio = Math.min(1, Math.max(0, qty / reorder))
                                const isOut = qty <= 0
                                const r = 16
                                const c = 2 * Math.PI * r
                                const dashOffset = c * (1 - fillRatio)
                                const deficit = Math.max(1, Number(med.reorderLevel || 0) - qty)
                                return (
                                    <div
                                        key={med._id}
                                        className="rounded-xl border border-slate-200/80 bg-white hover:border-amber-300 hover:shadow-sm px-3 py-2.5 flex items-center justify-between gap-3 transition"
                                    >
                                        <div className="relative h-[42px] w-[42px] shrink-0 flex items-center justify-center">
                                            <svg viewBox="0 0 42 42" className="w-full h-full -rotate-90">
                                                <circle cx="21" cy="21" r={r} fill="none" stroke="#f1f5f9" strokeWidth="4" />
                                                <circle
                                                    cx="21"
                                                    cy="21"
                                                    r={r}
                                                    fill="none"
                                                    stroke={isOut ? '#f43f5e' : '#f59e0b'}
                                                    strokeWidth="4"
                                                    strokeLinecap="round"
                                                    strokeDasharray={c}
                                                    strokeDashoffset={dashOffset}
                                                />
                                            </svg>
                                            <span className="absolute font-mono text-[11px] font-bold text-slate-900">
                                                {qty}
                                            </span>
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                {med.imageUrl && (
                                                    <img
                                                        src={resolveMediaUrl(med.imageUrl)}
                                                        alt={med.name}
                                                        className="h-7 w-7 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                                                    />
                                                )}
                                                <p className="text-sm font-semibold text-slate-900 truncate">
                                                    {med.name}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] shrink-0">
                                                    {med.batchNumber}
                                                </span>
                                                {med.supplierName && (
                                                    <span className="text-[11px] text-slate-500 truncate">
                                                        {med.supplierName}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-end shrink-0 gap-1">
                                            <span
                                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold font-mono ${isOut
                                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                                    }`}
                                            >
                                                {isOut ? 'Out of Stock' : `Need +${deficit}`}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-400">
                                                Min: {med.reorderLevel}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>

                {/* Expiry Risk Radar */}
                <div className="surface-card overflow-hidden p-0 flex flex-col">
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-rose-50/80 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-8 w-8 rounded-xl bg-rose-100/80 border border-rose-200/80 text-rose-700 flex items-center justify-center shrink-0">
                                {Icons.clock}
                            </span>
                            <div className="min-w-0">
                                <h2 className="section-title text-sm sm:text-base text-slate-900">
                                    Expiry Risk Radar
                                </h2>
                                <p className="text-[11px] text-slate-500 truncate">
                                    {(metrics?.expiringCount || 0) + (metrics?.expiredCount || 0)} batches
                                    {(metrics?.expiredCount || 0) > 0 ? ` (${metrics.expiredCount} expired)` : ''} • At-risk:{' '}
                                    {formatCurrency(expiringAtRiskValue)}
                                </p>
                            </div>
                        </div>
                        <Link
                            to="/medicines?filter=expiring"
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[11px] font-semibold transition shrink-0"
                        >
                            Manage →
                        </Link>
                    </div>

                    <div className="p-3 space-y-2 flex-1">
                        {(!metrics?.expiringMedicines || metrics.expiringMedicines.length === 0) ? (
                            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-5 flex items-center justify-center gap-2 text-xs font-medium text-emerald-700">
                                {Icons.checkCircle}
                                No medicines expiring soon.
                            </div>
                        ) : (
                            metrics.expiringMedicines.map((med) => {
                                const daysLeft = Number(med.daysLeft || 0)
                                const tileClass = med.isExpired
                                    ? 'bg-rose-600 border-rose-700 text-white'
                                    : daysLeft <= 15
                                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                                        : 'bg-amber-50 border-amber-200 text-amber-800'
                                return (
                                    <div
                                        key={med._id}
                                        className="rounded-xl border border-slate-200/80 bg-white hover:border-rose-300 hover:shadow-sm px-3 py-2.5 flex items-center justify-between gap-3 transition"
                                    >
                                        <div
                                            className={`h-11 w-12 rounded-xl flex flex-col items-center justify-center shrink-0 border ${tileClass}`}
                                        >
                                            <span className="text-xs font-mono font-extrabold leading-none">
                                                {med.isExpired ? 'EXP' : `${daysLeft}d`}
                                            </span>
                                            <span className="text-[8px] font-bold tracking-wider uppercase mt-0.5 opacity-90">
                                                {med.isExpired ? 'NOW' : 'LEFT'}
                                            </span>
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                {med.imageUrl && (
                                                    <img
                                                        src={resolveMediaUrl(med.imageUrl)}
                                                        alt={med.name}
                                                        className="h-7 w-7 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                                                    />
                                                )}
                                                <p className="text-sm font-semibold text-slate-900 truncate">
                                                    {med.name}
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                                                <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                                    {med.batchNumber}
                                                </span>
                                                <span>•</span>
                                                <span>{med.quantity} units</span>
                                                <span>•</span>
                                                <span className="font-mono text-[10px] text-slate-600">
                                                    Exp {new Date(med.expiryDate).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-end shrink-0">
                                            <span className="font-mono text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">
                                                {formatCurrency(Number(med.price || 0) * Number(med.quantity || 0))}
                                            </span>
                                            <span className="text-[9.5px] font-semibold tracking-wider text-rose-600/80 uppercase">
                                                AT RISK
                                            </span>
                                        </div>
                                    </div>
                                )
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* Section E: Inventory Category Studio + Incoming Stock Queue */}
            <div className={`grid grid-cols-1 ${isAdmin ? 'xl:grid-cols-2' : ''} gap-2`}>
                {/* Top Categories by Value */}
                <div className="surface-card overflow-hidden p-0 flex flex-col">
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-teal-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-8 w-8 rounded-xl bg-teal-100/80 border border-teal-200/80 text-teal-700 flex items-center justify-center shrink-0">
                                {Icons.medicines}
                            </span>
                            <div className="min-w-0">
                                <h2 className="section-title text-sm sm:text-base text-slate-900">
                                    Top Categories by Value
                                </h2>
                                <p className="text-[11px] text-slate-500 truncate">
                                    Stock value: {formatCurrency(metrics?.totalInventoryValue)} • {metrics?.totalMedicines || 0} SKUs
                                </p>
                            </div>
                        </div>
                        <Link
                            to="/categories"
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[11px] font-semibold transition shrink-0"
                        >
                            Explore →
                        </Link>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                        <CategoryStackedBento
                            items={categoryBentoItems}
                            totalValue={metrics?.totalInventoryValue}
                            gridClass={isAdmin ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}
                            emptyText="No categories found."
                        />
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                            <span>
                                Top shelf:{' '}
                                <strong className="text-slate-700">
                                    {metrics?.categoryBreakdown?.[0]?.category || '—'}
                                </strong>
                            </span>
                            <span className="font-mono font-bold text-teal-700">
                                {formatCurrency(metrics?.totalInventoryValue)}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Incoming Stock Queue (Admin) */}
                {isAdmin && (
                    <div className="surface-card overflow-hidden p-0 flex flex-col">
                        <div className="px-3.5 py-2.5 bg-gradient-to-r from-sky-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span className="h-8 w-8 rounded-xl bg-sky-100/80 border border-sky-200/80 text-sky-700 flex items-center justify-center shrink-0">
                                    {Icons.purchase}
                                </span>
                                <div className="min-w-0">
                                    <h2 className="section-title text-sm sm:text-base text-slate-900">
                                        Incoming Stock Queue
                                    </h2>
                                    <p className="text-[11px] text-slate-500 truncate">
                                        {metrics?.pendingPurchasesCount || 0} pending POs • {formatCurrency(metrics?.pendingPurchasesValue)}
                                    </p>
                                </div>
                            </div>
                            <Link
                                to="/purchases"
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[11px] font-semibold transition shrink-0"
                            >
                                All POs →
                            </Link>
                        </div>

                        <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                            <div className="space-y-2">
                                {(!metrics?.pendingPurchases || metrics.pendingPurchases.length === 0) ? (
                                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-5 flex items-center justify-center gap-2 text-xs font-medium text-emerald-700">
                                        {Icons.checkCircle}
                                        All purchase orders received.
                                    </div>
                                ) : (
                                    metrics.pendingPurchases.map((po) => (
                                        <div
                                            key={po._id}
                                            className="rounded-xl border border-slate-200/80 bg-white hover:border-teal-300 hover:shadow-sm px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                <div className="h-10 w-10 rounded-xl bg-slate-900 text-teal-300 flex flex-col items-center justify-center shrink-0">
                                                    {Icons.purchase}
                                                    <span className="text-[8px] font-bold tracking-wider uppercase leading-none mt-0.5">
                                                        PO
                                                    </span>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                                        {po.supplierName}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                                                            {po.purchaseNumber}
                                                        </span>
                                                        <span>•</span>
                                                        <span>{po.itemCount} items</span>
                                                        {po.createdAt && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="font-mono text-[10px]">
                                                                    {new Date(po.createdAt).toLocaleDateString()}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2.5 shrink-0">
                                                <div className="flex flex-col items-end">
                                                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">
                                                        {formatCurrency(po.totalCost)}
                                                    </span>
                                                    <span className="text-[10px] font-semibold text-amber-700 inline-flex items-center gap-1">
                                                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                                        Pending
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={receivingPoId === po._id}
                                                    onClick={() => handleMarkPOReceived(po)}
                                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white shadow-sm transition shrink-0 disabled:opacity-60"
                                                >
                                                    {receivingPoId === po._id ? 'Receiving...' : '✓ Receive'}
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                                <span>1-click intake updates stock immediately</span>
                                <span className="font-mono font-bold text-slate-800">
                                    Queue: {formatCurrency(metrics?.pendingPurchasesValue)}
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Section F: Top Movers Spotlight + Live Invoice Stream */}
            {(() => {
                const topMedsList = metrics?.topSellingMedicines || []
                const topUnitsTotal = topMedsList.reduce((sum, m) => sum + Number(m.quantity || 0), 0)
                const topRevTotal = topMedsList.reduce((sum, m) => sum + Number(m.revenue || 0), 0)
                const recentSalesList = metrics?.recentSales || []
                const recentSalesTotal = recentSalesList.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0)
                const getInitials = (name) => {
                    const clean = String(name || '').trim()
                    if (!clean) return 'WI'
                    return clean
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0].toUpperCase())
                        .join('')
                }
                const top0 = topMedsList[0] || null
                const restMeds = topMedsList.slice(1)

                return (
                    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2">
                        {/* Top Selling Medicines */}
                        <div className="surface-card overflow-hidden p-0 flex flex-col">
                            <div className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="h-8 w-8 rounded-xl bg-emerald-100/80 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                                        {Icons.revenue}
                                    </span>
                                    <div className="min-w-0">
                                        <h2 className="section-title text-sm sm:text-base text-slate-900">
                                            Top Selling Medicines
                                        </h2>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            {topUnitsTotal} units dispensed • {formatCurrency(topRevTotal)}
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    to="/reports?tab=medicines"
                                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[11px] font-semibold transition shrink-0"
                                >
                                    Full report →
                                </Link>
                            </div>

                            <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                                {topMedsList.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-8 text-center">No sales recorded yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {top0 && (
                                            <div className="rounded-xl bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-white border border-emerald-200/80 text-slate-900 px-3.5 py-3 flex items-center justify-between gap-3 relative overflow-hidden">
                                                <div className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full bg-emerald-200/40 blur-2xl" />
                                                <div className="min-w-0 relative">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-bold font-mono tracking-wider">
                                                        #1 TOP MOVER
                                                    </span>
                                                    <p className="text-sm sm:text-base font-bold text-slate-900 truncate mt-1">
                                                        {top0.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                                        Avg{' '}
                                                        <span className="font-mono font-semibold text-teal-700">
                                                            {formatCurrency(
                                                                Number(top0.revenue || 0) / Math.max(Number(top0.quantity || 1), 1)
                                                            )}
                                                        </span>
                                                        /unit
                                                    </p>
                                                </div>
                                                <div className="flex flex-col items-end shrink-0 relative gap-1">
                                                    <span className="px-2 py-0.5 rounded-md bg-white border border-emerald-200/80 font-mono text-[11px] font-semibold text-teal-800">
                                                        {top0.quantity} sold
                                                    </span>
                                                    <span className="font-mono text-sm sm:text-base font-bold text-emerald-700 whitespace-nowrap">
                                                        {formatCurrency(top0.revenue)}
                                                    </span>
                                                </div>
                                            </div>
                                        )}

                                        {restMeds.length > 0 && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                {restMeds.map((med, idx) => {
                                                    const rank = idx + 2
                                                    const barPct = Math.max(
                                                        8,
                                                        Math.round((Number(med.revenue || 0) / maxTopRevenue) * 100)
                                                    )
                                                    const sharePct =
                                                        topRevTotal > 0
                                                            ? Math.round((Number(med.revenue || 0) / topRevTotal) * 100)
                                                            : 0
                                                    const rankCls =
                                                        rank === 2
                                                            ? 'bg-slate-200 text-slate-700 border-slate-300'
                                                            : rank === 3
                                                                ? 'bg-orange-100 text-orange-800 border-orange-200'
                                                                : 'bg-teal-50 text-teal-700 border-teal-100'
                                                    const spanFull = restMeds.length % 2 === 1 && idx === restMeds.length - 1
                                                    return (
                                                        <div
                                                            key={`${med.name}-${rank}`}
                                                            className={`rounded-xl border border-slate-200/80 bg-white hover:border-teal-300 hover:shadow-sm p-2.5 flex flex-col justify-between gap-1.5 transition ${spanFull ? 'sm:col-span-2' : ''
                                                                }`}
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span
                                                                    className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${rankCls}`}
                                                                >
                                                                    #{rank}
                                                                </span>
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] font-semibold">
                                                                    {med.quantity} sold
                                                                </span>
                                                            </div>
                                                            <p
                                                                className="text-xs sm:text-sm font-semibold text-slate-900 truncate"
                                                                title={med.name}
                                                            >
                                                                {med.name}
                                                            </p>
                                                            <div className="space-y-1">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-900">
                                                                        {formatCurrency(med.revenue)}
                                                                    </span>
                                                                    <span className="font-mono text-[10px] text-slate-400">
                                                                        {sharePct}%
                                                                    </span>
                                                                </div>
                                                                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                                    <div
                                                                        className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-400"
                                                                        style={{ width: `${barPct}%` }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                                    <span>Top {topMedsList.length} SKU combined revenue</span>
                                    <span className="font-mono font-bold text-emerald-700">
                                        {formatCurrency(topRevTotal)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Recent Sales */}
                        <div className="surface-card overflow-hidden p-0 flex flex-col">
                            <div className="px-3.5 py-2.5 bg-gradient-to-r from-violet-50/80 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="h-8 w-8 rounded-xl bg-violet-100/80 border border-violet-200/80 text-violet-700 flex items-center justify-center shrink-0">
                                        {Icons.sales}
                                    </span>
                                    <div className="min-w-0">
                                        <h2 className="section-title text-sm sm:text-base text-slate-900">
                                            Recent Sales
                                        </h2>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            Latest {recentSalesList.length} completed POS bills
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    to="/sales"
                                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[11px] font-semibold transition shrink-0"
                                >
                                    View all →
                                </Link>
                            </div>

                            <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                                {recentSalesList.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-8 text-center">No recent sales.</p>
                                ) : (
                                    <div className="space-y-1.5">
                                        {recentSalesList.map((sale) => {
                                            const methodKey = String(sale.paymentMethod || 'cash').toLowerCase()
                                            const pillStyle = PAYMENT_PILL[methodKey] || PAYMENT_PILL.cash
                                            const customerName = sale.customerName || sale.customerId?.name || 'Walk-in'
                                            const isDownloading = downloadingSaleId === sale._id
                                            return (
                                                <div
                                                    key={sale._id}
                                                    className="rounded-xl border border-slate-200/80 bg-white hover:border-teal-300 hover:shadow-sm px-3 py-2 flex items-center justify-between gap-2.5 transition"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                        <span
                                                            className={`h-9 w-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 border ${pillStyle}`}
                                                        >
                                                            {getInitials(customerName)}
                                                        </span>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                                                                {customerName}
                                                            </p>
                                                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                                                                    {sale.billNumber}
                                                                </span>
                                                                <span
                                                                    className={`text-[10px] font-semibold capitalize px-1.5 py-0.5 rounded-md border ${pillStyle}`}
                                                                >
                                                                    {sale.paymentMethod}
                                                                </span>
                                                                {sale.createdAt && (
                                                                    <span className="text-[10px] font-mono text-slate-400">
                                                                        {new Date(sale.createdAt).toLocaleDateString()}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">
                                                            {formatCurrency(sale.totalAmount)}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            disabled={isDownloading}
                                                            onClick={() => handleDownloadSalePDF(sale)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-900 hover:border-slate-900 hover:text-white text-slate-700 text-[11px] font-semibold transition disabled:opacity-60"
                                                            title="Download Invoice PDF"
                                                        >
                                                            {Icons.download}
                                                            <span>{isDownloading ? '...' : 'PDF'}</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}

                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                                    <span>Latest {recentSalesList.length} invoices total</span>
                                    <span className="font-mono font-bold text-slate-900">
                                        {formatCurrency(recentSalesTotal)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            })()}
        </div>
    )
}
