import React from 'react'

const buildPageNumbers = (current, totalPages) => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, idx) => idx + 1)
    }

    const pages = [1]
    const start = Math.max(2, current - 1)
    const end = Math.min(totalPages - 1, current + 1)

    if (start > 2) pages.push('...')
    for (let p = start; p <= end; p += 1) {
        pages.push(p)
    }
    if (end < totalPages - 1) pages.push('...')
    pages.push(totalPages)

    return pages
}

export default function Pagination({
    page = 1,
    totalPages = 1,
    total = 0,
    limit = 10,
    onPageChange,
    onLimitChange,
    limitOptions = [10, 20, 50],
}) {
    if (!total || total <= 0) {
        return null
    }

    const safeTotalPages = Math.max(1, totalPages)
    const startItem = (page - 1) * limit + 1
    const endItem = Math.min(page * limit, total)
    const pages = buildPageNumbers(page, safeTotalPages)

    return (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2.5 mt-2.5 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
                <span>
                    Showing <strong className="font-mono text-slate-800">{startItem}–{endItem}</strong> of{' '}
                    <strong className="font-mono text-slate-800">{total}</strong>
                </span>
                {onLimitChange && (
                    <label className="inline-flex items-center gap-1">
                        <span>Rows:</span>
                        <select
                            value={limit}
                            onChange={(e) => onLimitChange(Number(e.target.value))}
                            className="px-1.5 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                        >
                            {limitOptions.map((opt) => (
                                <option key={opt} value={opt}>
                                    {opt}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>

            {safeTotalPages > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                    <button
                        type="button"
                        onClick={() => onPageChange(page - 1)}
                        disabled={page <= 1}
                        className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                        Prev
                    </button>

                    {pages.map((item, idx) =>
                        item === '...' ? (
                            <span key={`ellipsis-${idx}`} className="px-1.5 text-[11px] text-slate-400">
                                …
                            </span>
                        ) : (
                            <button
                                key={item}
                                type="button"
                                onClick={() => onPageChange(item)}
                                className={`min-w-[28px] h-7 px-1.5 rounded-md text-[11px] font-mono font-semibold transition ${item === page
                                        ? 'bg-teal-600 text-white'
                                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-teal-50/70 hover:text-teal-800'
                                    }`}
                            >
                                {item}
                            </button>
                        )
                    )}

                    <button
                        type="button"
                        onClick={() => onPageChange(page + 1)}
                        disabled={page >= safeTotalPages}
                        className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    )
}
