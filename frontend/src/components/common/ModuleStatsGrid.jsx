import React from 'react'

const TONE_MAP = {
    teal: {
        bar: 'from-teal-500 to-emerald-500',
        iconBg: 'bg-teal-50 text-teal-700 ring-teal-200/80',
        active: 'border-teal-500 ring-1 ring-teal-500 bg-teal-50/25',
        value: 'text-teal-700',
    },
    emerald: {
        bar: 'from-emerald-500 to-teal-500',
        iconBg: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
        active: 'border-emerald-500 ring-1 ring-emerald-500 bg-emerald-50/25',
        value: 'text-emerald-700',
    },
    sky: {
        bar: 'from-sky-500 to-cyan-500',
        iconBg: 'bg-sky-50 text-sky-700 ring-sky-200/80',
        active: 'border-sky-500 ring-1 ring-sky-500 bg-sky-50/25',
        value: 'text-slate-900',
    },
    amber: {
        bar: 'from-amber-400 to-orange-500',
        iconBg: 'bg-amber-50 text-amber-700 ring-amber-200/80',
        active: 'border-amber-500 ring-1 ring-amber-500 bg-amber-50/25',
        value: 'text-amber-700',
    },
    rose: {
        bar: 'from-rose-500 to-pink-500',
        iconBg: 'bg-rose-50 text-rose-700 ring-rose-200/80',
        active: 'border-rose-500 ring-1 ring-rose-500 bg-rose-50/25',
        value: 'text-rose-700',
    },
    slate: {
        bar: 'from-slate-600 to-slate-800',
        iconBg: 'bg-slate-100 text-slate-700 ring-slate-200/80',
        active: 'border-slate-600 ring-1 ring-slate-600 bg-slate-50',
        value: 'text-slate-900',
    },
}

export const StatsIcons = {
    currency: (
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18m5-14H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H7" />
        </svg>
    ),
    box: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l9 5 9-5M12 13v9" />
        </svg>
    ),
    alert: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
    ),
    clock: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
        </svg>
    ),
    receipt: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l2 2 4-4m-6-8h8a2 2 0 012 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 012-2z" />
        </svg>
    ),
    users: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-4-4h-1m-4 6H2v-2a4 4 0 014-4h7a4 4 0 014 4v2zm-6-10a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
    ),
    truck: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16V6h11v10M14 9h4l3 3v4h-7V9z" />
            <circle cx="7.5" cy="17.5" r="2" />
            <circle cx="17.5" cy="17.5" r="2" />
        </svg>
    ),
    check: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
    grid: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
        </svg>
    ),
}

export default function ModuleStatsGrid({ items = [] }) {
    if (!items || items.length === 0) return null

    return (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
            {items.map((item, idx) => {
                const palette = TONE_MAP[item.tone] || TONE_MAP.teal
                const interactive = typeof item.onClick === 'function'
                const Tag = interactive ? 'button' : 'div'

                return (
                    <Tag
                        key={item.label}
                        type={interactive ? 'button' : undefined}
                        onClick={item.onClick}
                        style={{ animationDelay: `${Math.min(idx, 5) * 45}ms` }}
                        className={`relative overflow-hidden rounded-lg bg-white border border-slate-200 p-2 sm:p-2.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 animate-card-enter ${interactive
                            ? 'cursor-pointer hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md'
                            : 'hover:-translate-y-0.5 hover:shadow-sm'
                            } ${item.active ? palette.active : ''}`}
                    >
                        {!item.active && (
                            <span
                                className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${palette.bar}`}
                            />
                        )}

                        <div className="flex items-start justify-between gap-1.5 sm:gap-2.5">
                            <div className="min-w-0">
                                <p className="field-label text-[10px] sm:text-[11px] truncate">{item.label}</p>
                                <p className={`font-mono tabular-nums text-[15px] sm:text-xl font-bold mt-0.5 sm:mt-1 truncate ${palette.value}`}>
                                    {item.value}
                                </p>
                            </div>
                            {item.icon && (
                                <span
                                    className={`h-6 w-6 sm:h-8 sm:w-8 rounded-lg ring-1 flex items-center justify-center shrink-0 ${palette.iconBg}`}
                                >
                                    {item.icon}
                                </span>
                            )}
                        </div>

                        <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-slate-500">
                            <span className="truncate">{item.sub}</span>
                            {interactive && (
                                <span
                                    className={`font-semibold shrink-0 hidden sm:inline ${item.active ? 'text-teal-700' : 'text-slate-400'
                                        }`}
                                >
                                    {item.actionLabel ?? (item.active ? 'Active' : 'Filter')}
                                </span>
                            )}
                        </div>
                    </Tag>
                )
            })}
        </div>
    )
}
