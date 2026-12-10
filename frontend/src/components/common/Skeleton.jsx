import React from 'react'

export function AppBootSkeleton() {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-[#f6f8fa] gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center font-display font-bold text-sm shadow-sm animate-pulse">
                Rx
            </div>
            <div className="h-2.5 w-28 rounded-full bg-slate-200 animate-pulse" />
        </div>
    )
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
    return (
        <div className="space-y-2.5 py-2 animate-pulse">
            <div
                className="grid gap-3 pb-2 border-b border-slate-100"
                style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
                {Array.from({ length: cols }).map((_, idx) => (
                    <div key={`head-${idx}`} className="h-3 rounded bg-slate-200" />
                ))}
            </div>
            {Array.from({ length: rows }).map((_, rIdx) => (
                <div
                    key={`row-${rIdx}`}
                    className="grid gap-3 py-2 border-b border-slate-100 last:border-b-0"
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                >
                    {Array.from({ length: cols }).map((_, cIdx) => (
                        <div
                            key={`cell-${rIdx}-${cIdx}`}
                            className={`h-3.5 rounded ${cIdx === 0 ? 'bg-slate-200' : 'bg-slate-100'}`}
                        />
                    ))}
                </div>
            ))}
        </div>
    )
}

export function PageSkeleton({ stats = 4, rows = 6 }) {
    return (
        <div className="page-shell animate-pulse">
            <div className="flex items-center justify-between gap-3 pb-1">
                <div className="space-y-2">
                    <div className="h-5 w-44 rounded-lg bg-slate-200" />
                    <div className="h-3 w-72 max-w-full rounded bg-slate-100" />
                </div>
                <div className="h-8 w-28 rounded-lg bg-slate-200 shrink-0" />
            </div>

            {stats > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                    {Array.from({ length: stats }).map((_, idx) => (
                        <div key={`stat-${idx}`} className="surface-card p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <div className="h-3 w-24 rounded bg-slate-200" />
                                <div className="h-7 w-7 rounded-lg bg-slate-100" />
                            </div>
                            <div className="h-6 w-28 rounded bg-slate-200" />
                            <div className="h-2.5 w-32 rounded bg-slate-100" />
                        </div>
                    ))}
                </div>
            )}

            <div className="surface-card p-4 sm:p-5">
                <TableSkeleton rows={rows} cols={5} />
            </div>
        </div>
    )
}
