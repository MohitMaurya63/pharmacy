import React, { useState, useMemo, useEffect } from 'react'
import { saleAPI } from '../../services/api'
import { formatCurrency } from '../../utils/format'
import { exportToCSV } from '../../utils/csvExport'
import Modal from '../common/Modal'
import Pagination from '../common/Pagination'

export default function LabTestsTab({
    data,
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    onPresetApply,
    onRefresh,
    settings,
    toast,
}) {
    const [statusFilter, setStatusFilter] = useState('all')
    const [search, setSearch] = useState('')
    const [editingRow, setEditingRow] = useState(null)
    const [editStatus, setEditStatus] = useState('pending')
    const [editResult, setEditResult] = useState('')
    const [saving, setSaving] = useState(false)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)

    const summary = data?.summary || {}
    const breakdown = Array.isArray(data?.testBreakdown) ? data.testBreakdown : []
    const register = Array.isArray(data?.register) ? data.register : []

    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase()
        return register.filter((row) => {
            if (statusFilter !== 'all' && row.testStatus !== statusFilter) return false
            if (!q) return true
            return (
                String(row.billNumber || '').toLowerCase().includes(q) ||
                String(row.customerName || '').toLowerCase().includes(q) ||
                String(row.testName || '').toLowerCase().includes(q) ||
                String(row.testResult || '').toLowerCase().includes(q)
            )
        })
    }, [register, statusFilter, search])

    useEffect(() => {
        setPage(1)
    }, [statusFilter, search, data])

    const totalPages = Math.max(1, Math.ceil(filteredRows.length / limit))
    const paginatedRows = filteredRows.slice((page - 1) * limit, page * limit)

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

    const openEdit = (row) => {
        setEditingRow(row)
        setEditStatus(row.testStatus || 'pending')
        setEditResult(row.testResult || '')
    }

    const handleSaveReading = async (e) => {
        e.preventDefault()
        if (!editingRow) return
        try {
            setSaving(true)
            await saleAPI.updateTestResults(editingRow.saleId, [
                {
                    itemId: editingRow.itemId,
                    testStatus: editStatus,
                    testResult: editResult,
                },
            ])
            toast.success('Test reading updated')
            setEditingRow(null)
            onRefresh()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update reading')
        } finally {
            setSaving(false)
        }
    }

    const shareOnWhatsApp = (row) => {
        const phone = String(row.customerPhone || '').replace(/\D/g, '')
        const statusLabel =
            row.testStatus === 'completed'
                ? 'Report Ready'
                : row.testStatus === 'sample_collected'
                  ? 'Sample Collected'
                  : 'Pending'
        const lines = [
            `*${settings?.pharmacyName || 'MedCare Plus Pharmacy'}* — Lab / Checkup Report`,
            `Bill: ${row.billNumber} • Patient: ${row.customerName}`,
            `• *${row.testName}*: ${row.testResult || 'Pending'} (${statusLabel})${
                row.normalRange ? ` [Ref: ${row.normalRange}]` : ''
            }`,
        ]
        const text = encodeURIComponent(lines.join('\n'))
        const url = phone
            ? `https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${text}`
            : `https://wa.me/?text=${text}`
        window.open(url, '_blank', 'noopener,noreferrer')
    }

    const handleExportCSV = () => {
        exportToCSV(
            'lab-tests-register.csv',
            ['Date', 'Bill #', 'Patient', 'Phone', 'Test Name', 'Sample', 'Status', 'Observed Reading', 'Ref Range', 'Fee'],
            filteredRows.map((r) => [
                new Date(r.date).toLocaleDateString(),
                r.billNumber,
                r.customerName,
                r.customerPhone,
                r.testName,
                r.sampleType,
                r.testStatus,
                r.testResult || '',
                r.normalRange || '',
                r.price,
            ])
        )
        toast.success('Exported lab-tests-register.csv')
    }

    return (
        <div className="space-y-4">
            {/* Header & Filters */}
            <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">Lab Tests &amp; Checkups Register</h3>
                        <span className="pill bg-sky-50 text-sky-700 text-[10px]">
                            {register.length} entries
                        </span>
                    </div>
                    <p className="text-xs text-slate-500">
                        Track BP, Sugar, Thyroid, Blood &amp; Urine tests, update patient readings, and share reports on WhatsApp.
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
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Tests</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 font-mono">{summary.totalTests || 0}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{breakdown.length} unique test types</p>
                </div>
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Lab Revenue</p>
                    <p className="text-2xl font-bold text-teal-700 mt-1 font-mono">
                        {formatCurrency(summary.totalRevenue || 0)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        Est. Net: {formatCurrency(summary.netProfit || 0)}
                    </p>
                </div>
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pending / Sample</p>
                    <p className="text-2xl font-bold text-amber-600 mt-1 font-mono">
                        {(summary.pendingCount || 0) + (summary.sampleCollectedCount || 0)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                        {summary.pendingCount || 0} pending • {summary.sampleCollectedCount || 0} sample taken
                    </p>
                </div>
                <div className="surface-card p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Reports Ready</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1 font-mono">{summary.completedCount || 0}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Readings recorded</p>
                </div>
            </div>

            {/* Breakdown + Register */}
            {breakdown.length > 0 && (
                <div className="surface-card p-3.5 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Top Tests &amp; Checkups</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                        {breakdown.slice(0, 10).map((b) => (
                            <div key={b.name} className="border border-slate-200 rounded-xl p-2.5 bg-slate-50/50">
                                <p className="text-xs font-semibold text-slate-900 truncate" title={b.name}>
                                    {b.name}
                                </p>
                                <p className="text-[11px] text-slate-500">{b.sampleType}</p>
                                <div className="flex items-center justify-between mt-1.5 text-xs">
                                    <span className="pill text-[10px]">{b.count}x</span>
                                    <span className="font-mono font-bold text-teal-700">{formatCurrency(b.revenue)}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Patient Lab Register */}
            <div className="surface-card p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
                        {[
                            { id: 'all', label: `All (${register.length})` },
                            { id: 'pending', label: `Pending (${summary.pendingCount || 0})` },
                            { id: 'sample_collected', label: `Sample Taken (${summary.sampleCollectedCount || 0})` },
                            { id: 'completed', label: `Report Ready (${summary.completedCount || 0})` },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                                    statusFilter === tab.id ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <input
                        type="text"
                        placeholder="Search patient, bill #, test, reading..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input-field w-full sm:w-64 text-xs"
                    />
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2 px-2">Date</th>
                                <th className="text-left py-2 px-2">Bill #</th>
                                <th className="text-left py-2 px-2">Patient</th>
                                <th className="text-left py-2 px-2">Test / Checkup</th>
                                <th className="text-left py-2 px-2">Status</th>
                                <th className="text-left py-2 px-2">Observed Reading</th>
                                <th className="text-right py-2 px-2">Fee</th>
                                <th className="text-center py-2 px-2">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedRows.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-8 text-xs text-slate-500">
                                        No lab test records found for this filter.
                                    </td>
                                </tr>
                            ) : (
                                paginatedRows.map((row) => (
                                    <tr key={`${row.saleId}-${row.itemId}`} className="table-row border-b border-slate-100">
                                        <td className="py-2 px-2 text-xs text-slate-500 whitespace-nowrap">
                                            {new Date(row.date).toLocaleDateString()}
                                        </td>
                                        <td className="py-2 px-2 font-mono text-xs font-semibold text-teal-700 whitespace-nowrap">
                                            {row.billNumber}
                                        </td>
                                        <td className="py-2 px-2 text-xs">
                                            <div className="font-semibold text-slate-800">{row.customerName}</div>
                                            {row.customerPhone && (
                                                <div className="text-[10px] text-slate-400 font-mono">{row.customerPhone}</div>
                                            )}
                                        </td>
                                        <td className="py-2 px-2 text-xs">
                                            <div className="font-semibold text-slate-900">{row.testName}</div>
                                            <div className="text-[10px] text-slate-500">
                                                {row.sampleType}
                                                {row.normalRange ? ` • Ref: ${row.normalRange}` : ''}
                                            </div>
                                        </td>
                                        <td className="py-2 px-2 whitespace-nowrap">
                                            <span
                                                className={`badge text-[10px] ${
                                                    row.testStatus === 'completed'
                                                        ? 'badge-success'
                                                        : row.testStatus === 'sample_collected'
                                                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                                          : 'badge-warning'
                                                }`}
                                            >
                                                {row.testStatus === 'completed'
                                                    ? 'Report Ready'
                                                    : row.testStatus === 'sample_collected'
                                                      ? 'Sample Taken'
                                                      : 'Pending'}
                                            </span>
                                        </td>
                                        <td className="py-2 px-2 text-xs font-mono text-slate-800">
                                            {row.testResult || <span className="text-slate-400 font-sans">Not entered</span>}
                                        </td>
                                        <td className="py-2 px-2 text-right font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                                            {formatCurrency(row.price)}
                                        </td>
                                        <td className="py-2 px-2 text-center whitespace-nowrap">
                                            <div className="inline-flex items-center gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEdit(row)}
                                                    className="text-sky-700 hover:text-sky-900 text-xs font-semibold"
                                                >
                                                    Update
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => shareOnWhatsApp(row)}
                                                    className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold"
                                                >
                                                    WhatsApp
                                                </button>
                                            </div>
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
                    total={filteredRows.length}
                    limit={limit}
                    limitOptions={[10, 25, 50]}
                    onPageChange={setPage}
                    onLimitChange={(nextLimit) => {
                        setLimit(nextLimit)
                        setPage(1)
                    }}
                />
            </div>

            <Modal
                open={Boolean(editingRow)}
                onClose={() => setEditingRow(null)}
                maxWidth="max-w-md"
                eyebrow="Diagnostics & Vitals"
                title={`Update Reading — ${editingRow?.testName || ''}`}
            >
                {editingRow && (
                    <form onSubmit={handleSaveReading} className="space-y-3">
                        <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex justify-between">
                            <span>Patient: <strong className="text-slate-900">{editingRow.customerName}</strong></span>
                            <span className="font-mono">{editingRow.billNumber}</span>
                        </div>
                        {editingRow.normalRange && (
                            <p className="text-xs text-slate-500">Normal Reference: <strong className="text-slate-700">{editingRow.normalRange}</strong></p>
                        )}
                        <div>
                            <label className="field-label mb-1">Report Status</label>
                            <select
                                value={editStatus}
                                onChange={(e) => setEditStatus(e.target.value)}
                                className="input-field"
                            >
                                <option value="pending">Pending</option>
                                <option value="sample_collected">Sample Collected</option>
                                <option value="completed">Report Ready</option>
                            </select>
                        </div>
                        <div>
                            <label className="field-label mb-1">Observed Reading / Result</label>
                            <input
                                type="text"
                                placeholder="e.g. 120/80 mmHg or TSH: 2.8 mIU/L"
                                value={editResult}
                                onChange={(e) => setEditResult(e.target.value)}
                                className="input-field"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button type="button" onClick={() => setEditingRow(null)} className="btn-secondary">
                                Cancel
                            </button>
                            <button type="submit" disabled={saving} className="btn-primary">
                                {saving ? 'Saving...' : 'Save Reading'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    )
}
