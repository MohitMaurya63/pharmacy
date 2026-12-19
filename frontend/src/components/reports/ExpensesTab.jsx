import React, { useEffect, useState } from 'react'
import { formatCurrency } from '../../utils/format'
import { exportToCSV } from '../../utils/csvExport'
import { expenseAPI } from '../../services/api'
import Modal from '../common/Modal'
import Pagination from '../common/Pagination'
import { ReportKpiCard } from './ReportCharts'
import { DatePresetBar } from './ExtraReportTabs'

const EXPENSE_CATEGORIES = [
    'Rent',
    'Electricity & Utilities',
    'Staff Salary',
    'Transport & Delivery',
    'Maintenance',
    'Marketing',
    'Other',
]

export default function ExpensesTab({
    data,
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    onPresetApply,
    onRefresh,
    toast,
    confirm,
}) {
    const [showAdd, setShowAdd] = useState(false)
    const [saving, setSaving] = useState(false)
    const [categoryFilter, setCategoryFilter] = useState('')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(25)

    useEffect(() => {
        setPage(1)
    }, [search, categoryFilter, startDate, endDate])
    const [form, setForm] = useState({
        title: '',
        category: 'Rent',
        amount: '',
        paymentMethod: 'cash',
        expenseDate: new Date().toISOString().split('T')[0],
        reference: '',
        notes: '',
    })

    const rows = data?.data || []
    const summary = data?.summary || { totalAmount: 0, count: 0, topCategory: '-', topCategoryAmount: 0 }
    const byCategory = data?.byCategory || []

    const filtered = rows.filter((r) => {
        if (categoryFilter && r.category !== categoryFilter) return false
        const q = search.trim().toLowerCase()
        if (!q) return true
        return (
            String(r.title || '').toLowerCase().includes(q) ||
            String(r.category || '').toLowerCase().includes(q) ||
            String(r.reference || '').toLowerCase().includes(q)
        )
    })

    const handleCreate = async (e) => {
        e.preventDefault()
        try {
            setSaving(true)
            await expenseAPI.create({
                ...form,
                amount: Number(form.amount),
            })
            toast.success('Expense recorded')
            setShowAdd(false)
            setForm({
                title: '',
                category: 'Rent',
                amount: '',
                paymentMethod: 'cash',
                expenseDate: new Date().toISOString().split('T')[0],
                reference: '',
                notes: '',
            })
            onRefresh?.()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save expense')
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (exp) => {
        const ok = await confirm({
            title: 'Delete Expense',
            message: `Remove "${exp.title}" (${formatCurrency(exp.amount)})?`,
            confirmText: 'Delete',
            danger: true,
        })
        if (!ok) return
        try {
            await expenseAPI.delete(exp._id)
            toast.success('Expense deleted')
            onRefresh?.()
        } catch {
            toast.error('Failed to delete expense')
        }
    }

    return (
        <div className="animate-report-enter space-y-2">
            <div className="surface-card p-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
                <div>
                    <h2 className="section-title text-sm sm:text-base text-slate-900">
                        Shop Expenses Ledger
                    </h2>
                    <p className="text-[11px] text-slate-500">
                        Track Rent, Electricity, Staff Salary, Transport &amp; daily store overheads (deducted from Profit Analytics).
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <DatePresetBar startDate={startDate} endDate={endDate} onApply={onPresetApply} />
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => onStartDateChange(e.target.value)}
                        className="input-field py-1 text-xs w-auto"
                    />
                    <span className="text-slate-400 text-xs">to</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => onEndDateChange(e.target.value)}
                        className="input-field py-1 text-xs w-auto"
                    />
                    <button
                        type="button"
                        onClick={() => {
                            exportToCSV(
                                `shop-expenses-${new Date().toISOString().split('T')[0]}.csv`,
                                ['Date', 'Title', 'Category', 'Payment Mode', 'Reference', 'Amount', 'Notes'],
                                filtered.map((r) => [
                                    r.expenseDate ? new Date(r.expenseDate).toLocaleDateString() : '',
                                    r.title,
                                    r.category,
                                    r.paymentMethod,
                                    r.reference || '',
                                    Number(r.amount || 0).toFixed(2),
                                    r.notes || '',
                                ])
                            )
                            toast.success('Exported expenses CSV')
                        }}
                        className="btn-secondary text-xs"
                    >
                        Export CSV
                    </button>
                    <button type="button" onClick={() => setShowAdd(true)} className="btn-primary text-xs">
                        + Add Expense
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
                <ReportKpiCard
                    delay={0}
                    tone="rose"
                    label="Total Shop Expenses"
                    value={formatCurrency(summary.totalAmount)}
                    sub={`${summary.count} entries in period`}
                />
                <ReportKpiCard
                    delay={40}
                    tone="amber"
                    label="Top Expense Head"
                    value={summary.topCategory}
                    sub={formatCurrency(summary.topCategoryAmount)}
                />
                <ReportKpiCard
                    delay={80}
                    tone="teal"
                    label="Avg Expense / Entry"
                    value={formatCurrency(summary.count > 0 ? summary.totalAmount / summary.count : 0)}
                    sub="Per voucher"
                />
                <ReportKpiCard
                    delay={120}
                    tone="slate"
                    label="Active Categories"
                    value={byCategory.length}
                    sub="Overhead buckets"
                />
            </div>

            <div className="surface-card p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="text"
                        placeholder="Search expense title, ref..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input-field flex-1 min-w-[180px]"
                    />
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="input-field w-48"
                    >
                        <option value="">All Categories</option>
                        {EXPENSE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="text-left py-2 px-2.5">Date</th>
                                <th className="text-left py-2 px-2.5">Title</th>
                                <th className="text-left py-2 px-2.5">Category</th>
                                <th className="text-left py-2 px-2.5">Mode</th>
                                <th className="text-right py-2 px-2.5">Amount</th>
                                <th className="text-center py-2 px-2.5">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-8 text-center text-slate-400">
                                        No expenses recorded in this period. Click &quot;+ Add Expense&quot; to log Rent, Salary, Electricity, etc.
                                    </td>
                                </tr>
                            ) : (
                                filtered.slice((page - 1) * limit, page * limit).map((exp) => (
                                    <tr key={exp._id} className="table-row border-b border-slate-100 last:border-b-0">
                                        <td className="py-2 px-2.5 font-mono text-slate-600 whitespace-nowrap">
                                            {exp.expenseDate ? new Date(exp.expenseDate).toLocaleDateString() : '-'}
                                        </td>
                                        <td className="py-2 px-2.5 font-semibold text-slate-800">
                                            {exp.title}
                                            {exp.notes && <span className="block text-[10px] font-normal text-slate-400">{exp.notes}</span>}
                                        </td>
                                        <td className="py-2 px-2.5">
                                            <span className="pill text-[10px]">{exp.category}</span>
                                        </td>
                                        <td className="py-2 px-2.5 capitalize text-slate-600">{exp.paymentMethod}</td>
                                        <td className="py-2 px-2.5 text-right font-mono font-bold text-rose-700">
                                            {formatCurrency(exp.amount)}
                                        </td>
                                        <td className="py-2 px-2.5 text-center">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(exp)}
                                                className="text-rose-600 hover:text-rose-800 font-semibold"
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {filtered.length > 0 && (
                    <Pagination
                        page={page}
                        totalPages={Math.max(1, Math.ceil(filtered.length / limit))}
                        total={filtered.length}
                        limit={limit}
                        onPageChange={setPage}
                        onLimitChange={(nextLimit) => {
                            setLimit(nextLimit)
                            setPage(1)
                        }}
                    />
                )}
            </div>

            <Modal
                open={showAdd}
                onClose={() => setShowAdd(false)}
                maxWidth="max-w-md"
                eyebrow="Shop Overhead"
                title="Add Shop Expense"
            >
                <form onSubmit={handleCreate} className="space-y-3">
                    <div>
                        <label className="field-label mb-1">Expense Title *</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Shop Rent - Dec, Electricity Bill"
                            value={form.title}
                            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                            className="input-field"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="field-label mb-1">Category</label>
                            <select
                                value={form.category}
                                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                                className="input-field"
                            >
                                {EXPENSE_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="field-label mb-1">Amount *</label>
                            <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                required
                                placeholder="0.00"
                                value={form.amount}
                                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                                className="input-field font-mono"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="field-label mb-1">Date</label>
                            <input
                                type="date"
                                value={form.expenseDate}
                                onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
                                className="input-field"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">Payment Mode</label>
                            <select
                                value={form.paymentMethod}
                                onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                                className="input-field"
                            >
                                <option value="cash">Cash</option>
                                <option value="digital">Digital / UPI</option>
                                <option value="bank">Bank Transfer</option>
                                <option value="card">Card</option>
                                <option value="cheque">Cheque</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="field-label mb-1">Reference / Notes (Optional)</label>
                        <input
                            type="text"
                            placeholder="Voucher # or remarks"
                            value={form.notes}
                            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                            className="input-field"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={saving} className="btn-primary">
                            {saving ? 'Saving...' : 'Save Expense'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    )
}
