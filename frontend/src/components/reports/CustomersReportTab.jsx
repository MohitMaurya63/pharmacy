import React, { useState, useMemo, useEffect } from 'react'
import { formatCurrency } from '../../utils/format'
import { exportToCSV } from '../../utils/csvExport'
import Pagination from '../common/Pagination'
import { InteractiveColumnChart, InteractiveDonutChart } from './ReportCharts'

export default function CustomersReportTab({
    data,
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    onPresetApply,
    toast,
}) {
    const [search, setSearch] = useState('')
    const [segmentFilter, setSegmentFilter] = useState('all')
    const [hoveredVipIdx, setHoveredVipIdx] = useState(null)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)

    const summary = data?.summary || {}
    const topCustomers = Array.isArray(data?.topCustomers) ? data.topCustomers : []
    const ledger = Array.isArray(data?.customerLedger) ? data.customerLedger : []

    const filteredLedger = useMemo(() => {
        const q = search.trim().toLowerCase()
        return ledger.filter((c) => {
            if (segmentFilter === 'repeat' && c.ordersCount < 2) return false
            if (segmentFilter === 'single' && c.ordersCount !== 1) return false
            if (segmentFilter === 'inactive' && c.ordersCount > 0) return false
            if (!q) return true
            return (
                String(c.name || '').toLowerCase().includes(q) ||
                String(c.phone || '').toLowerCase().includes(q) ||
                String(c.chronicCondition || '').toLowerCase().includes(q)
            )
        })
    }, [ledger, search, segmentFilter])

    useEffect(() => {
        setPage(1)
    }, [search, segmentFilter, data])

    const totalPages = Math.max(1, Math.ceil(filteredLedger.length / limit))
    const paginatedLedger = filteredLedger.slice((page - 1) * limit, page * limit)

    const applyPreset = (preset) => {
        const today = new Date()
        const fmt = (d) => d.toISOString().split('T')[0]
        if (preset === 'today') {
            onPresetApply(fmt(today), fmt(today))
        } else if (preset === '7d') {
            const s = new Date(today)
            s.setDate(s.getDate() - 6)
            onPresetApply(fmt(s), fmt(today))
        } else if (preset === 'month') {
            const s = new Date(today.getFullYear(), today.getMonth(), 1)
            onPresetApply(fmt(s), fmt(today))
        } else {
            onPresetApply('', '')
        }
    }

    const totalChannelRev = Math.max(
        1,
        Number(summary.repeatRevenue || 0) + Number(summary.oneTimeRevenue || 0) + Number(summary.walkInRevenue || 0)
    )
    const maxTopSpend = Math.max(...topCustomers.map((c) => Number(c.totalSpent || 0)), 1)

    const handleExportCSV = () => {
        exportToCSV(
            'customer-insights-report.csv',
            ['Customer', 'Phone', 'Chronic Condition', 'Refill Cycle (Days)', 'Orders', 'Total Spent', 'Avg Order', 'Discounts', 'Last Visit'],
            filteredLedger.map((c) => [
                c.name,
                c.phone,
                c.chronicCondition || '',
                c.refillCycleDays || 30,
                c.ordersCount,
                c.totalSpent,
                c.avgOrderValue,
                c.totalDiscount,
                c.lastVisit ? new Date(c.lastVisit).toLocaleDateString() : 'Never',
            ])
        )
        toast.success('Exported customer-insights-report.csv')
    }

    return (
        <div className="space-y-4">
            {/* Header & Date Presets */}
            <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">Customer Insights &amp; Retention Report</h3>
                        <span className="pill bg-teal-50 text-teal-700 text-[10px]">
                            {summary.retentionRatePct || 0}% Retention
                        </span>
                    </div>
                    <p className="text-xs text-slate-500">
                        Track VIP buyers, repeat chronic patients vs walk-in revenue, and lifetime spend.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                        {[
                            { id: 'today', label: 'Today' },
                            { id: '7d', label: '7D' },
                            { id: 'month', label: 'This Month' },
                            { id: 'all', label: 'All Time' },
                        ].map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => applyPreset(p.id)}
                                className="px-2.5 py-1 rounded-lg font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition"
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => onStartDateChange(e.target.value)}
                        className="input-field w-36 text-xs"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => onEndDateChange(e.target.value)}
                        className="input-field w-36 text-xs"
                    />
                    <button type="button" onClick={handleExportCSV} className="btn-primary text-xs">
                        Export CSV
                    </button>
                </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Registered Customers</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 font-mono">{summary.totalCustomers || 0}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{summary.activeBuyers || 0} active buyers</p>
                </div>
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Repeat Buyers (2+)</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1 font-mono">{summary.repeatBuyers || 0}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{summary.retentionRatePct || 0}% retention rate</p>
                </div>
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Top VIP Customer</p>
                    <p className="text-lg font-bold text-teal-700 mt-1 truncate" title={summary.topCustomerName}>
                        {summary.topCustomerName || '-'}
                    </p>
                    <p className="text-[11px] font-mono text-slate-600 mt-0.5">
                        {formatCurrency(summary.topCustomerSpend || 0)} spent
                    </p>
                </div>
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Avg. Spend / Buyer</p>
                    <p className="text-2xl font-bold text-sky-700 mt-1 font-mono">
                        {formatCurrency(summary.avgSpendPerBuyer || 0)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {summary.walkInOrders || 0} walk-in bills
                    </p>
                </div>
            </div>

            {/* VIP Column Chart + Retention Donut Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="surface-card p-3.5 space-y-2.5 lg:col-span-7">
                    <div className="flex items-center justify-between">
                        <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Top VIP Customers</h4>
                            <p className="text-[11px] text-slate-400">Hover bars to inspect spend &amp; visit frequency</p>
                        </div>
                        <span className="pill bg-teal-50 text-teal-700 text-[10px]">Top {Math.min(8, topCustomers.length)}</span>
                    </div>
                    <InteractiveColumnChart
                        items={topCustomers.slice(0, 8).map((c) => ({
                            label: c.name.split(' ')[0],
                            fullLabel: c.name,
                            value: Number(c.totalSpent || 0),
                            sub: `${c.ordersCount} bills • Avg ${formatCurrency(c.avgOrderValue)}`,
                        }))}
                        activeIdx={hoveredVipIdx}
                        onHover={setHoveredVipIdx}
                        formatMetric={(v) => formatCurrency(v)}
                        height={175}
                        emptyText="No customer-linked bills in this period."
                    />
                </div>

                <div className="surface-card p-3.5 flex flex-col justify-between lg:col-span-5">
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Revenue by Buyer Segment</h4>
                            <p className="text-[11px] text-slate-400">Hover slices for exact channel share</p>
                        </div>
                        <span className="pill text-[10px]">Retention Split</span>
                    </div>
                    <InteractiveDonutChart
                        centerLabel="REVENUE"
                        items={[
                            {
                                label: 'Repeat Buyers (2+)',
                                value: Number(summary.repeatRevenue || 0),
                                sub: `${summary.repeatBuyers || 0} patients`,
                            },
                            {
                                label: 'Single-Visit',
                                value: Number(summary.oneTimeRevenue || 0),
                                sub: `${Math.max(0, (summary.activeBuyers || 0) - (summary.repeatBuyers || 0))} patients`,
                            },
                            {
                                label: 'Walk-In Counter',
                                value: Number(summary.walkInRevenue || 0),
                                sub: `${summary.walkInOrders || 0} bills`,
                            },
                        ].filter((s) => s.value > 0)}
                    />
                </div>
            </div>

            {/* Full Customer Ledger */}
            <div className="surface-card p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
                        {[
                            { id: 'all', label: `All (${ledger.length})` },
                            { id: 'repeat', label: `Repeat (${summary.repeatBuyers || 0})` },
                            { id: 'single', label: '1-Time' },
                            { id: 'inactive', label: 'No Orders' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setSegmentFilter(tab.id)}
                                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                                    segmentFilter === tab.id ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <input
                        type="text"
                        placeholder="Search customer, phone, chronic note..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input-field w-full sm:w-64 text-xs"
                    />
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2 px-2">Customer</th>
                                <th className="text-left py-2 px-2">Phone</th>
                                <th className="text-left py-2 px-2">Chronic / Refill</th>
                                <th className="text-center py-2 px-2">Orders</th>
                                <th className="text-right py-2 px-2">Avg. Order</th>
                                <th className="text-right py-2 px-2">Discounts</th>
                                <th className="text-right py-2 px-2">Total Spent</th>
                                <th className="text-left py-2 px-2">Last Visit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedLedger.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-8 text-xs text-slate-500">
                                        No customers match this filter.
                                    </td>
                                </tr>
                            ) : (
                                paginatedLedger.map((c) => (
                                    <tr key={c._id} className="table-row border-b border-slate-100">
                                        <td className="py-2 px-2 text-xs font-semibold text-slate-900">{c.name}</td>
                                        <td className="py-2 px-2 text-xs font-mono text-slate-600">{c.phone || '-'}</td>
                                        <td className="py-2 px-2 text-xs text-slate-500">
                                            {c.chronicCondition ? `${c.chronicCondition} (${c.refillCycleDays}d)` : `${c.refillCycleDays}d cycle`}
                                        </td>
                                        <td className="py-2 px-2 text-center font-mono text-xs">{c.ordersCount}</td>
                                        <td className="py-2 px-2 text-right font-mono text-xs text-slate-600">
                                            {formatCurrency(c.avgOrderValue)}
                                        </td>
                                        <td className="py-2 px-2 text-right font-mono text-xs text-amber-700">
                                            {formatCurrency(c.totalDiscount)}
                                        </td>
                                        <td className="py-2 px-2 text-right font-mono text-xs font-bold text-teal-700">
                                            {formatCurrency(c.totalSpent)}
                                        </td>
                                        <td className="py-2 px-2 text-xs text-slate-500 whitespace-nowrap">
                                            {c.lastVisit ? new Date(c.lastVisit).toLocaleDateString() : '-'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <Pagination
                    page={page}
                    totalPages={totalPages}
                    total={filteredLedger.length}
                    limit={limit}
                    limitOptions={[10, 25, 50]}
                    onPageChange={setPage}
                    onLimitChange={(nextLimit) => {
                        setLimit(nextLimit)
                        setPage(1)
                    }}
                />
            </div>
        </div>
    )
}
