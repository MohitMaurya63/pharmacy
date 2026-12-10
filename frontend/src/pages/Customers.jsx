import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { customerAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import { PageSkeleton } from '../components/common/Skeleton'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import { shareRefillReminderOnWhatsApp } from '../utils/whatsappShare'

export default function Customers() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { settings } = useSettings()
    const isAdmin = user?.role === 'admin'
    const { toast, confirm } = useUI()
    const [activeTab, setActiveTab] = useState('directory')
    const [reminders, setReminders] = useState([])
    const [reminderSummary, setReminderSummary] = useState({ totalTracked: 0, overdue: 0, dueSoon: 0, upcoming: 0 })
    const [loadingReminders, setLoadingReminders] = useState(false)
    const [refillFilter, setRefillFilter] = useState('all')
    const [customers, setCustomers] = useState([])
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState(null)
    const [modalError, setModalError] = useState('')
    const [showForm, setShowForm] = useState(false)
    const [selectedCustomer, setSelectedCustomer] = useState(null)
    const [customerHistory, setCustomerHistory] = useState(null)
    const [loadingHistory, setLoadingHistory] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const [contactFilter, setContactFilter] = useState('')
    const [segmentFilter, setSegmentFilter] = useState('')
    const [sortBy, setSortBy] = useState('newest')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [summary, setSummary] = useState({
        totalCustomers: 0,
        newThisMonth: 0,
        withContact: 0,
        repeatBuyers: 0,
        totalCustomerRevenue: 0,
    })
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        address: '',
        chronicConditions: '',
        refillIntervalDays: 30,
    })

    const fetchRefillReminders = async () => {
        try {
            setLoadingReminders(true)
            const { data } = await customerAPI.getRefillReminders()
            setReminders(data?.data || [])
            if (data?.summary) {
                setReminderSummary(data.summary)
            }
        } catch {
            // silent background load
        } finally {
            setLoadingReminders(false)
        }
    }

    useEffect(() => {
        fetchRefillReminders()
    }, [])

    useEffect(() => {
        const handler = setTimeout(() => {
            fetchCustomers(searchTerm)
        }, 300)

        return () => clearTimeout(handler)
    }, [searchTerm, contactFilter, segmentFilter, sortBy, page, limit])

    const fetchCustomers = async (search) => {
        try {
            setLoading(true)
            const params = { page, limit, sort: sortBy }
            if (search) params.search = search
            if (contactFilter) params.contact = contactFilter
            if (segmentFilter) params.segment = segmentFilter
            const response = await customerAPI.getAll(params)
            setCustomers(response.data?.data || [])
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
            if (response.data?.summary) {
                setSummary(response.data.summary)
            }
            setError(null)
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load customers')
        } finally {
            setLoading(false)
        }
    }

    const handleChange = (event) => {
        const { name, value } = event.target
        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const closeForm = () => {
        setShowForm(false)
        setFormData({ name: '', email: '', phone: '', address: '' })
        setModalError('')
    }

    const handleSubmit = async (event) => {
        event.preventDefault()
        setModalError('')
        try {
            setSubmitting(true)
            const isEdit = Boolean(formData._id)
            if (isEdit) {
                await customerAPI.update(formData._id, formData)
            } else {
                await customerAPI.create(formData)
            }
            closeForm()
            toast.success(isEdit ? 'Customer updated' : 'Customer added')
            fetchCustomers(searchTerm)
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to save customer'
            setModalError(msg)
            toast.error(msg)
        } finally {
            setSubmitting(false)
        }
    }

    const handleEditCustomer = (customer) => {
        setModalError('')
        setFormData({
            _id: customer._id,
            name: customer.name || '',
            email: customer.email || '',
            phone: customer.phone || '',
            address: customer.address || '',
            chronicConditions: customer.chronicConditions || '',
            refillIntervalDays: customer.refillIntervalDays || 30,
        })
        setShowForm(true)
    }

    const handleDeleteCustomer = async (customer) => {
        const ok = await confirm({
            title: 'Delete Customer',
            message: `Delete customer "${customer.name}"?`,
            confirmLabel: 'Delete',
            tone: 'danger',
        })
        if (!ok) return
        try {
            await customerAPI.delete(customer._id)
            toast.success('Customer deleted')
            if (customers.length === 1 && page > 1) {
                setPage((prev) => prev - 1)
            } else {
                fetchCustomers(searchTerm)
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to delete customer'
            setError(msg)
            toast.error(msg)
        }
    }

    const handleViewCustomer = async (customer) => {
        setSelectedCustomer(customer)
        setCustomerHistory(null)
        try {
            setLoadingHistory(true)
            const response = await customerAPI.getById(customer._id)
            setCustomerHistory(response.data)
        } catch (err) {
            setCustomerHistory(null)
        } finally {
            setLoadingHistory(false)
        }
    }

    if (loading && customers.length === 0) {
        return <PageSkeleton stats={4} rows={6} />
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">Customers</h1>
                    <p className="text-[11px] text-slate-500">
                        Manage customers, contacts, purchase history, and chronic refill reminders.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => setActiveTab('directory')}
                            className={`px-3 py-1.5 rounded-lg transition ${activeTab === 'directory'
                                    ? 'bg-white text-teal-800 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            Customers
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setActiveTab('refills')
                                fetchRefillReminders()
                            }}
                            className={`px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1.5 ${activeTab === 'refills'
                                    ? 'bg-white text-teal-800 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            <span>Refill Reminders</span>
                            {reminderSummary.overdue + reminderSummary.dueSoon > 0 && (
                                <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px]">
                                    {reminderSummary.overdue + reminderSummary.dueSoon}
                                </span>
                            )}
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setFormData({
                                name: '',
                                email: '',
                                phone: '',
                                address: '',
                                chronicConditions: '',
                                refillIntervalDays: 30,
                            })
                            setModalError('')
                            setShowForm(true)
                        }}
                        className="btn-primary shrink-0"
                    >
                        + Add Customer
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}

            {activeTab === 'directory' && (
                <>
                    <ModuleStatsGrid
                        items={[
                            {
                                label: 'Total Customers',
                                value: summary.totalCustomers,
                                sub: `${summary.withContact} with phone or email`,
                                tone: 'teal',
                                icon: StatsIcons.users,
                                active: !segmentFilter && !contactFilter && !searchTerm && sortBy === 'newest',
                                actionLabel: 'All',
                                onClick: () => {
                                    setSegmentFilter('')
                                    setContactFilter('')
                                    setSearchTerm('')
                                    setSortBy('newest')
                                    setPage(1)
                                },
                            },
                            {
                                label: 'New This Month',
                                value: summary.newThisMonth,
                                sub: 'Registered this month',
                                tone: 'sky',
                                icon: StatsIcons.check,
                                active: segmentFilter === 'newThisMonth',
                                onClick: () => {
                                    setSegmentFilter((prev) => (prev === 'newThisMonth' ? '' : 'newThisMonth'))
                                    setPage(1)
                                },
                            },
                            {
                                label: 'Repeat Buyers',
                                value: summary.repeatBuyers,
                                sub: '2+ completed orders',
                                tone: 'emerald',
                                icon: StatsIcons.receipt,
                                active: segmentFilter === 'repeatBuyers',
                                onClick: () => {
                                    setSegmentFilter((prev) => (prev === 'repeatBuyers' ? '' : 'repeatBuyers'))
                                    setPage(1)
                                },
                            },
                            {
                                label: 'CRM Revenue',
                                value: formatCurrency(summary.totalCustomerRevenue),
                                sub: 'From linked customer bills',
                                tone: 'slate',
                                icon: StatsIcons.currency,
                                active: segmentFilter === 'withOrders',
                                actionLabel: segmentFilter === 'withOrders' ? 'Active' : 'With Orders',
                                onClick: () => {
                                    setSegmentFilter((prev) => (prev === 'withOrders' ? '' : 'withOrders'))
                                    setPage(1)
                                },
                            },
                        ]}
                    />

                    <Modal
                        open={showForm}
                        onClose={closeForm}
                        maxWidth="max-w-lg"
                        eyebrow="Customer Directory"
                        title={formData._id ? 'Edit Customer' : 'Add Customer'}
                    >
                        {modalError && (
                            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                                {modalError}
                            </div>
                        )}
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="md:col-span-2">
                                    <label className="field-label mb-1">Customer Name *</label>
                                    <input
                                        type="text"
                                        name="name"
                                        placeholder="e.g. Ananya Verma"
                                        value={formData.name}
                                        onChange={handleChange}
                                        className="input-field"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Phone</label>
                                    <input
                                        type="tel"
                                        name="phone"
                                        placeholder="Phone (optional)"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        className="input-field"
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Email</label>
                                    <input
                                        type="email"
                                        name="email"
                                        placeholder="Email (optional)"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="input-field"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="field-label mb-1">Address</label>
                                    <input
                                        type="text"
                                        name="address"
                                        placeholder="Address (optional)"
                                        value={formData.address}
                                        onChange={handleChange}
                                        className="input-field"
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Chronic Condition / Notes</label>
                                    <input
                                        type="text"
                                        name="chronicConditions"
                                        placeholder="e.g. Diabetes, BP, Thyroid (optional)"
                                        value={formData.chronicConditions}
                                        onChange={handleChange}
                                        className="input-field"
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Refill Cycle (Days)</label>
                                    <input
                                        type="number"
                                        name="refillIntervalDays"
                                        min="1"
                                        max="365"
                                        value={formData.refillIntervalDays}
                                        onChange={handleChange}
                                        className="input-field font-mono"
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button type="button" onClick={closeForm} className="btn-secondary">
                                    Cancel
                                </button>
                                <button type="submit" disabled={submitting} className="btn-primary">
                                    {submitting ? 'Saving...' : formData._id ? 'Update Customer' : 'Save Customer'}
                                </button>
                            </div>
                        </form>
                    </Modal>

                    <div className="surface-card p-2.5 space-y-2">
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
                            <input
                                type="text"
                                placeholder="Search name, email, or phone..."
                                value={searchTerm}
                                onChange={(event) => {
                                    setSearchTerm(event.target.value)
                                    setPage(1)
                                }}
                                className="input-field col-span-2 sm:flex-1 sm:min-w-[200px] sm:w-auto"
                            />
                            <select
                                value={contactFilter}
                                onChange={(e) => {
                                    setContactFilter(e.target.value)
                                    setPage(1)
                                }}
                                className="input-field w-full sm:w-40 shrink-0"
                            >
                                <option value="">All Contacts</option>
                                <option value="phone">Has Phone</option>
                                <option value="email">Has Email</option>
                                <option value="none">No Contact Info</option>
                            </select>
                            <select
                                value={sortBy}
                                onChange={(e) => {
                                    setSortBy(e.target.value)
                                    setPage(1)
                                }}
                                className="input-field w-full sm:w-36 shrink-0"
                            >
                                <option value="newest">Newest First</option>
                                <option value="oldest">Oldest First</option>
                                <option value="name">Name A–Z</option>
                            </select>
                            {(searchTerm || contactFilter || segmentFilter || sortBy !== 'newest') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm('')
                                        setContactFilter('')
                                        setSegmentFilter('')
                                        setSortBy('newest')
                                        setPage(1)
                                    }}
                                    className="btn-secondary shrink-0"
                                >
                                    Clear
                                </button>
                            )}
                        </div>

                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                        <th className="text-left py-2.5 px-3">Name</th>
                                        <th className="text-left py-2.5 px-3">Email</th>
                                        <th className="text-left py-2.5 px-3">Phone</th>
                                        <th className="text-left py-2.5 px-3">Address</th>
                                        <th className="text-center py-2.5 px-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {customers.map((customer) => (
                                        <tr key={customer._id} className="table-row border-b border-slate-100 last:border-b-0">
                                            <td className="py-2.5 px-3 text-sm font-semibold text-slate-800">{customer.name}</td>
                                            <td className="py-2.5 px-3 text-sm text-slate-600">{customer.email || '-'}</td>
                                            <td className="py-2.5 px-3 font-mono text-sm whitespace-nowrap">{customer.phone || '-'}</td>
                                            <td className="py-2.5 px-3 text-sm text-slate-600">{customer.address || '-'}</td>
                                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleViewCustomer(customer)}
                                                        className="text-slate-600 hover:text-slate-900 text-xs font-semibold"
                                                    >
                                                        View
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditCustomer(customer)}
                                                        className="text-teal-700 hover:text-teal-900 text-xs font-semibold"
                                                    >
                                                        Edit
                                                    </button>
                                                    {isAdmin && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteCustomer(customer)}
                                                            className="text-rose-600 hover:text-rose-800 text-xs font-semibold"
                                                        >
                                                            Delete
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="space-y-3 lg:hidden">
                            {customers.length === 0 && (
                                <div className="text-center text-sm text-slate-500 py-8">No customers found.</div>
                            )}
                            {customers.map((customer) => (
                                <div key={customer._id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-semibold text-sm text-slate-900">{customer.name}</p>
                                            <p className="text-xs text-slate-500">{customer.email || 'No email'}</p>
                                        </div>
                                        <span className="pill font-mono">{customer.phone || 'No phone'}</span>
                                    </div>
                                    <div className="text-xs text-slate-600">
                                        Address: {customer.address || '-'}
                                    </div>
                                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => handleViewCustomer(customer)}
                                            className="text-slate-600 hover:text-slate-900 font-semibold"
                                        >
                                            View
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleEditCustomer(customer)}
                                            className="text-teal-700 hover:text-teal-900 font-semibold"
                                        >
                                            Edit
                                        </button>
                                        {isAdmin && (
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteCustomer(customer)}
                                                className="text-rose-600 hover:text-rose-800 font-semibold"
                                            >
                                                Delete
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <Pagination
                            page={page}
                            totalPages={pagination.totalPages}
                            total={pagination.total}
                            limit={limit}
                            onPageChange={setPage}
                            onLimitChange={(nextLimit) => {
                                setLimit(nextLimit)
                                setPage(1)
                            }}
                        />
                    </div>
                </>
            )}

            {activeTab === 'refills' && (
                <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <button
                            type="button"
                            onClick={() => setRefillFilter('all')}
                            className={`surface-card p-3 text-left transition ${refillFilter === 'all' ? 'ring-2 ring-teal-500/40' : ''}`}
                        >
                            <p className="field-label">Tracked Patients</p>
                            <p className="font-mono text-xl font-bold text-slate-900 mt-1">{reminderSummary.totalTracked}</p>
                        </button>
                        <button
                            type="button"
                            onClick={() => setRefillFilter('overdue')}
                            className={`surface-card p-3 text-left transition ${refillFilter === 'overdue' ? 'ring-2 ring-rose-500/40' : ''}`}
                        >
                            <p className="field-label text-rose-700">Overdue</p>
                            <p className="font-mono text-xl font-bold text-rose-700 mt-1">{reminderSummary.overdue}</p>
                        </button>
                        <button
                            type="button"
                            onClick={() => setRefillFilter('due_soon')}
                            className={`surface-card p-3 text-left transition ${refillFilter === 'due_soon' ? 'ring-2 ring-amber-500/40' : ''}`}
                        >
                            <p className="field-label text-amber-700">Due Soon (≤5d)</p>
                            <p className="font-mono text-xl font-bold text-amber-700 mt-1">{reminderSummary.dueSoon}</p>
                        </button>
                        <button
                            type="button"
                            onClick={() => setRefillFilter('upcoming')}
                            className={`surface-card p-3 text-left transition ${refillFilter === 'upcoming' ? 'ring-2 ring-teal-500/40' : ''}`}
                        >
                            <p className="field-label text-teal-700">Upcoming</p>
                            <p className="font-mono text-xl font-bold text-teal-700 mt-1">{reminderSummary.upcoming}</p>
                        </button>
                    </div>

                    <div className="surface-card overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                    <tr>
                                        <th className="text-left py-2.5 px-3">Customer</th>
                                        <th className="text-left py-2.5 px-3">Last Visit</th>
                                        <th className="text-left py-2.5 px-3">Last Medicines</th>
                                        <th className="text-left py-2.5 px-3">Refill Status</th>
                                        <th className="text-center py-2.5 px-3">WhatsApp Reminder</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loadingReminders ? (
                                        <tr>
                                            <td colSpan="5" className="text-center py-8 text-slate-500">
                                                Loading refill reminders...
                                            </td>
                                        </tr>
                                    ) : (
                                        (() => {
                                            const filtered =
                                                refillFilter === 'all'
                                                    ? reminders
                                                    : reminders.filter((r) => r.status === refillFilter)
                                            if (filtered.length === 0) {
                                                return (
                                                    <tr>
                                                        <td colSpan="5" className="text-center py-8 text-slate-500">
                                                            No customers in this refill filter.
                                                        </td>
                                                    </tr>
                                                )
                                            }
                                            return filtered.map((rem) => {
                                                const badgeCls =
                                                    rem.status === 'overdue'
                                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                        : rem.status === 'due_soon'
                                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                            : 'bg-teal-50 text-teal-700 border-teal-200'
                                                const statusLabel =
                                                    rem.dueInDays <= 0
                                                        ? `Overdue (${Math.abs(rem.dueInDays)}d)`
                                                        : `Due in ${rem.dueInDays}d`
                                                return (
                                                    <tr key={rem.customerId} className="table-row border-b border-slate-100 last:border-b-0">
                                                        <td className="py-2.5 px-3">
                                                            <div className="font-semibold text-slate-800">{rem.name}</div>
                                                            <div className="text-xs font-mono text-slate-500">
                                                                {rem.phone || 'No phone'}
                                                                {rem.chronicConditions ? ` • ${rem.chronicConditions}` : ''}
                                                            </div>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                                                            <div>{new Date(rem.lastPurchaseAt).toLocaleDateString()}</div>
                                                            <div className="text-slate-400">
                                                                {rem.daysSinceLastVisit}d ago • {rem.lastBillNumber}
                                                            </div>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-xs text-slate-600 max-w-xs">
                                                            {(rem.lastMedicines || [])
                                                                .slice(0, 3)
                                                                .map((m) => `${m.medicineName} (x${m.quantity})`)
                                                                .join(', ')}
                                                            {(rem.lastMedicines || []).length > 3
                                                                ? ` +${rem.lastMedicines.length - 3} more`
                                                                : ''}
                                                        </td>
                                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}`}>
                                                                {statusLabel}
                                                            </span>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                            <button
                                                                type="button"
                                                                onClick={() => shareRefillReminderOnWhatsApp(rem, settings)}
                                                                className="btn-success text-xs py-1 px-2.5"
                                                            >
                                                                Send Reminder
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )
                                            })
                                        })()
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {selectedCustomer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="surface-card max-w-2xl w-full p-5 space-y-4 max-h-[92vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="h-12 w-12 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center font-display font-bold text-base shrink-0">
                                    {String(selectedCustomer.name || 'C')
                                        .split(/\s+/)
                                        .slice(0, 2)
                                        .map((w) => w.charAt(0).toUpperCase())
                                        .join('')}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="field-label">Customer Profile</p>
                                        {selectedCustomer.chronicConditions && (
                                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                                                {selectedCustomer.chronicConditions}
                                            </span>
                                        )}
                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-mono text-[10px] font-semibold">
                                            Refill: {selectedCustomer.refillIntervalDays || 30}d
                                        </span>
                                    </div>
                                    <h3 className="section-title text-xl text-slate-900 mt-0.5 truncate">
                                        {selectedCustomer.name}
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedCustomer(null)}
                                className="btn-secondary text-xs shrink-0"
                            >
                                Close
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Phone</p>
                                {selectedCustomer.phone ? (
                                    <a
                                        href={`tel:${selectedCustomer.phone}`}
                                        className="font-mono font-semibold text-teal-700 hover:underline mt-0.5 inline-block"
                                    >
                                        {selectedCustomer.phone}
                                    </a>
                                ) : (
                                    <p className="font-medium text-slate-700 mt-0.5">-</p>
                                )}
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Email</p>
                                {selectedCustomer.email ? (
                                    <a
                                        href={`mailto:${selectedCustomer.email}`}
                                        className="font-medium text-teal-700 hover:underline mt-0.5 inline-block break-all"
                                    >
                                        {selectedCustomer.email}
                                    </a>
                                ) : (
                                    <p className="font-medium text-slate-700 mt-0.5">-</p>
                                )}
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Address</p>
                                <p className="font-medium text-slate-800 mt-0.5">
                                    {selectedCustomer.address || '-'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <h4 className="section-title text-sm text-slate-900 mb-2">Purchase History &amp; Summary</h4>
                            {loadingHistory ? (
                                <p className="text-xs text-slate-400 py-4 text-center">Loading history...</p>
                            ) : customerHistory ? (
                                <div className="space-y-3">
                                    <div className="grid grid-cols-3 gap-2.5">
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                            <p className="text-[11px] text-slate-500">Completed Orders</p>
                                            <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                                                {customerHistory.stats?.totalOrders || 0}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                            <p className="text-[11px] text-slate-500">Total Spent</p>
                                            <p className="font-mono text-base font-bold text-teal-700 mt-0.5">
                                                {formatCurrency(customerHistory.stats?.totalSpent || 0)}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                            <p className="text-[11px] text-slate-500">Last Visit</p>
                                            <p className="font-mono text-sm font-bold text-slate-800 mt-0.5">
                                                {customerHistory.sales?.[0]?.createdAt
                                                    ? new Date(customerHistory.sales[0].createdAt).toLocaleDateString()
                                                    : '—'}
                                            </p>
                                        </div>
                                    </div>

                                    {customerHistory.sales?.length > 0 ? (
                                        <div className="border border-slate-200 rounded-xl overflow-hidden max-h-52 overflow-y-auto">
                                            <table className="w-full text-xs">
                                                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                    <tr>
                                                        <th className="text-left py-2 px-3">Bill #</th>
                                                        <th className="text-left py-2 px-3">Date</th>
                                                        <th className="text-left py-2 px-3">Status</th>
                                                        <th className="text-right py-2 px-3">Amount</th>
                                                        <th className="text-right py-2 px-3">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {customerHistory.sales.map((sale) => (
                                                        <tr key={sale._id} className="border-t border-slate-100">
                                                            <td className="py-2 px-3 font-mono font-semibold text-slate-800">
                                                                {sale.billNumber}
                                                            </td>
                                                            <td className="py-2 px-3 text-slate-500">
                                                                {new Date(sale.createdAt).toLocaleDateString()}
                                                            </td>
                                                            <td className="py-2 px-3 capitalize">
                                                                <span
                                                                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${sale.status === 'completed'
                                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                                                        }`}
                                                                >
                                                                    {sale.status}
                                                                </span>
                                                            </td>
                                                            <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                                                                {formatCurrency(sale.totalAmount)}
                                                            </td>
                                                            <td className="py-2 px-3 text-right">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSelectedCustomer(null)
                                                                        navigate(`/sales?search=${encodeURIComponent(sale.billNumber)}`)
                                                                    }}
                                                                    className="text-teal-700 hover:text-teal-900 font-semibold"
                                                                >
                                                                    View →
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-500 text-center py-4 border border-slate-200 rounded-xl">
                                            No orders recorded yet.
                                        </p>
                                    )}

                                    {(() => {
                                        const labEntries = (customerHistory?.sales || [])
                                            .filter((s) => s.status !== 'cancelled')
                                            .flatMap((s) =>
                                                (s.items || [])
                                                    .filter((i) => i.itemType === 'service' || i.medicineId?.itemType === 'service')
                                                    .map((i) => ({
                                                        id: `${s._id}-${i._id}`,
                                                        billNumber: s.billNumber,
                                                        date: s.createdAt,
                                                        name: i.medicineName || 'Lab Test',
                                                        status: i.testStatus || 'pending',
                                                        result: i.testResult || '',
                                                        normalRange: i.normalRange || '',
                                                    }))
                                            )
                                        if (!settings?.labTestsEnabled || labEntries.length === 0) return null
                                        return (
                                            <div className="pt-2">
                                                <h4 className="section-title text-sm text-slate-900 mb-2">
                                                    Lab &amp; Vitals History ({labEntries.length})
                                                </h4>
                                                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-40 overflow-y-auto">
                                                    <table className="w-full text-xs">
                                                        <thead>
                                                            <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                                                                <th className="text-left py-2 px-3">Date</th>
                                                                <th className="text-left py-2 px-3">Test</th>
                                                                <th className="text-left py-2 px-3">Reading / Result</th>
                                                                <th className="text-left py-2 px-3">Status</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {labEntries.map((entry) => (
                                                                <tr key={entry.id} className="border-b border-slate-100 last:border-b-0">
                                                                    <td className="py-1.5 px-3 text-slate-500 whitespace-nowrap">
                                                                        {new Date(entry.date).toLocaleDateString()}
                                                                    </td>
                                                                    <td className="py-1.5 px-3 font-semibold text-slate-800">
                                                                        {entry.name}
                                                                    </td>
                                                                    <td className="py-1.5 px-3 font-mono text-slate-800">
                                                                        {entry.result || <span className="text-slate-400 font-sans">Pending</span>}
                                                                    </td>
                                                                    <td className="py-1.5 px-3 whitespace-nowrap">
                                                                        <span
                                                                            className={`badge text-[10px] ${
                                                                                entry.status === 'completed'
                                                                                    ? 'badge-success'
                                                                                    : entry.status === 'sample_collected'
                                                                                      ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                                                                      : 'badge-warning'
                                                                            }`}
                                                                        >
                                                                            {entry.status === 'completed'
                                                                                ? 'Report Ready'
                                                                                : entry.status === 'sample_collected'
                                                                                  ? 'Sample Taken'
                                                                                  : 'Pending'}
                                                                        </span>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )
                                    })()}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400">Unable to load purchase history.</p>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => {
                                    const cust = selectedCustomer
                                    setSelectedCustomer(null)
                                    handleEditCustomer(cust)
                                }}
                                className="btn-secondary text-xs"
                            >
                                Edit Customer
                            </button>
                            {customerHistory?.sales?.[0] && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const lastSale = customerHistory.sales[0]
                                        const daysAgo = Math.max(
                                            0,
                                            Math.floor((Date.now() - new Date(lastSale.createdAt).getTime()) / (1000 * 60 * 60 * 24))
                                        )
                                        shareRefillReminderOnWhatsApp(
                                            {
                                                name: selectedCustomer.name,
                                                phone: selectedCustomer.phone,
                                                lastPurchaseAt: lastSale.createdAt,
                                                daysSinceLastVisit: daysAgo,
                                                lastMedicines: lastSale.items || [],
                                            },
                                            settings
                                        )
                                    }}
                                    className="btn-success text-xs"
                                >
                                    WhatsApp Reminder
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedCustomer(null)
                                    navigate('/pos')
                                }}
                                className="btn-primary text-xs ml-auto"
                            >
                                New POS Bill
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
