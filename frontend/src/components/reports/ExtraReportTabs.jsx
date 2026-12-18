import React, { useEffect, useState } from 'react'
import { shiftAPI } from '../../services/api'
import { formatCurrency } from '../../utils/format'
import { exportToCSV } from '../../utils/csvExport'
import { printReportDocument } from '../../utils/reportPrint'
import Pagination from '../common/Pagination'
import { ReportKpiCard, InteractiveDonutChart } from './ReportCharts'

const toISODate = (d) => {
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

export function DatePresetBar({ startDate, endDate, onApply }) {
    const today = new Date()
    const todayStr = toISODate(today)

    const presets = [
        {
            label: 'Today',
            getRange: () => ({ start: todayStr, end: todayStr }),
        },
        {
            label: '7D',
            getRange: () => {
                const s = new Date(today)
                s.setDate(s.getDate() - 6)
                return { start: toISODate(s), end: todayStr }
            },
        },
        {
            label: 'This Month',
            getRange: () => ({
                start: toISODate(new Date(today.getFullYear(), today.getMonth(), 1)),
                end: todayStr,
            }),
        },
        {
            label: 'Last Month',
            getRange: () => ({
                start: toISODate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
                end: toISODate(new Date(today.getFullYear(), today.getMonth(), 0)),
            }),
        },
        {
            label: 'All Time',
            getRange: () => ({ start: '', end: '' }),
        },
    ]

    return (
        <div className="flex flex-wrap items-center gap-1">
            {presets.map((p) => {
                const r = p.getRange()
                const active = startDate === r.start && endDate === r.end
                return (
                    <button
                        key={p.label}
                        type="button"
                        onClick={() => onApply(r.start, r.end)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition ${
                            active
                                ? 'bg-teal-600 text-white border-teal-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        {p.label}
                    </button>
                )
            })}
        </div>
    )
}

const STATUS_BADGE = {
    healthy: { label: 'Healthy', cls: 'badge-success' },
    low_stock: { label: 'Low Stock', cls: 'badge-warning' },
    near_expiry: { label: 'Near Expiry', cls: 'badge-warning' },
    out_of_stock: { label: 'Out of Stock', cls: 'badge-danger' },
    expired: { label: 'Expired', cls: 'badge-danger' },
}

const CAT_PALETTE = ['#0d9488', '#0284c7', '#6366f1', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b']

export function InventoryValuationTab({ data, isAdmin, settings, toast }) {
    const [statusFilter, setStatusFilter] = useState('all')
    const [categoryFilter, setCategoryFilter] = useState('')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(15)

    const summary = data?.summary || {}
    const categories = Array.isArray(data?.categories) ? data.categories : []
    const items = Array.isArray(data?.items) ? data.items : []
    const totalCatValue = categories.reduce((s, c) => s + Number(c.retailValue || 0), 0)

    const q = search.trim().toLowerCase()
    const filtered = items.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false
        if (categoryFilter && item.category !== categoryFilter) return false
        if (!q) return true
        return (
            String(item.name || '').toLowerCase().includes(q) ||
            String(item.genericSalt || '').toLowerCase().includes(q) ||
            String(item.batchNumber || '').toLowerCase().includes(q) ||
            String(item.category || '').toLowerCase().includes(q)
        )
    })

    const topDonutCats = categories.slice(0, 6).map((c, idx) => ({
        label: c.category,
        value: Number(c.retailValue || 0),
        sub: `${c.skus} batches`,
        color: CAT_PALETTE[idx % CAT_PALETTE.length],
    }))
    if (categories.length > 6) {
        const rest = categories.slice(6)
        const restVal = rest.reduce((s, c) => s + Number(c.retailValue || 0), 0)
        const restSkus = rest.reduce((s, c) => s + Number(c.skus || 0), 0)
        if (restVal > 0) {
            topDonutCats.push({
                label: 'Other',
                value: restVal,
                sub: `${restSkus} batches`,
                color: '#64748b',
            })
        }
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / limit))
    const safePage = Math.min(page, totalPages)
    const paged = filtered.slice((safePage - 1) * limit, safePage * limit)

    const handleExportCSV = () => {
        const headers = isAdmin
            ? ['Medicine', 'Salt', 'Category', 'Batch', 'Rack', 'Expiry', 'Status', 'Qty', 'MRP', 'Cost Price', 'Retail Value', 'Cost Value', 'Supplier']
            : ['Medicine', 'Salt', 'Category', 'Batch', 'Rack', 'Expiry', 'Status', 'Qty', 'MRP', 'Retail Value', 'Supplier']
        const rows = filtered.map((it) => {
            const base = [
                it.name,
                it.genericSalt || '-',
                it.category,
                it.batchNumber,
                it.rackLocation || '-',
                it.expiryDate ? new Date(it.expiryDate).toLocaleDateString() : '-',
                STATUS_BADGE[it.status]?.label || it.status,
                it.quantity,
                Number(it.price || 0).toFixed(2),
            ]
            if (isAdmin) {
                base.push(
                    Number(it.purchasePrice || 0).toFixed(2),
                    Number(it.retailValue || 0).toFixed(2),
                    Number(it.costValue || 0).toFixed(2),
                    it.supplierName
                )
            } else {
                base.push(Number(it.retailValue || 0).toFixed(2), it.supplierName)
            }
            return base
        })
        exportToCSV(`inventory-valuation-${new Date().toISOString().split('T')[0]}.csv`, headers, rows)
        toast.success('Inventory valuation CSV exported')
    }

    const handlePrint = () => {
        printReportDocument({
            title: 'Inventory Valuation & Stock Risk Report',
            subtitle: `Filter: ${statusFilter === 'all' ? 'All Batches' : STATUS_BADGE[statusFilter]?.label || statusFilter}`,
            pharmacy: settings,
            period: `As of ${new Date().toLocaleDateString()}`,
            kpis: [
                { label: 'Retail Stock Value', value: formatCurrency(summary.retailValue) },
                isAdmin
                    ? { label: 'Purchase Cost / Margin', value: `${formatCurrency(summary.costValue)} (${formatCurrency(summary.potentialMargin)})` }
                    : { label: 'Total SKUs / Units', value: `${summary.totalSKUs || 0} / ${summary.totalUnits || 0}` },
                { label: `Near Expiry (${summary.expiryAlertDays || 30}d)`, value: `${summary.nearExpiryCount || 0} (${formatCurrency(summary.nearExpiryValue)})` },
                { label: 'Expired / Out of Stock', value: `${summary.expiredCount || 0} exp / ${summary.outOfStockCount || 0} out` },
            ],
            columns: [
                { label: 'Medicine' },
                { label: 'Batch' },
                { label: 'Category' },
                { label: 'Expiry' },
                { label: 'Status' },
                { label: 'Qty', align: 'right' },
                { label: 'MRP', align: 'right' },
                { label: 'Retail Value', align: 'right' },
            ],
            rows: filtered.slice(0, 200).map((it) => [
                it.name,
                it.batchNumber || '-',
                it.category,
                it.expiryDate ? new Date(it.expiryDate).toLocaleDateString() : '-',
                STATUS_BADGE[it.status]?.label || it.status,
                it.quantity,
                formatCurrency(it.price),
                formatCurrency(it.retailValue),
            ]),
        })
    }

    return (
        <div className="space-y-1.5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                <ReportKpiCard
                    delay={0}
                    tone="teal"
                    label="Retail Stock Value"
                    value={formatCurrency(summary.retailValue)}
                    sub={`${summary.totalSKUs || 0} SKUs • ${summary.totalUnits || 0} units`}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
                        </svg>
                    }
                />
                {isAdmin ? (
                    <ReportKpiCard
                        delay={40}
                        tone="emerald"
                        label="Purchase Cost & Margin"
                        value={formatCurrency(summary.costValue)}
                        sub={`Est. Margin: ${formatCurrency(summary.potentialMargin)}`}
                        icon={
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                            </svg>
                        }
                    />
                ) : (
                    <ReportKpiCard
                        delay={40}
                        tone="sky"
                        label="Low & Out of Stock"
                        value={(summary.lowStockCount || 0) + (summary.outOfStockCount || 0)}
                        sub={`${summary.lowStockCount || 0} low • ${summary.outOfStockCount || 0} out`}
                        icon={
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                            </svg>
                        }
                    />
                )}
                <ReportKpiCard
                    delay={80}
                    tone="amber"
                    label={`Near Expiry (${summary.expiryAlertDays || 30}d)`}
                    value={formatCurrency(summary.nearExpiryValue)}
                    sub={`${summary.nearExpiryCount || 0} batches at risk`}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={120}
                    tone="rose"
                    label="Expired Stock Loss"
                    value={formatCurrency(summary.expiredLossValue)}
                    sub={`${summary.expiredCount || 0} expired • ${summary.outOfStockCount || 0} out of stock`}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                        </svg>
                    }
                />
            </div>

            {categories.length > 0 && (
                <div className="surface-card p-2.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="section-title text-sm text-slate-900">Category Stock Distribution</h3>
                            <p className="text-[11px] text-slate-500">
                                Click any category tile to filter stock batches below
                            </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                            {categoryFilter && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCategoryFilter('')
                                        setPage(1)
                                    }}
                                    className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-semibold hover:bg-teal-100 transition"
                                >
                                    {categoryFilter} ×
                                </button>
                            )}
                            <span className="pill font-mono text-[10px]">{categories.length} categories</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3 items-center">
                        <div className="rounded-xl border border-slate-200/75 bg-slate-50/40 p-2.5">
                            <InteractiveDonutChart
                                items={topDonutCats}
                                centerLabel="Retail"
                                emptyText="No category value data."
                            />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {categories.map((cat, idx) => {
                                const pct = totalCatValue > 0
                                    ? ((Number(cat.retailValue || 0) / totalCatValue) * 100).toFixed(1)
                                    : '0.0'
                                const isSelected = categoryFilter === cat.category
                                const dotColor = CAT_PALETTE[idx % CAT_PALETTE.length]
                                return (
                                    <button
                                        key={cat.category}
                                        type="button"
                                        onClick={() => {
                                            setCategoryFilter((prev) => (prev === cat.category ? '' : cat.category))
                                            setPage(1)
                                        }}
                                        className={`text-left rounded-xl border px-2.5 py-2 transition-all duration-150 ${
                                            isSelected
                                                ? 'border-teal-400 bg-teal-50/60 ring-2 ring-teal-500/20 shadow-sm'
                                                : 'border-slate-200/80 bg-white hover:border-teal-300 hover:-translate-y-0.5 hover:shadow-sm'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1.5">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                    className="h-2 w-2 rounded-full shrink-0"
                                                    style={{ backgroundColor: dotColor }}
                                                />
                                                <span className="text-xs font-semibold text-slate-800 truncate">
                                                    {cat.category}
                                                </span>
                                            </div>
                                            <span className="font-mono text-[10px] font-bold text-slate-500 shrink-0">
                                                {pct}%
                                            </span>
                                        </div>
                                        <p className="font-mono tabular-nums text-sm font-bold text-teal-700 mt-1">
                                            {formatCurrency(cat.retailValue)}
                                        </p>
                                        <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                                            {cat.skus} batches • {cat.units} units
                                        </p>
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div className="surface-card p-2.5 space-y-2">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                        {[
                            { id: 'all', label: `All (${items.length})` },
                            { id: 'low_stock', label: `Low Stock (${summary.lowStockCount || 0})` },
                            { id: 'out_of_stock', label: `Out (${summary.outOfStockCount || 0})` },
                            { id: 'near_expiry', label: `Near Expiry (${summary.nearExpiryCount || 0})` },
                            { id: 'expired', label: `Expired (${summary.expiredCount || 0})` },
                            { id: 'healthy', label: 'Healthy' },
                        ].map((pill) => (
                            <button
                                key={pill.id}
                                type="button"
                                onClick={() => {
                                    setStatusFilter(pill.id)
                                    setPage(1)
                                }}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                                    statusFilter === pill.id
                                        ? 'bg-teal-600 text-white border-teal-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                {pill.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value)
                                setPage(1)
                            }}
                            placeholder="Search medicine, salt, batch..."
                            className="input-field w-48 sm:w-56"
                        />
                        <button type="button" onClick={handlePrint} className="btn-secondary text-xs">
                            Print / PDF
                        </button>
                        <button type="button" onClick={handleExportCSV} className="btn-primary text-xs">
                            Export CSV
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2 px-2.5">Medicine & Salt</th>
                                <th className="text-left py-2 px-2.5">Batch / Rack</th>
                                <th className="text-left py-2 px-2.5">Expiry</th>
                                <th className="text-left py-2 px-2.5">Status</th>
                                <th className="text-right py-2 px-2.5">Qty</th>
                                <th className="text-right py-2 px-2.5">MRP</th>
                                <th className="text-right py-2 px-2.5">Retail Value</th>
                                {isAdmin && <th className="text-right py-2 px-2.5">Cost Value</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {paged.length === 0 ? (
                                <tr>
                                    <td colSpan={isAdmin ? 8 : 7} className="py-6 text-center text-xs text-slate-500">
                                        No stock batches match the selected filters.
                                    </td>
                                </tr>
                            ) : (
                                paged.map((it) => {
                                    const badge = STATUS_BADGE[it.status] || STATUS_BADGE.healthy
                                    return (
                                        <tr key={it._id} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                            <td className="py-2 px-2.5">
                                                <p className="font-semibold text-slate-800">{it.name}</p>
                                                <p className="text-[10px] text-slate-500">{it.genericSalt || it.category}</p>
                                            </td>
                                            <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600">
                                                {it.batchNumber || '-'}
                                                {it.rackLocation ? ` • ${it.rackLocation}` : ''}
                                            </td>
                                            <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600">
                                                {it.expiryDate ? new Date(it.expiryDate).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="py-2 px-2.5">
                                                <span className={`badge ${badge.cls} text-[10px]`}>{badge.label}</span>
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-800">
                                                {it.quantity}
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                                                {formatCurrency(it.price)}
                                            </td>
                                            <td className="py-2 px-2.5 text-right font-mono font-bold text-teal-700">
                                                {formatCurrency(it.retailValue)}
                                            </td>
                                            {isAdmin && (
                                                <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                                                    {formatCurrency(it.costValue)}
                                                </td>
                                            )}
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                <Pagination
                    page={safePage}
                    totalPages={totalPages}
                    total={filtered.length}
                    limit={limit}
                    limitOptions={[10, 15, 25, 50]}
                    onPageChange={setPage}
                    onLimitChange={(next) => {
                        setLimit(next)
                        setPage(1)
                    }}
                />
            </div>
        </div>
    )
}

export function StaffPerformanceTab({
    data,
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    onPresetApply,
    settings,
    toast,
}) {
    const summary = data?.summary || {}
    const staff = Array.isArray(data?.staff) ? data.staff : []
    const pay = summary.paymentTotals || {}
    const totalRev = Number(summary.totalRevenue || 0)
    const [shifts, setShifts] = useState([])

    useEffect(() => {
        shiftAPI
            .getAll()
            .then((res) => setShifts(res.data?.data || []))
            .catch(() => setShifts([]))
    }, [startDate, endDate])

    const periodText = startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Today'}` : 'All Time'

    const handleExportCSV = () => {
        exportToCSV(
            `staff-performance-${new Date().toISOString().split('T')[0]}.csv`,
            ['Staff Name', 'Role', 'Bills', 'Total Revenue', 'Avg Bill', 'Discount', 'Cash', 'Card', 'Digital', 'Cheque', 'Share %'],
            staff.map((s) => [
                s.staffName,
                s.role,
                s.billsCount,
                s.totalRevenue.toFixed(2),
                s.avgBillValue.toFixed(2),
                s.totalDiscount.toFixed(2),
                s.cash.toFixed(2),
                s.card.toFixed(2),
                s.digital.toFixed(2),
                s.cheque.toFixed(2),
                `${s.sharePct}%`,
            ])
        )
        toast.success('Staff performance CSV exported')
    }

    const handlePrint = () => {
        printReportDocument({
            title: 'Staff & Payment Mode Performance',
            pharmacy: settings,
            period: periodText,
            kpis: [
                { label: 'Total Bills', value: String(summary.totalBills || 0) },
                { label: 'Total Revenue', value: formatCurrency(summary.totalRevenue) },
                { label: 'Avg Bill Value', value: formatCurrency(summary.avgBillValue) },
                { label: 'Total Discount', value: formatCurrency(summary.totalDiscount) },
            ],
            columns: [
                { label: 'Staff' },
                { label: 'Role' },
                { label: 'Bills', align: 'right' },
                { label: 'Cash', align: 'right' },
                { label: 'Card', align: 'right' },
                { label: 'Digital', align: 'right' },
                { label: 'Revenue', align: 'right' },
                { label: 'Share', align: 'right' },
            ],
            rows: staff.map((s) => [
                s.staffName,
                s.role,
                s.billsCount,
                formatCurrency(s.cash),
                formatCurrency(s.card),
                formatCurrency(s.digital),
                formatCurrency(s.totalRevenue),
                `${s.sharePct}%`,
            ]),
        })
    }

    const paymentMethods = [
        {
            key: 'cash',
            label: 'Cash',
            val: Number(pay.cash || 0),
            hex: '#10b981',
            badgeCls: 'bg-emerald-50 border-emerald-100 text-emerald-700',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
            ),
        },
        {
            key: 'digital',
            label: 'Digital / UPI',
            val: Number(pay.digital || 0),
            hex: '#0d9488',
            badgeCls: 'bg-teal-50 border-teal-100 text-teal-700',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
            ),
        },
        {
            key: 'card',
            label: 'Card',
            val: Number(pay.card || 0),
            hex: '#0284c7',
            badgeCls: 'bg-sky-50 border-sky-100 text-sky-700',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
            ),
        },
        {
            key: 'cheque',
            label: 'Cheque',
            val: Number(pay.cheque || 0),
            hex: '#f59e0b',
            badgeCls: 'bg-amber-50 border-amber-100 text-amber-700',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
            ),
        },
    ]

    return (
        <div className="space-y-1.5">
            <div className="surface-card p-2.5 space-y-2">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
                    <div>
                        <h2 className="section-title text-base sm:text-lg text-slate-900">
                            Staff Counter &amp; Payment Mode Report
                        </h2>
                        <p className="text-[11px] text-slate-500">
                            Bill volume, average ticket size, and collection split by counter staff.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <DatePresetBar startDate={startDate} endDate={endDate} onApply={onPresetApply} />
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => onStartDateChange(e.target.value)}
                            className="input-field w-auto"
                        />
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => onEndDateChange(e.target.value)}
                            className="input-field w-auto"
                        />
                        <button type="button" onClick={handlePrint} className="btn-secondary text-xs">
                            Print / PDF
                        </button>
                        <button type="button" onClick={handleExportCSV} className="btn-primary text-xs">
                            Export CSV
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                <ReportKpiCard
                    delay={0}
                    tone="teal"
                    label="Total Revenue"
                    value={formatCurrency(summary.totalRevenue)}
                    sub={`${summary.totalBills || 0} completed bills`}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={40}
                    tone="sky"
                    label="Completed Bills"
                    value={summary.totalBills || 0}
                    sub={`${staff.length} active counters`}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={80}
                    tone="emerald"
                    label="Average Bill Value"
                    value={formatCurrency(summary.avgBillValue)}
                    sub="Mean ticket size"
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={120}
                    tone="amber"
                    label="Total Discount Given"
                    value={formatCurrency(summary.totalDiscount)}
                    sub="Counter discounts"
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                        </svg>
                    }
                />
            </div>

            {/* Payment Mode Split Studio */}
            <div className="surface-card p-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="section-title text-sm text-slate-900">Payment Mode Split</h3>
                        <p className="text-[11px] text-slate-500">
                            Collection breakdown across counter payment channels
                        </p>
                    </div>
                    <span className="pill font-mono text-[11px] bg-teal-50 text-teal-800">
                        Collected: {formatCurrency(totalRev)}
                    </span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-3 items-center">
                    <div className="rounded-xl border border-slate-200/75 bg-slate-50/40 p-2.5">
                        <InteractiveDonutChart
                            centerLabel="Collected"
                            emptyText="No payments recorded in this period."
                            items={paymentMethods.map((pm) => ({
                                label: pm.label,
                                value: pm.val,
                                color: pm.hex,
                            }))}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                        {paymentMethods.map((pm) => {
                            const pct = totalRev > 0 ? Math.round((pm.val / totalRev) * 100) : 0
                            const ringR = 15
                            const ringC = 2 * Math.PI * ringR
                            const dashOffset = ringC - (pct / 100) * ringC
                            return (
                                <div
                                    key={pm.key}
                                    className="rounded-xl border border-slate-200/80 bg-white p-2.5 flex items-center justify-between gap-2.5 hover:border-teal-300 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-150"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${pm.badgeCls}`}>
                                            {pm.icon}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-semibold text-slate-600 truncate">{pm.label}</p>
                                            <p className="font-mono tabular-nums text-sm font-bold text-slate-900 mt-0.5 truncate">
                                                {formatCurrency(pm.val)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="relative h-10 w-10 shrink-0 flex items-center justify-center">
                                        <svg viewBox="0 0 38 38" className="w-full h-full -rotate-90">
                                            <circle cx="19" cy="19" r={ringR} fill="none" stroke="#f1f5f9" strokeWidth="3.5" />
                                            <circle
                                                cx="19"
                                                cy="19"
                                                r={ringR}
                                                fill="none"
                                                stroke={pm.hex}
                                                strokeWidth="3.5"
                                                strokeLinecap="round"
                                                strokeDasharray={ringC}
                                                strokeDashoffset={dashOffset}
                                                className="transition-all duration-500"
                                            />
                                        </svg>
                                        <span className="absolute font-mono text-[9.5px] font-bold text-slate-700">
                                            {pct}%
                                        </span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>

            <div className="surface-card p-2.5">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2 px-2.5">Staff Member</th>
                                <th className="text-right py-2 px-2.5">Bills</th>
                                <th className="text-right py-2 px-2.5">Avg Bill</th>
                                <th className="text-right py-2 px-2.5">Cash</th>
                                <th className="text-right py-2 px-2.5">Card</th>
                                <th className="text-right py-2 px-2.5">Digital</th>
                                <th className="text-right py-2 px-2.5">Discount</th>
                                <th className="text-right py-2 px-2.5">Total Revenue</th>
                                <th className="text-right py-2 px-2.5">Share</th>
                            </tr>
                        </thead>
                        <tbody>
                            {staff.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-6 text-center text-xs text-slate-500">
                                        No completed sales in the selected period.
                                    </td>
                                </tr>
                            ) : (
                                staff.map((s) => (
                                    <tr key={s.staffId} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                        <td className="py-2 px-2.5">
                                            <span className="font-semibold text-slate-800">{s.staffName}</span>
                                            <span className="ml-1.5 pill text-[10px] capitalize">{s.role}</span>
                                        </td>
                                        <td className="py-2 px-2.5 text-right font-mono">{s.billsCount}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{formatCurrency(s.avgBillValue)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{formatCurrency(s.cash)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{formatCurrency(s.card)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{formatCurrency(s.digital)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono text-amber-700">{formatCurrency(s.totalDiscount)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono font-bold text-teal-700">{formatCurrency(s.totalRevenue)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{s.sharePct}%</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Cash Drawer & Shift Closing History */}
            <div className="surface-card p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Cash Drawer &amp; Shift Closing Tally
                    </h3>
                    <span className="pill text-[10px]">{shifts.length} shifts</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead className="table-head-sticky">
                            <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2 px-2.5">Staff</th>
                                <th className="text-left py-2 px-2.5">Opened / Closed</th>
                                <th className="text-right py-2 px-2.5">Opening</th>
                                <th className="text-right py-2 px-2.5">Cash Sales</th>
                                <th className="text-right py-2 px-2.5">UPI / Card</th>
                                <th className="text-right py-2 px-2.5">Expected</th>
                                <th className="text-right py-2 px-2.5">Actual</th>
                                <th className="text-right py-2 px-2.5">Diff</th>
                                <th className="text-center py-2 px-2.5">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {shifts.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-6 text-center text-slate-400">
                                        No cash drawer shifts recorded yet. Open a shift from POS Billing!
                                    </td>
                                </tr>
                            ) : (
                                shifts.map((sh) => (
                                    <tr key={sh._id} className="table-row border-b border-slate-100 last:border-b-0">
                                        <td className="py-2 px-2.5 font-semibold text-slate-800">{sh.staffName}</td>
                                        <td className="py-2 px-2.5 text-[11px] text-slate-500 whitespace-nowrap">
                                            <div>{new Date(sh.openedAt).toLocaleString()}</div>
                                            {sh.closedAt && <div className="text-slate-400">→ {new Date(sh.closedAt).toLocaleString()}</div>}
                                        </td>
                                        <td className="py-2 px-2.5 text-right font-mono">{formatCurrency(sh.openingCash)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono text-emerald-700">{formatCurrency(sh.cashSales)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono text-slate-600">
                                            {formatCurrency(Number(sh.digitalSales || 0) + Number(sh.cardSales || 0))}
                                        </td>
                                        <td className="py-2 px-2.5 text-right font-mono font-semibold">{formatCurrency(sh.expectedCash)}</td>
                                        <td className="py-2 px-2.5 text-right font-mono font-semibold">
                                            {sh.status === 'closed' ? formatCurrency(sh.actualCash) : '—'}
                                        </td>
                                        <td
                                            className={`py-2 px-2.5 text-right font-mono font-bold ${
                                                sh.status !== 'closed'
                                                    ? 'text-slate-400'
                                                    : Number(sh.difference || 0) === 0
                                                      ? 'text-emerald-700'
                                                      : 'text-rose-600'
                                            }`}
                                        >
                                            {sh.status === 'closed' ? formatCurrency(sh.difference) : '—'}
                                        </td>
                                        <td className="py-2 px-2.5 text-center">
                                            <span className={`badge text-[10px] capitalize ${sh.status === 'closed' ? 'badge-success' : 'badge-warning'}`}>
                                                {sh.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

export function ReturnsAuditTab({
    data,
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    onPresetApply,
    settings,
    toast,
}) {
    const [search, setSearch] = useState('')
    const [viewMode, setViewMode] = useState('returns')
    const summary = data?.summary || {}
    const returnEntries = Array.isArray(data?.returnEntries) ? data.returnEntries : []
    const cancelledSales = Array.isArray(data?.cancelledSales) ? data.cancelledSales : []

    const q = search.trim().toLowerCase()
    const filteredReturns = returnEntries.filter((r) => {
        if (!q) return true
        return (
            String(r.billNumber || '').toLowerCase().includes(q) ||
            String(r.customerName || '').toLowerCase().includes(q) ||
            String(r.itemsSummary || '').toLowerCase().includes(q) ||
            String(r.reason || '').toLowerCase().includes(q)
        )
    })
    const filteredCancelled = cancelledSales.filter((s) => {
        if (!q) return true
        return (
            String(s.billNumber || '').toLowerCase().includes(q) ||
            String(s.customerName || '').toLowerCase().includes(q) ||
            String(s.staffName || '').toLowerCase().includes(q)
        )
    })
    const totalAuditEvents = (summary.totalReturnEvents || 0) + (summary.cancelledBillsCount || 0)

    const periodText = startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Today'}` : 'All Time'

    const handleExportCSV = () => {
        exportToCSV(
            `returns-audit-${new Date().toISOString().split('T')[0]}.csv`,
            ['Date', 'Bill #', 'Customer', 'Items Returned', 'Units', 'Reason', 'Processed By', 'Refund Amount'],
            filteredReturns.map((r) => [
                new Date(r.returnedAt).toLocaleString(),
                r.billNumber,
                r.customerName,
                r.itemsSummary,
                r.returnedUnits,
                r.reason,
                r.processedBy,
                Number(r.refundAmount || 0).toFixed(2),
            ])
        )
        toast.success('Returns & refunds audit CSV exported')
    }

    const handlePrint = () => {
        printReportDocument({
            title: 'Returns, Refunds & Cancelled Bills Audit',
            pharmacy: settings,
            period: periodText,
            kpis: [
                { label: 'Return Events', value: String(summary.totalReturnEvents || 0) },
                { label: 'Returned Units', value: String(summary.totalReturnedUnits || 0) },
                { label: 'Total Refunded', value: formatCurrency(summary.totalRefundedAmount) },
                { label: 'Cancelled Bills', value: `${summary.cancelledBillsCount || 0} (${formatCurrency(summary.cancelledBillsValue)})` },
            ],
            columns: [
                { label: 'Date' },
                { label: 'Bill #' },
                { label: 'Customer' },
                { label: 'Items Returned' },
                { label: 'Reason' },
                { label: 'By' },
                { label: 'Units', align: 'right' },
                { label: 'Refund', align: 'right' },
            ],
            rows: filteredReturns.map((r) => [
                new Date(r.returnedAt).toLocaleDateString(),
                r.billNumber,
                r.customerName,
                r.itemsSummary,
                r.reason,
                r.processedBy,
                r.returnedUnits,
                formatCurrency(r.refundAmount),
            ]),
        })
    }

    return (
        <div className="space-y-1.5">
            {/* Toolbar Card */}
            <div className="surface-card p-2.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="section-title text-base text-slate-900">
                                Returns, Refunds &amp; Cancelled Bills Audit
                            </h2>
                            <span className={`badge text-[10px] ${totalAuditEvents === 0 ? 'badge-success' : 'badge-warning'}`}>
                                {totalAuditEvents === 0 ? 'All Clear' : `${totalAuditEvents} Audit Events`}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Track every partial return, refund amount, reason, and voided bill.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button type="button" onClick={handlePrint} className="btn-secondary text-xs">
                            Print / PDF
                        </button>
                        <button type="button" onClick={handleExportCSV} className="btn-primary text-xs">
                            Export CSV
                        </button>
                    </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <DatePresetBar startDate={startDate} endDate={endDate} onApply={onPresetApply} />
                    <div className="flex flex-wrap items-center gap-1.5">
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => onStartDateChange(e.target.value)}
                            className="input-field w-36"
                        />
                        <span className="text-slate-400 text-xs font-semibold">to</span>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => onEndDateChange(e.target.value)}
                            className="input-field w-36"
                        />
                    </div>
                </div>
            </div>

            {/* Row 1: 4 Audit KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                <ReportKpiCard
                    delay={0}
                    tone="amber"
                    label="Return Events"
                    value={summary.totalReturnEvents || 0}
                    sub="Partial return transactions"
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={40}
                    tone="sky"
                    label="Returned Units"
                    value={summary.totalReturnedUnits || 0}
                    sub="Restored to inventory"
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={80}
                    tone="rose"
                    label="Total Refunded"
                    value={formatCurrency(summary.totalRefundedAmount)}
                    sub="Issued to customers"
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={120}
                    tone="violet"
                    label="Cancelled Bills"
                    value={summary.cancelledBillsCount || 0}
                    sub={`Value: ${formatCurrency(summary.cancelledBillsValue)}`}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                        </svg>
                    }
                />
            </div>

            {/* Unified Segmented Audit Log Card */}
            <div className="surface-card p-2.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start">
                        <button
                            type="button"
                            onClick={() => setViewMode('returns')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                                viewMode === 'returns'
                                    ? 'bg-teal-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Partial Returns ({filteredReturns.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('cancelled')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                                viewMode === 'cancelled'
                                    ? 'bg-teal-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Cancelled Bills ({filteredCancelled.length})
                        </button>
                    </div>

                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search bill #, customer, medicine, reason..."
                        className="input-field sm:w-64"
                    />
                </div>

                {viewMode === 'returns' ? (
                    filteredReturns.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 py-7 px-4 text-center space-y-1.5">
                            <span className="mx-auto h-9 w-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                </svg>
                            </span>
                            <p className="text-xs font-semibold text-slate-800">All Clear — Zero Partial Returns</p>
                            <p className="text-[11px] text-slate-500">
                                No return or refund transactions match the selected period.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                        <th className="text-left py-2 px-2.5">Date</th>
                                        <th className="text-left py-2 px-2.5">Bill #</th>
                                        <th className="text-left py-2 px-2.5">Customer</th>
                                        <th className="text-left py-2 px-2.5">Items Returned</th>
                                        <th className="text-left py-2 px-2.5">Reason</th>
                                        <th className="text-left py-2 px-2.5">Processed By</th>
                                        <th className="text-right py-2 px-2.5">Units</th>
                                        <th className="text-right py-2 px-2.5">Refund</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredReturns.map((r, idx) => (
                                        <tr key={`${r.billNumber}-${idx}`} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                            <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600">
                                                {new Date(r.returnedAt).toLocaleDateString()}
                                            </td>
                                            <td className="py-2 px-2.5 font-mono font-semibold text-teal-700">{r.billNumber}</td>
                                            <td className="py-2 px-2.5 text-slate-800">{r.customerName}</td>
                                            <td className="py-2 px-2.5 text-slate-700">{r.itemsSummary || '-'}</td>
                                            <td className="py-2 px-2.5 text-slate-500">{r.reason}</td>
                                            <td className="py-2 px-2.5 text-slate-600">{r.processedBy}</td>
                                            <td className="py-2 px-2.5 text-right font-mono">{r.returnedUnits}</td>
                                            <td className="py-2 px-2.5 text-right font-mono font-bold text-rose-600">
                                                {formatCurrency(r.refundAmount)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )
                ) : filteredCancelled.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 py-7 px-4 text-center space-y-1.5">
                        <span className="mx-auto h-9 w-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                        </span>
                        <p className="text-xs font-semibold text-slate-800">All Clear — Zero Cancelled Bills</p>
                        <p className="text-[11px] text-slate-500">
                            No voided or cancelled invoices recorded in the selected period.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                    <th className="text-left py-2 px-2.5">Date</th>
                                    <th className="text-left py-2 px-2.5">Bill #</th>
                                    <th className="text-left py-2 px-2.5">Customer</th>
                                    <th className="text-left py-2 px-2.5">Staff</th>
                                    <th className="text-left py-2 px-2.5">Payment</th>
                                    <th className="text-right py-2 px-2.5">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCancelled.map((s) => (
                                    <tr key={s._id} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                        <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600">
                                            {new Date(s.date).toLocaleDateString()}
                                        </td>
                                        <td className="py-2 px-2.5 font-mono font-semibold text-rose-700">{s.billNumber}</td>
                                        <td className="py-2 px-2.5 text-slate-800">{s.customerName}</td>
                                        <td className="py-2 px-2.5 text-slate-600">{s.staffName}</td>
                                        <td className="py-2 px-2.5 uppercase text-[10px] text-slate-600">{s.paymentMethod}</td>
                                        <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-800">
                                            {formatCurrency(s.totalAmount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    )
}
