import React, { useState } from 'react'
import { formatCurrency } from '../../utils/format'
import {
    ReportKpiCard,
    InteractiveAreaChart,
    InteractiveDonutChart,
    CategoryStackedBento,
    InteractiveColumnChart,
} from './ReportCharts'

const renderDeltaBadge = (pct, suffix) => {
    if (pct === null || pct === undefined) {
        return <span className="badge badge-info text-[10px]">New</span>
    }
    const positive = Number(pct) >= 0
    return (
        <span className={`badge text-[10px] ${positive ? 'badge-success' : 'badge-danger'}`}>
            {positive ? '+' : ''}{pct}% {suffix}
        </span>
    )
}

export default function ReportsOverviewTab({
    data,
    trendDays,
    onTrendDaysChange,
    isAdmin,
    onExportCSV,
    onPrint,
}) {
    const [medMetric, setMedMetric] = useState('revenue')
    const [hoveredMedIdx, setHoveredMedIdx] = useState(null)

    if (!data) return null

    const trendRaw = Array.isArray(data.revenueTrend) ? data.revenueTrend : []
    const trendData = trendRaw.map((d) => ({
        label: d.label || d.date,
        shortLabel: d.label || d.date,
        value: Number(d.revenue || 0),
        meta: `${d.count || 0} bills`,
    }))
    const periodRevenue = trendRaw.reduce((s, d) => s + Number(d.revenue || 0), 0)
    const avgDaily = trendRaw.length > 0 ? periodRevenue / trendRaw.length : 0
    const peakDay = trendRaw.reduce(
        (best, d) => (Number(d.revenue || 0) > Number(best.revenue || 0) ? d : best),
        { label: '-', revenue: 0 }
    )

    const paymentItems = (Array.isArray(data.paymentBreakdown) ? data.paymentBreakdown : []).map((p) => ({
        label: p.method === 'digital' ? 'Digital / UPI' : p.method,
        value: Number(p.amount || 0),
        sub: `${p.count || 0} bills`,
    }))

    const categoryItems = (Array.isArray(data.categoryBreakdown) ? data.categoryBreakdown : [])
        .slice(0, 6)
        .map((c) => ({
            label: c.category,
            value: Number(c.totalValue || 0),
            sub: `${c.count} SKUs • ${c.totalStock} units`,
            pct: c.percentage,
        }))

    const topMeds = Array.isArray(data.topSellingMedicines) ? data.topSellingMedicines : []
    const colItems = topMeds.map((m) => ({
        label: m.name,
        value: medMetric === 'quantity' ? Number(m.quantity || 0) : Number(m.revenue || 0),
        sub: medMetric === 'quantity' ? formatCurrency(m.revenue) : `${m.quantity || 0} units sold`,
    }))

    const rankStyle = (idx) => {
        if (idx === 0) return 'bg-amber-50 border-amber-200 text-amber-800'
        if (idx === 1) return 'bg-slate-100 border-slate-300 text-slate-700'
        if (idx === 2) return 'bg-orange-50 border-orange-200 text-orange-800'
        return 'bg-teal-50/70 border-teal-200/70 text-teal-800'
    }

    return (
        <div className="space-y-1.5">
            {/* Row 1: 4 Executive KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                <ReportKpiCard
                    delay={0}
                    tone="teal"
                    label="Daily Revenue"
                    value={formatCurrency(data.dailyRevenue)}
                    sub={`${data.dailySalesCount || 0} bills today`}
                    badge={renderDeltaBadge(data.dailyGrowthPct, 'vs yest.')}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={50}
                    tone="sky"
                    label="Monthly Revenue"
                    value={formatCurrency(data.monthlyRevenue)}
                    sub={`${data.monthlySalesCount || 0} bills this month`}
                    badge={renderDeltaBadge(data.monthlyGrowthPct, 'vs last mo')}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
                        </svg>
                    }
                />
                <ReportKpiCard
                    delay={100}
                    tone="emerald"
                    label="Inventory Value"
                    value={formatCurrency(data.totalInventoryValue)}
                    sub={`${data.totalMedicines || 0} SKUs • ${data.lowStockCount || 0} low stock`}
                    badge={<span className="pill font-mono text-[10px]">{data.activeSuppliersCount || 0} suppliers</span>}
                    icon={
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
                        </svg>
                    }
                />
                {isAdmin ? (
                    <ReportKpiCard
                        delay={150}
                        tone={(data.monthlyProfit || 0) >= 0 ? 'violet' : 'rose'}
                        label="Monthly Cashflow"
                        value={formatCurrency(data.monthlyProfit)}
                        sub={`PO Spend: ${formatCurrency(data.monthlyPurchaseCost)}`}
                        badge={<span className="pill font-mono text-[10px]">{data.pendingPurchasesCount || 0} POs due</span>}
                        icon={
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                            </svg>
                        }
                    />
                ) : (
                    <ReportKpiCard
                        delay={150}
                        tone={(data.expiredCount || 0) > 0 || (data.outOfStockCount || 0) > 0 ? 'rose' : 'amber'}
                        label="Stock & Expiry Health"
                        value={`${data.expiringCount || 0} Expiring`}
                        sub={`${data.outOfStockCount || 0} out of stock • ${data.expiredCount || 0} expired`}
                        badge={<span className="badge badge-warning text-[10px]">{data.expiryAlertDays || 30}d window</span>}
                        icon={
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        }
                    />
                )}
            </div>

            {/* Row 2: Interactive Revenue Trend Area Chart + Payment Split Donut */}
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-1.5">
                <div className="surface-card p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="section-title text-sm sm:text-base text-slate-900">
                                Revenue Trend ({trendDays} Days)
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                Total: <strong className="font-mono text-slate-800">{formatCurrency(periodRevenue)}</strong>
                                {' • '}Avg/Day: <strong className="font-mono text-slate-800">{formatCurrency(avgDaily)}</strong>
                                {' • '}Peak: <strong className="font-mono text-teal-700">{peakDay.label} ({formatCurrency(peakDay.revenue)})</strong>
                            </p>
                        </div>
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                            {[7, 14, 30].map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => onTrendDaysChange(d)}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                                        trendDays === d
                                            ? 'bg-teal-600 text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {d}D
                                </button>
                            ))}
                        </div>
                    </div>
                    <InteractiveAreaChart data={trendData} height={185} />
                </div>

                <div className="surface-card p-2.5 flex flex-col justify-between space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <h2 className="section-title text-sm sm:text-base text-slate-900">
                                Monthly Payment Split
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                Hover slices for exact channel share
                            </p>
                        </div>
                        <span className="pill font-mono text-[10px]">{data.monthlySalesCount || 0} bills</span>
                    </div>
                    <div className="my-auto py-1">
                        <InteractiveDonutChart
                            items={paymentItems}
                            centerLabel="Month"
                            emptyText="No completed sales recorded this month."
                        />
                    </div>
                </div>
            </div>

            {/* Row 3: Inventory by Category (Stacked Bento) + Top Selling Medicines (Column Chart & Podium) */}
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-1.5">
                <div className="surface-card p-2.5 flex flex-col justify-between space-y-2">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h2 className="section-title text-sm sm:text-base text-slate-900">
                                    Inventory Value by Category
                                </h2>
                                <p className="text-[11px] text-slate-500">
                                    Top drug shelves by retail stock share
                                </p>
                            </div>
                            <span className="pill font-mono text-[10px]">{data.totalMedicines || 0} SKUs</span>
                        </div>
                        <CategoryStackedBento
                            items={categoryItems}
                            totalValue={data.totalInventoryValue}
                        />
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                            Showing top {categoryItems.length} shelves
                            {Number(data.totalInventoryValue || 0) -
                                categoryItems.reduce((s, it) => s + Number(it.value || 0), 0) >
                            1
                                ? ' + remaining balance'
                                : ''}
                        </span>
                        <span className="font-mono font-semibold text-teal-700">
                            Total: {formatCurrency(data.totalInventoryValue)}
                        </span>
                    </div>
                </div>

                <div className="surface-card p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="section-title text-sm sm:text-base text-slate-900">
                                Top Selling Medicines
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                Interactive {medMetric === 'revenue' ? 'revenue' : 'units sold'} comparison
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setMedMetric('revenue')}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                                        medMetric === 'revenue'
                                            ? 'bg-teal-600 text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Revenue
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMedMetric('quantity')}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                                        medMetric === 'quantity'
                                            ? 'bg-teal-600 text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Qty
                                </button>
                            </div>
                            <button type="button" onClick={onPrint} className="btn-secondary text-xs">
                                Print / PDF
                            </button>
                            <button type="button" onClick={onExportCSV} className="btn-primary text-xs">
                                Export CSV
                            </button>
                        </div>
                    </div>

                    <InteractiveColumnChart
                        key={medMetric}
                        items={colItems}
                        activeIdx={hoveredMedIdx}
                        onHover={setHoveredMedIdx}
                        formatMetric={(v) => (medMetric === 'quantity' ? `${v} units` : formatCurrency(v))}
                        height={144}
                        emptyText="No completed medicine sales recorded yet."
                    />

                    {topMeds.length > 0 && (
                        <div
                            className="space-y-1 pt-1 border-t border-slate-100"
                            onMouseLeave={() => setHoveredMedIdx(null)}
                        >
                            {topMeds.map((med, idx) => {
                                const isHovered = hoveredMedIdx === idx
                                return (
                                    <div
                                        key={`${med.name}-${idx}`}
                                        onMouseEnter={() => setHoveredMedIdx(idx)}
                                        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer transition ${
                                            isHovered ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span
                                                className={`h-5 w-5 rounded-md border font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${rankStyle(idx)}`}
                                            >
                                                #{idx + 1}
                                            </span>
                                            <span className="font-semibold text-slate-800 truncate">{med.name}</span>
                                        </div>
                                        <div className="flex items-center gap-2.5 shrink-0">
                                            <span className="pill font-mono text-[10px]">
                                                {med.quantity} sold
                                            </span>
                                            <span className="font-mono font-bold text-teal-700 w-24 text-right">
                                                {formatCurrency(med.revenue)}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
