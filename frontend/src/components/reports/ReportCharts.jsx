import React, { useState, useId } from 'react'
import { formatCurrency } from '../../utils/format'

const KPI_TONES = {
    teal: {
        bar: 'from-teal-500 to-emerald-500',
        iconBg: 'bg-teal-50 border-teal-100 text-teal-700',
        value: 'text-slate-900',
    },
    sky: {
        bar: 'from-sky-500 to-cyan-500',
        iconBg: 'bg-sky-50 border-sky-100 text-sky-700',
        value: 'text-slate-900',
    },
    emerald: {
        bar: 'from-emerald-500 to-teal-500',
        iconBg: 'bg-emerald-50 border-emerald-100 text-emerald-700',
        value: 'text-emerald-700',
    },
    amber: {
        bar: 'from-amber-500 to-orange-400',
        iconBg: 'bg-amber-50 border-amber-100 text-amber-700',
        value: 'text-amber-700',
    },
    rose: {
        bar: 'from-rose-500 to-pink-500',
        iconBg: 'bg-rose-50 border-rose-100 text-rose-700',
        value: 'text-rose-600',
    },
    violet: {
        bar: 'from-violet-500 to-indigo-500',
        iconBg: 'bg-violet-50 border-violet-100 text-violet-700',
        value: 'text-slate-900',
    },
}

export function ReportKpiCard({ label, value, sub, badge, icon, tone = 'teal', delay = 0 }) {
    const t = KPI_TONES[tone] || KPI_TONES.teal
    return (
        <div
            style={{ animationDelay: `${delay}ms` }}
            className="animate-report-enter relative overflow-hidden rounded-xl bg-white border border-slate-200/90 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-md hover:-translate-y-0.5 transition-all duration-150"
        >
            <div className={`absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r ${t.bar}`} />
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    {icon && (
                        <span className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 ${t.iconBg}`}>
                            {icon}
                        </span>
                    )}
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                        {label}
                    </p>
                </div>
                {badge && <div className="shrink-0">{badge}</div>}
            </div>
            <p className={`font-mono tabular-nums text-lg font-bold tracking-tight mt-1.5 ${t.value}`}>
                {value}
            </p>
            {sub && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{sub}</p>}
        </div>
    )
}

const buildSmoothPath = (pts) => {
    if (pts.length === 0) return ''
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
    let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`
    for (let i = 0; i < pts.length - 1; i += 1) {
        const p0 = pts[i]
        const p1 = pts[i + 1]
        const cx = ((p0.x + p1.x) / 2).toFixed(2)
        d += ` C ${cx} ${p0.y.toFixed(2)}, ${cx} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`
    }
    return d
}

export function InteractiveAreaChart({
    data = [],
    height = 190,
    emptyText = 'No revenue data available for this period.',
    accent = '#0d9488',
}) {
    const [hoverIdx, setHoverIdx] = useState(null)
    const gradId = useId().replace(/:/g, '')

    if (!Array.isArray(data) || data.length === 0) {
        return (
            <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
                {emptyText}
            </div>
        )
    }

    const W = 640
    const H = height
    const padL = 52
    const padR = 16
    const padT = 14
    const padB = 24
    const innerW = W - padL - padR
    const innerH = H - padT - padB

    const values = data.map((d) => Number(d.value || 0))
    const maxVal = Math.max(...values, 0)
    const scaleMax = maxVal > 0 ? maxVal * 1.15 : 100

    const points = data.map((d, idx) => {
        const x = data.length === 1 ? padL + innerW / 2 : padL + (idx / (data.length - 1)) * innerW
        const y = padT + innerH - (Number(d.value || 0) / scaleMax) * innerH
        return { ...d, x, y, value: Number(d.value || 0) }
    })

    const linePath = buildSmoothPath(points)
    const areaPath =
        points.length === 1
            ? `M ${padL} ${padT + innerH} L ${points[0].x} ${points[0].y} L ${padL + innerW} ${padT + innerH} Z`
            : `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(padT + innerH).toFixed(2)} L ${points[0].x.toFixed(2)} ${(padT + innerH).toFixed(2)} Z`

    const yTicks = [0, 0.5, 1].map((ratio) => ({
        val: scaleMax * ratio,
        y: padT + innerH - ratio * innerH,
    }))

    const xStep = data.length <= 7 ? 1 : data.length <= 14 ? 2 : Math.ceil(data.length / 6)
    const activePt = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null

    const formatShortY = (v) => {
        if (v >= 100000) return `${(v / 100000).toFixed(1)}L`
        if (v >= 1000) return `${(v / 1000).toFixed(1)}k`
        return String(Math.round(v))
    }

    return (
        <div className="relative select-none" onMouseLeave={() => setHoverIdx(null)}>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
                <defs>
                    <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
                        <stop offset="100%" stopColor={accent} stopOpacity="0.01" />
                    </linearGradient>
                </defs>

                {yTicks.map((t, i) => (
                    <g key={i}>
                        <line
                            x1={padL}
                            y1={t.y}
                            x2={W - padR}
                            y2={t.y}
                            stroke="#e2e8f0"
                            strokeDasharray="3 3"
                            strokeWidth="1"
                        />
                        <text
                            x={padL - 8}
                            y={t.y + 3}
                            textAnchor="end"
                            className="fill-slate-400 text-[9.5px] font-mono"
                        >
                            {formatShortY(t.val)}
                        </text>
                    </g>
                ))}

                <path d={areaPath} fill={`url(#area-${gradId})`} className="animate-chart-area" />

                <path
                    d={linePath}
                    fill="none"
                    stroke={accent}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="1"
                    className="animate-chart-line"
                />

                {activePt && (
                    <line
                        x1={activePt.x}
                        y1={padT}
                        x2={activePt.x}
                        y2={padT + innerH}
                        stroke={accent}
                        strokeDasharray="3 3"
                        strokeOpacity="0.55"
                        strokeWidth="1.2"
                    />
                )}

                {points.map((pt, idx) => {
                    const isHovered = hoverIdx === idx
                    const showX = idx % xStep === 0 || idx === points.length - 1
                    const colWidth = points.length > 1 ? innerW / (points.length - 1) : innerW
                    return (
                        <g key={`${pt.label}-${idx}`}>
                            {showX && (
                                <text
                                    x={pt.x}
                                    y={H - 5}
                                    textAnchor={
                                        points.length > 1 && idx === 0
                                            ? 'start'
                                            : points.length > 1 && idx === points.length - 1
                                                ? 'end'
                                                : 'middle'
                                    }
                                    className="fill-slate-400 text-[9.5px] font-mono"
                                >
                                    {pt.shortLabel || pt.label}
                                </text>
                            )}
                            <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isHovered ? 5 : points.length <= 14 ? 2.8 : 0}
                                fill="#ffffff"
                                stroke={accent}
                                strokeWidth={isHovered ? 2.5 : 1.8}
                                className="transition-all duration-150"
                            />
                            <rect
                                x={Math.max(padL, pt.x - colWidth / 2)}
                                y={padT}
                                width={Math.max(12, colWidth)}
                                height={innerH}
                                fill="transparent"
                                className="cursor-pointer"
                                onMouseEnter={() => setHoverIdx(idx)}
                            />
                        </g>
                    )
                })}
            </svg>

            {activePt && (
                <div
                    className="pointer-events-none absolute top-1 z-10 rounded-lg bg-slate-900/95 text-white px-2.5 py-1.5 shadow-lg text-[11px] -translate-x-1/2 whitespace-nowrap border border-white/10"
                    style={{
                        left: `${Math.min(88, Math.max(14, (activePt.x / W) * 100))}%`,
                    }}
                >
                    <p className="text-[10px] text-slate-300 font-medium">{activePt.label}</p>
                    <p className="font-mono font-bold text-teal-300">{formatCurrency(activePt.value)}</p>
                    {activePt.meta && <p className="text-[10px] text-slate-300">{activePt.meta}</p>}
                </div>
            )}
        </div>
    )
}

const DONUT_COLORS = ['#0d9488', '#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e']

export function InteractiveDonutChart({
    items = [],
    centerLabel = 'Total',
    emptyText = 'No breakdown data.',
}) {
    const [activeIdx, setActiveIdx] = useState(null)

    const valid = (Array.isArray(items) ? items : []).filter((it) => Number(it.value || 0) > 0)
    const total = valid.reduce((sum, it) => sum + Number(it.value || 0), 0)

    if (valid.length === 0 || total <= 0) {
        return (
            <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
                {emptyText}
            </div>
        )
    }

    const r = 48
    const c = 2 * Math.PI * r
    let cumulative = 0

    const formatCompactTotal = (val) => {
        if (val >= 100000) return `${(val / 100000).toFixed(1)}L`
        if (val >= 1000) return `${(val / 1000).toFixed(1)}k`
        return formatCurrency(val)
    }

    const slices = valid.map((it, idx) => {
        const val = Number(it.value || 0)
        const pct = (val / total) * 100
        const len = (val / total) * c
        const offset = -cumulative
        cumulative += len
        return {
            ...it,
            value: val,
            pct: pct.toFixed(1),
            len,
            offset,
            color: it.color || DONUT_COLORS[idx % DONUT_COLORS.length],
        }
    })

    const focused = activeIdx !== null && slices[activeIdx] ? slices[activeIdx] : null

    return (
        <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0 w-full">
            <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="11" />
                    {slices.map((s, idx) => {
                        const isHovered = activeIdx === idx
                        return (
                            <circle
                                key={s.label}
                                cx="60"
                                cy="60"
                                r={r}
                                fill="none"
                                stroke={s.color}
                                strokeWidth={isHovered ? 13.5 : 11}
                                strokeDasharray={`${Math.max(0, s.len - 1.2)} ${c}`}
                                strokeDashoffset={s.offset}
                                className="cursor-pointer transition-all duration-300"
                                onMouseEnter={() => setActiveIdx(idx)}
                                onMouseLeave={() => setActiveIdx(null)}
                            />
                        )
                    })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 truncate max-w-[74px]">
                        {focused ? 'Share' : centerLabel}
                    </span>
                    <span className={`font-mono font-bold text-slate-900 mt-0.5 ${focused ? 'text-sm' : 'text-xs'}`}>
                        {focused ? `${focused.pct}%` : formatCompactTotal(total)}
                    </span>
                </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-1">
                {slices.map((s, idx) => (
                    <div
                        key={s.label}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onMouseLeave={() => setActiveIdx(null)}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs cursor-pointer transition min-w-0 ${
                            activeIdx === idx ? 'bg-slate-100' : 'hover:bg-slate-50'
                        }`}
                    >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: s.color }}
                            />
                            <div className="min-w-0 flex-1">
                                <p className="font-medium text-slate-700 capitalize truncate leading-tight" title={s.label}>
                                    {s.label}
                                </p>
                                {s.sub && (
                                    <p className="text-[10px] text-slate-400 truncate leading-tight">
                                        {s.sub}
                                    </p>
                                )}
                            </div>
                        </div>
                        <div className="flex flex-col items-end shrink-0 pl-1">
                            <span className="font-mono text-[11px] font-semibold text-slate-900 leading-tight">
                                {formatCurrency(s.value)}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 leading-tight">
                                {s.pct}%
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export function AnimatedHorizontalBars({
    items = [],
    emptyText = 'No category data available.',
}) {
    if (!Array.isArray(items) || items.length === 0) {
        return (
            <div className="h-40 flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
                {emptyText}
            </div>
        )
    }

    const maxVal = items.reduce((m, it) => Math.max(m, Number(it.value || 0)), 1)

    return (
        <div className="space-y-2">
            {items.map((it, idx) => {
                const val = Number(it.value || 0)
                const pct = Math.max(4, Math.round((val / maxVal) * 100))
                return (
                    <div key={`${it.label}-${idx}`} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-slate-800 truncate">{it.label}</span>
                                {it.sub && <span className="text-[10px] text-slate-400 shrink-0">{it.sub}</span>}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono font-bold text-slate-900">{formatCurrency(val)}</span>
                                {it.pct !== undefined && (
                                    <span className="font-mono text-[10px] text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                                        {it.pct}%
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                                style={{ width: `${pct}%`, animationDelay: `${idx * 55}ms` }}
                                className="animate-bar-x h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500"
                            />
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

const BENTO_COLORS = ['#0d9488', '#0284c7', '#6366f1', '#10b981', '#f59e0b', '#8b5cf6']

export function CategoryStackedBento({
    items = [],
    totalValue = 0,
    emptyText = 'No category stock data available.',
    gridClass = 'grid-cols-1 sm:grid-cols-2',
}) {
    const [hoverIdx, setHoverIdx] = useState(null)

    if (!Array.isArray(items) || items.length === 0) {
        return (
            <div className="h-44 flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
                {emptyText}
            </div>
        )
    }

    const sumListed = items.reduce((s, it) => s + Number(it.value || 0), 0)
    const denom = Number(totalValue || 0) > 0 ? Number(totalValue) : Math.max(sumListed, 1)
    const remaining = Number(totalValue || 0) > 0 ? Math.max(0, Number(totalValue) - sumListed) : 0

    const displayItems = items.map((it, idx) => ({
        ...it,
        color: BENTO_COLORS[idx % BENTO_COLORS.length],
    }))

    if (remaining > 1) {
        displayItems.push({
            label: 'Other Shelves',
            value: remaining,
            pct: ((remaining / denom) * 100).toFixed(1),
            sub: 'Remaining inventory categories',
            color: '#64748b',
            isOther: true,
        })
    }

    const isTwoCol = gridClass.includes('sm:grid-cols-2') && !gridClass.includes('lg:grid-cols-3')

    return (
        <div className="space-y-2.5" onMouseLeave={() => setHoverIdx(null)}>
            {/* Stacked Multi-Segment Proportion Bar */}
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5 p-0.5">
                {displayItems.map((it, idx) => {
                    const share = Math.max(3, (Number(it.value || 0) / denom) * 100)
                    const dimmed = hoverIdx !== null && hoverIdx !== idx
                    return (
                        <div
                            key={`${it.label}-seg`}
                            onMouseEnter={() => setHoverIdx(idx)}
                            style={{
                                width: `${share}%`,
                                backgroundColor: it.color,
                                animationDelay: `${idx * 45}ms`,
                            }}
                            className={`animate-bar-x h-full rounded-full cursor-pointer transition-opacity duration-200 ${
                                dimmed ? 'opacity-30' : 'opacity-100'
                            }`}
                            title={`${it.label}: ${formatCurrency(it.value)} (${it.pct ?? share.toFixed(1)}%)`}
                        />
                    )
                })}
            </div>

            {/* Bento Tiles */}
            <div className={`grid ${gridClass} gap-1.5`}>
                {displayItems.map((it, idx) => {
                    const isHovered = hoverIdx === idx
                    const spanFull = isTwoCol && displayItems.length % 2 === 1 && idx === displayItems.length - 1
                    return (
                        <div
                            key={`${it.label}-tile`}
                            onMouseEnter={() => setHoverIdx(idx)}
                            className={`rounded-xl border px-2.5 py-2 cursor-pointer transition-all duration-150 ${
                                spanFull ? 'sm:col-span-2' : ''
                            } ${
                                isHovered
                                    ? 'border-teal-300 bg-teal-50/40 shadow-sm -translate-y-0.5'
                                    : it.isOther
                                        ? 'border-dashed border-slate-300/90 bg-slate-50/40 hover:bg-slate-50'
                                        : 'border-slate-200/80 bg-slate-50/40 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                        className="h-2 w-2 rounded-full shrink-0"
                                        style={{ backgroundColor: it.color }}
                                    />
                                    <span className="text-xs font-semibold text-slate-800 truncate">
                                        {it.label}
                                    </span>
                                </div>
                                {it.pct !== undefined && (
                                    <span className="font-mono text-[10px] font-bold text-slate-600 bg-white border border-slate-200/80 px-1.5 py-0.5 rounded-md shrink-0">
                                        {it.pct}%
                                    </span>
                                )}
                            </div>
                            <p className="font-mono tabular-nums text-sm font-bold text-slate-900 mt-1">
                                {formatCurrency(it.value)}
                            </p>
                            {it.sub && (
                                <p className="text-[10px] text-slate-500 mt-0.5 truncate">{it.sub}</p>
                            )}
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export function InteractiveColumnChart({
    items = [],
    activeIdx = null,
    onHover,
    formatMetric = (v) => String(v),
    height = 148,
    emptyText = 'No data available.',
}) {
    const gradId = useId().replace(/:/g, '')

    if (!Array.isArray(items) || items.length === 0) {
        return (
            <div className="h-36 flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
                {emptyText}
            </div>
        )
    }

    const W = 520
    const H = height
    const padL = 44
    const padR = 14
    const padT = 14
    const padB = 24
    const innerW = W - padL - padR
    const innerH = H - padT - padB

    const values = items.map((d) => Number(d.value || 0))
    const maxVal = Math.max(...values, 0)
    const scaleMax = maxVal > 0 ? maxVal * 1.18 : 10

    const slotW = innerW / items.length
    const barW = Math.min(44, Math.max(18, slotW * 0.5))

    const yTicks = [0, 0.5, 1].map((ratio) => ({
        val: scaleMax * ratio,
        y: padT + innerH - ratio * innerH,
    }))

    const formatShortY = (v) => {
        if (v >= 100000) return `${(v / 100000).toFixed(1)}L`
        if (v >= 1000) return `${(v / 1000).toFixed(1)}k`
        return String(Math.round(v))
    }

    const focused = activeIdx !== null && items[activeIdx] ? items[activeIdx] : null
    const focusedX =
        activeIdx !== null ? ((padL + activeIdx * slotW + slotW / 2) / W) * 100 : 50

    return (
        <div
            className="relative select-none"
            onMouseLeave={() => onHover && onHover(null)}
        >
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
                <defs>
                    <linearGradient id={`col-top-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" />
                        <stop offset="100%" stopColor="#0d9488" />
                    </linearGradient>
                    <linearGradient id={`col-std-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" />
                        <stop offset="100%" stopColor="#0284c7" />
                    </linearGradient>
                </defs>

                {yTicks.map((t, i) => (
                    <g key={i}>
                        <line
                            x1={padL}
                            y1={t.y}
                            x2={W - padR}
                            y2={t.y}
                            stroke="#e2e8f0"
                            strokeDasharray="3 3"
                            strokeWidth="1"
                        />
                        <text
                            x={padL - 7}
                            y={t.y + 3}
                            textAnchor="end"
                            className="fill-slate-400 text-[9px] font-mono"
                        >
                            {formatShortY(t.val)}
                        </text>
                    </g>
                ))}

                {items.map((it, idx) => {
                    const val = Number(it.value || 0)
                    const barH = Math.max(3, (val / scaleMax) * innerH)
                    const x = padL + idx * slotW + (slotW - barW) / 2
                    const y = padT + innerH - barH
                    const isHovered = activeIdx === idx
                    const dimmed = activeIdx !== null && !isHovered
                    const shortName =
                        String(it.label || '').length > 10
                            ? `${String(it.label).slice(0, 9)}…`
                            : it.label

                    return (
                        <g
                            key={`${it.label}-${idx}`}
                            className="cursor-pointer"
                            onMouseEnter={() => onHover && onHover(idx)}
                        >
                            <rect
                                x={padL + idx * slotW}
                                y={padT}
                                width={slotW}
                                height={innerH}
                                fill="transparent"
                            />
                            <rect
                                x={x}
                                y={y}
                                width={barW}
                                height={barH}
                                rx="5"
                                fill={idx === 0 ? `url(#col-top-${gradId})` : `url(#col-std-${gradId})`}
                                style={{ animationDelay: `${idx * 65}ms` }}
                                className={`animate-bar-y transition-opacity duration-150 ${
                                    dimmed ? 'opacity-40' : 'opacity-100'
                                }`}
                            />
                            {isHovered && (
                                <rect
                                    x={x - 1.5}
                                    y={y - 1.5}
                                    width={barW + 3}
                                    height={barH + 3}
                                    rx="6"
                                    fill="none"
                                    stroke="#0f766e"
                                    strokeWidth="1.5"
                                />
                            )}
                            <text
                                x={padL + idx * slotW + slotW / 2}
                                y={H - 6}
                                textAnchor="middle"
                                className={`text-[9px] font-medium ${
                                    isHovered ? 'fill-teal-700 font-bold' : 'fill-slate-500'
                                }`}
                            >
                                {shortName}
                            </text>
                        </g>
                    )
                })}
            </svg>

            {focused && (
                <div
                    className="pointer-events-none absolute top-0 z-10 rounded-lg bg-slate-900/95 text-white px-2.5 py-1.5 shadow-lg text-[11px] -translate-x-1/2 whitespace-nowrap border border-white/10"
                    style={{ left: `${Math.min(86, Math.max(14, focusedX))}%` }}
                >
                    <p className="text-[10px] text-slate-300 font-medium">{focused.label}</p>
                    <p className="font-mono font-bold text-teal-300">{formatMetric(focused.value)}</p>
                    {focused.sub && <p className="text-[10px] text-slate-300">{focused.sub}</p>}
                </div>
            )}
        </div>
    )
}
