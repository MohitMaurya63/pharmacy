import React, { useEffect, useState } from 'react'
import { reportAPI } from '../../services/api'
import { formatCurrency } from '../../utils/format'
import Pagination from '../common/Pagination'

export default function BatchLedgerTab({ mode = 'batches', currency = 'INR' }) {
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('all')
    const [movementType, setMovementType] = useState('')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(25)
    const [loading, setLoading] = useState(true)
    const [batchData, setBatchData] = useState(null)
    const [movements, setMovements] = useState([])

    useEffect(() => {
        setPage(1)
    }, [mode, search, statusFilter, movementType])

    useEffect(() => {
        const timer = setTimeout(() => {
            loadData()
        }, 200)
        return () => clearTimeout(timer)
    }, [mode, search, statusFilter, movementType])

    const loadData = async () => {
        try {
            setLoading(true)
            if (mode === 'batches') {
                const { data } = await reportAPI.getBatches({ search, status: statusFilter })
                setBatchData(data)
            } else {
                const { data } = await reportAPI.getStockMovements({ search, movementType })
                setMovements(data?.movements || [])
            }
        } catch {
            // ignore
        } finally {
            setLoading(false)
        }
    }

    if (mode === 'batches') {
        const summary = batchData?.summary || { totalBatches: 0, expiredCount: 0, expiringSoonCount: 0, totalValue: 0 }
        const batches = batchData?.batches || []

        return (
            <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="surface-card p-3.5">
                        <p className="text-[10.5px] font-bold uppercase text-slate-400">Active Method</p>
                        <p className="text-lg font-bold text-teal-700 mt-0.5">{batchData?.inventoryMethod || 'FEFO'}</p>
                    </div>
                    <div className="surface-card p-3.5">
                        <p className="text-[10.5px] font-bold uppercase text-slate-400">Total Batches</p>
                        <p className="text-lg font-bold text-slate-900 mt-0.5">{summary.totalBatches}</p>
                    </div>
                    <div className="surface-card p-3.5">
                        <p className="text-[10.5px] font-bold uppercase text-amber-600">Expiring Soon</p>
                        <p className="text-lg font-bold text-amber-700 mt-0.5">{summary.expiringSoonCount}</p>
                    </div>
                    <div className="surface-card p-3.5">
                        <p className="text-[10.5px] font-bold uppercase text-rose-600">Expired Batches</p>
                        <p className="text-lg font-bold text-rose-700 mt-0.5">{summary.expiredCount}</p>
                    </div>
                </div>

                <div className="surface-card p-3 flex flex-wrap items-center gap-2">
                    <input
                        type="search"
                        placeholder="Search medicine, batch #, or rack..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input-field flex-1 min-w-[200px] text-xs"
                    />
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="input-field w-44 text-xs"
                    >
                        <option value="all">All Batches</option>
                        <option value="active">Active</option>
                        <option value="expiring_soon">Expiring Soon</option>
                        <option value="expired">Expired</option>
                    </select>
                </div>

                <div className="surface-card overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                            <tr>
                                <th className="py-2.5 px-3">Medicine</th>
                                <th className="py-2.5 px-3">Batch #</th>
                                <th className="py-2.5 px-3">Expiry</th>
                                <th className="py-2.5 px-3">Rack</th>
                                <th className="py-2.5 px-3 text-right">Stock (Packs / Units)</th>
                                <th className="py-2.5 px-3 text-right">Stock Value</th>
                                <th className="py-2.5 px-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={7} className="py-6 text-center text-slate-400">Loading batches...</td></tr>
                            ) : batches.length === 0 ? (
                                <tr><td colSpan={7} className="py-6 text-center text-slate-400">No batches found.</td></tr>
                            ) : (
                                batches.slice((page - 1) * limit, page * limit).map((b) => (
                                    <tr key={b._id} className="hover:bg-slate-50/70">
                                        <td className="py-2 px-3 font-semibold text-slate-900">{b.medicineName}</td>
                                        <td className="py-2 px-3 font-mono text-teal-800">{b.batchNumber}</td>
                                        <td className="py-2 px-3 font-mono">
                                            {new Date(b.expiryDate).toLocaleDateString()}
                                            <span className="ml-1.5 text-[10px] text-slate-400">({b.daysLeft}d)</span>
                                        </td>
                                        <td className="py-2 px-3">{b.rackLocation || '-'}</td>
                                        <td className="py-2 px-3 text-right font-mono">
                                            {b.quantityPacks} {b.packType}
                                            {b.unitsPerPack > 1 && (
                                                <span className="block text-[10px] text-slate-400">({b.looseUnits} units)</span>
                                            )}
                                        </td>
                                        <td className="py-2 px-3 text-right font-mono">{formatCurrency(b.stockValue, currency)}</td>
                                        <td className="py-2 px-3">
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                    b.status === 'expired'
                                                        ? 'bg-rose-100 text-rose-700'
                                                        : b.status === 'expiring_soon'
                                                        ? 'bg-amber-100 text-amber-800'
                                                        : 'bg-emerald-100 text-emerald-700'
                                                }`}
                                            >
                                                {b.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    {!loading && batches.length > 0 && (
                        <div className="px-3 pb-3">
                            <Pagination
                                page={page}
                                totalPages={Math.max(1, Math.ceil(batches.length / limit))}
                                total={batches.length}
                                limit={limit}
                                onPageChange={setPage}
                                onLimitChange={(nextLimit) => {
                                    setLimit(nextLimit)
                                    setPage(1)
                                }}
                            />
                        </div>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            <div className="surface-card p-3 flex flex-wrap items-center gap-2">
                <input
                    type="search"
                    placeholder="Search medicine, batch #, or bill/PO #..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="input-field flex-1 min-w-[200px] text-xs"
                />
                <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value)}
                    className="input-field w-44 text-xs"
                >
                    <option value="">All Movements</option>
                    <option value="PURCHASE_IN">Purchase IN</option>
                    <option value="SALE_OUT">Sale OUT</option>
                    <option value="RETURN_IN">Return IN</option>
                    <option value="CANCEL_RESTORE">Cancel Restore</option>
                    <option value="OPENING">Opening Stock</option>
                </select>
            </div>

            <div className="surface-card overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                        <tr>
                            <th className="py-2.5 px-3">Date &amp; Time</th>
                            <th className="py-2.5 px-3">Medicine</th>
                            <th className="py-2.5 px-3">Batch #</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-right">Qty Moved</th>
                            <th className="py-2.5 px-3 text-right">Balance After</th>
                            <th className="py-2.5 px-3">Reference / Notes</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {loading ? (
                            <tr><td colSpan={7} className="py-6 text-center text-slate-400">Loading item movement ledger...</td></tr>
                        ) : movements.length === 0 ? (
                            <tr><td colSpan={7} className="py-6 text-center text-slate-400">No stock movements recorded yet.</td></tr>
                        ) : (
                            movements.slice((page - 1) * limit, page * limit).map((m) => (
                                <tr key={m._id} className="hover:bg-slate-50/70">
                                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                                        {new Date(m.movementDate).toLocaleString()}
                                    </td>
                                    <td className="py-2 px-3 font-semibold text-slate-900">{m.medicineName}</td>
                                    <td className="py-2 px-3 font-mono text-teal-800">{m.batchNumber || '-'}</td>
                                    <td className="py-2 px-3">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                m.quantityPacks >= 0
                                                    ? 'bg-emerald-100 text-emerald-700'
                                                    : 'bg-rose-100 text-rose-700'
                                            }`}
                                        >
                                            {m.movementType}
                                        </span>
                                    </td>
                                    <td className={`py-2 px-3 text-right font-mono font-bold ${m.quantityPacks >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                        {m.quantityPacks > 0 ? `+${m.quantityPacks}` : m.quantityPacks} {m.packType}
                                    </td>
                                    <td className="py-2 px-3 text-right font-mono">{m.balanceAfterPacks} {m.packType}</td>
                                    <td className="py-2 px-3 text-[11px] text-slate-500">
                                        {m.referenceNumber ? `${m.referenceType} (${m.referenceNumber})` : m.notes || '-'}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
                {!loading && movements.length > 0 && (
                    <div className="px-3 pb-3">
                        <Pagination
                            page={page}
                            totalPages={Math.max(1, Math.ceil(movements.length / limit))}
                            total={movements.length}
                            limit={limit}
                            onPageChange={setPage}
                            onLimitChange={(nextLimit) => {
                                setLimit(nextLimit)
                                setPage(1)
                            }}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}
