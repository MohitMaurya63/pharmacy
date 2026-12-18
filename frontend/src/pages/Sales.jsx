import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { saleAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { printThermalReceipt } from '../utils/thermalPrint'
import { shareBillOnWhatsApp } from '../utils/whatsappShare'
import { exportToCSV } from '../utils/csvExport'
import { useSettings } from '../context/SettingsContext'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import { TableSkeleton } from '../components/common/Skeleton'

const formatDoctorName = (raw) => {
    const clean = String(raw || '').trim()
    if (!clean) return ''
    const withoutPrefix = clean.replace(/^dr\.?\s+/i, '')
    const titled = withoutPrefix
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    return `Dr. ${titled}`
}

export default function Sales() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const isAdmin = user?.role === 'admin'
    const { settings } = useSettings()
    const { toast, confirm } = useUI()
    const [sales, setSales] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [searchParams] = useSearchParams()
    const urlSearch = searchParams.get('search') || ''
    const [search, setSearch] = useState(urlSearch)
    const [statusFilter, setStatusFilter] = useState('')
    const [paymentFilter, setPaymentFilter] = useState('')
    const [channelFilter, setChannelFilter] = useState('')
    const todayParam = searchParams.get('today') === 'true'
    const todayStr = new Date().toISOString().split('T')[0]
    const [startDate, setStartDate] = useState(todayParam ? todayStr : '')
    const [endDate, setEndDate] = useState(todayParam ? todayStr : '')
    const [testModalSale, setTestModalSale] = useState(null)
    const [testResultsForm, setTestResultsForm] = useState([])
    const [savingTests, setSavingTests] = useState(false)

    const hasServiceItems = (sale) =>
        Boolean(settings?.labTestsEnabled) &&
        (sale?.items || []).some((i) => i.itemType === 'service' || i.medicineId?.itemType === 'service')

    const openTestResultsModal = (sale) => {
        const serviceItems = (sale.items || []).filter(
            (i) => i.itemType === 'service' || i.medicineId?.itemType === 'service'
        )
        setTestResultsForm(
            serviceItems.map((i) => ({
                itemId: i._id,
                name: i.medicineName || i.medicineId?.name || 'Lab Test',
                sampleType: i.sampleType || i.medicineId?.sampleType || '',
                normalRange: i.normalRange || i.medicineId?.normalRange || '',
                testStatus: i.testStatus || 'pending',
                testResult: i.testResult || '',
            }))
        )
        setTestModalSale(sale)
    }

    const handleSaveTestResults = async (e) => {
        e.preventDefault()
        if (!testModalSale) return
        try {
            setSavingTests(true)
            const response = await saleAPI.updateTestResults(
                testModalSale._id,
                testResultsForm.map(({ itemId, testStatus, testResult }) => ({ itemId, testStatus, testResult }))
            )
            const updated = response.data
            setSales((prev) => prev.map((s) => (s._id === updated._id ? updated : s)))
            setTestModalSale(null)
            toast.success('Lab test readings updated')
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update test readings')
        } finally {
            setSavingTests(false)
        }
    }

    const shareTestResultsOnWhatsApp = () => {
        if (!testModalSale) return
        const phone = String(testModalSale.customerPhone || testModalSale.customerId?.phone || '').replace(/\D/g, '')
        const lines = [
            `*${settings?.pharmacyName || 'MedCare Plus Pharmacy'}* — Lab / Checkup Report`,
            `Bill: ${testModalSale.billNumber} • Patient: ${testModalSale.customerName || testModalSale.customerId?.name || 'Patient'}`,
            '',
            ...testResultsForm.map(
                (t) =>
                    `• *${t.name}*: ${t.testResult || 'Pending'} (${
                        t.testStatus === 'completed'
                            ? 'Report Ready'
                            : t.testStatus === 'sample_collected'
                              ? 'Sample Collected'
                              : 'Pending'
                    })${t.normalRange ? ` [Ref: ${t.normalRange}]` : ''}`
            ),
        ]
        const text = encodeURIComponent(lines.join('\n'))
        const url = phone
            ? `https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${text}`
            : `https://wa.me/?text=${text}`
        window.open(url, '_blank', 'noopener,noreferrer')
    }

    useEffect(() => {
        if (todayParam) {
            const today = new Date().toISOString().split('T')[0]
            setStartDate(today)
            setEndDate(today)
            setPage(1)
        }
    }, [todayParam])
    const [selectedSale, setSelectedSale] = useState(null)
    const [returnSale, setReturnSale] = useState(null)
    const [returnQuantities, setReturnQuantities] = useState({})
    const [returnReason, setReturnReason] = useState('')
    const [returning, setReturning] = useState(false)
    const [emailInput, setEmailInput] = useState('')
    const [sendingEmail, setSendingEmail] = useState(false)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [summary, setSummary] = useState({
        completedRevenue: 0,
        completedCount: 0,
        cancelledCount: 0,
        totalGST: 0,
        totalDiscount: 0,
        avgBillValue: 0,
        todayRevenue: 0,
    })

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchSales()
        }, 250)
        return () => clearTimeout(timer)
    }, [search, statusFilter, paymentFilter, channelFilter, startDate, endDate, page, limit])

    const fetchSales = async () => {
        try {
            setLoading(true)
            const params = { page, limit }
            if (search.trim()) params.search = search.trim()
            if (statusFilter) params.status = statusFilter
            if (paymentFilter) params.paymentMethod = paymentFilter
            if (channelFilter) params.channel = channelFilter
            if (startDate) params.startDate = startDate
            if (endDate) params.endDate = endDate

            const response = await saleAPI.getAll(params)
            setSales(response.data?.data || [])
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
            setSummary(response.data?.summary || { completedRevenue: 0 })
            setError('')
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load sales')
        } finally {
            setLoading(false)
        }
    }

    const handleDownloadPDF = async (sale) => {
        try {
            const response = await saleAPI.downloadPDF(sale._id)
            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `Invoice_${sale.billNumber}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.parentNode.removeChild(link)
        } catch (err) {
            setError('Failed to download invoice PDF')
        }
    }

    const handleCancelSale = async (sale) => {
        const ok = await confirm({
            title: 'Cancel Bill',
            message: `Cancel bill ${sale.billNumber} and restore medicine stock?`,
            confirmLabel: 'Cancel Bill',
            tone: 'danger',
        })
        if (!ok) return
        try {
            setError('')
            await saleAPI.cancelSale(sale._id)
            const msg = `Bill ${sale.billNumber} cancelled and stock restored.`
            setSuccess(msg)
            toast.success(msg)
            if (selectedSale?._id === sale._id) {
                setSelectedSale((prev) => ({ ...prev, status: 'cancelled' }))
            }
            fetchSales()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to cancel sale'
            setError(msg)
            toast.error(msg)
        }
    }

    const handleSendEmail = async () => {
        if (!emailInput.trim()) {
            setError('Please enter a valid email address')
            toast.warning('Please enter a valid email address')
            return
        }
        try {
            setSendingEmail(true)
            setError('')
            await saleAPI.sendEmail(selectedSale._id, emailInput.trim())
            const msg = `Invoice sent to ${emailInput.trim()}`
            setSuccess(msg)
            toast.success(msg)
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to send invoice email'
            setError(msg)
            toast.error(msg)
        } finally {
            setSendingEmail(false)
        }
    }

    const openDetails = (sale) => {
        setSelectedSale(sale)
        setEmailInput(sale.customerEmail || sale.customerId?.email || '')
    }

    const isItemLockedForReturn = (item) =>
        (item.itemType === 'service' || item.medicineId?.itemType === 'service') && item.testStatus === 'completed'

    const hasRemainingReturnable = (sale) =>
        (sale?.items || []).some(
            (it) =>
                Math.max(0, Number(it.quantity || 0) - Number(it.returnedQuantity || 0)) > 0 &&
                !isItemLockedForReturn(it)
        )

    const canCancelSale = (sale) =>
        isAdmin &&
        sale?.status === 'completed' &&
        Number(sale?.refundedAmount || 0) === 0 &&
        !(sale?.items || []).some(isItemLockedForReturn)

    const openReturnModal = (sale) => {
        const initialQty = {}
        ;(sale.items || []).forEach((it) => {
            const medId = it.medicineId?._id || it.medicineId
            initialQty[medId] = 0
        })
        setReturnQuantities(initialQty)
        setReturnReason('')
        setReturnSale(sale)
    }

    const estimatedReturnRefund = (() => {
        if (!returnSale) return 0
        const isInclusive = returnSale.gstMode === 'inclusive'
        const subtotalSum = (returnSale.items || []).reduce(
            (sum, it) => sum + Number(it.subtotal || 0),
            0
        )
        const discountFactor =
            subtotalSum > 0
                ? Math.max(0, (subtotalSum - Number(returnSale.discount || 0)) / subtotalSum)
                : 1
        return (returnSale.items || []).reduce((sum, it) => {
            const medId = it.medicineId?._id || it.medicineId
            const qty = Number(returnQuantities[medId] || 0)
            if (qty <= 0) return sum
            const origQty = Math.max(1, Number(it.quantity || 1))
            const unitGst = Number(it.gstAmount || 0) / origQty
            const netLineSubtotal = Number(it.price || 0) * qty * discountFactor
            return sum + (isInclusive ? netLineSubtotal : netLineSubtotal + unitGst * qty)
        }, 0)
    })()

    const handleProcessReturn = async (e) => {
        e.preventDefault()
        if (!returnSale) return
        const itemsToReturn = Object.entries(returnQuantities)
            .map(([medicineId, qty]) => ({ medicineId, quantity: Number(qty || 0) }))
            .filter((entry) => entry.quantity > 0)

        if (itemsToReturn.length === 0) {
            toast.warning('Enter at least 1 item quantity to return')
            return
        }

        try {
            setReturning(true)
            const { data } = await saleAPI.returnItems(returnSale._id, {
                items: itemsToReturn,
                reason: returnReason,
            })
            toast.success(`Processed return for ${returnSale.billNumber} & restored stock`)
            if (selectedSale?._id === data._id) {
                setSelectedSale(data)
            }
            setReturnSale(null)
            fetchSales()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to process return')
        } finally {
            setReturning(false)
        }
    }

    const handleExportSales = async () => {
        try {
            const params = {}
            if (search.trim()) params.search = search.trim()
            if (statusFilter) params.status = statusFilter
            if (paymentFilter) params.paymentMethod = paymentFilter
            if (channelFilter) params.channel = channelFilter
            if (startDate) params.startDate = startDate
            if (endDate) params.endDate = endDate

            const response = await saleAPI.getAll(params)
            const rows = Array.isArray(response.data) ? response.data : response.data?.data || []
            if (rows.length === 0) {
                toast.warning('No sales records to export')
                return
            }

            exportToCSV(
                `sales-export-${new Date().toISOString().split('T')[0]}.csv`,
                ['Bill Number', 'Date', 'Customer', 'Items', 'Payment', 'Discount', 'GST', 'Total', 'Status'],
                rows.map((s) => [
                    s.billNumber,
                    s.createdAt ? new Date(s.createdAt).toLocaleString() : '',
                    s.customerName || s.customerId?.name || 'Walk-in',
                    s.items?.length || 0,
                    s.paymentMethod,
                    s.discount || 0,
                    s.gstAmount || s.tax || 0,
                    s.totalAmount || 0,
                    s.status,
                ])
            )
            toast.success(`Exported ${rows.length} sales to CSV`)
        } catch (err) {
            toast.error('Failed to export sales CSV')
        }
    }

    const completedRevenue = summary.completedRevenue || 0

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">
                        Sales & Invoices
                    </h1>
                    <p className="text-[11px] text-slate-500">
                        Review past bills, download or email PDF invoices, and process cancellations.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className="pill">{pagination.total} bills</span>
                    <span className="pill bg-teal-50 text-teal-700 font-mono">
                        Net: {formatCurrency(completedRevenue)}
                    </span>
                    <button
                        type="button"
                        onClick={handleExportSales}
                        className="btn-secondary text-xs inline-flex items-center gap-1.5"
                    >
                        {ActionIcons.download}
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm">
                    {success}
                </div>
            )}

            <ModuleStatsGrid
                items={[
                    {
                        label: 'Completed Revenue',
                        value: formatCurrency(summary.completedRevenue),
                        sub: `${summary.completedCount || 0} completed bills`,
                        tone: 'teal',
                        icon: StatsIcons.currency,
                        active: statusFilter === 'completed',
                        onClick: () => {
                            setStatusFilter(statusFilter === 'completed' ? '' : 'completed')
                            setPage(1)
                        },
                    },
                    {
                        label: 'Average Bill',
                        value: formatCurrency(summary.avgBillValue),
                        sub: `Today: ${formatCurrency(summary.todayRevenue)}`,
                        tone: 'sky',
                        icon: StatsIcons.receipt,
                        active: startDate === todayStr && endDate === todayStr,
                        actionLabel: startDate === todayStr && endDate === todayStr ? 'Today Active' : 'Today',
                        onClick: () => {
                            if (startDate === todayStr && endDate === todayStr) {
                                setStartDate('')
                                setEndDate('')
                            } else {
                                setStartDate(todayStr)
                                setEndDate(todayStr)
                            }
                            setPage(1)
                        },
                    },
                    {
                        label: 'GST Collected',
                        value: formatCurrency(summary.totalGST),
                        sub: `Discounts: ${formatCurrency(summary.totalDiscount)}`,
                        tone: 'emerald',
                        icon: StatsIcons.check,
                        actionLabel: 'View Report',
                        onClick: () => navigate('/reports?tab=gst'),
                    },
                    {
                        label: 'Cancelled Bills',
                        value: summary.cancelledCount || 0,
                        sub: 'Inventory restored',
                        tone: 'rose',
                        icon: StatsIcons.alert,
                        active: statusFilter === 'cancelled',
                        onClick: () => {
                            setStatusFilter(statusFilter === 'cancelled' ? '' : 'cancelled')
                            setPage(1)
                        },
                    },
                ]}
            />

            <div className="surface-card p-2.5 space-y-2">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
                    <input
                        type="text"
                        placeholder="Search bill #, customer..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value)
                            setPage(1)
                        }}
                        className="input-field col-span-2 lg:col-span-1"
                    />
                    <select
                        value={channelFilter}
                        onChange={(e) => {
                            setChannelFilter(e.target.value)
                            setPage(1)
                        }}
                        className="input-field"
                    >
                        <option value="">All Channels</option>
                        <option value="pos">POS</option>
                        <option value="online">Online</option>
                    </select>
                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value)
                            setPage(1)
                        }}
                        className="input-field"
                    >
                        <option value="">All Statuses</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                    <select
                        value={paymentFilter}
                        onChange={(e) => {
                            setPaymentFilter(e.target.value)
                            setPage(1)
                        }}
                        className="input-field"
                    >
                        <option value="">All Payments</option>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="digital">Digital</option>
                        <option value="cheque">Cheque</option>
                        <option value="split">Split</option>
                        {settings?.creditKhataEnabled && <option value="credit">Credit / Udhaar</option>}
                    </select>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                            setStartDate(e.target.value)
                            setPage(1)
                        }}
                        className="input-field"
                        title="From Date"
                    />
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => {
                            setEndDate(e.target.value)
                            setPage(1)
                        }}
                        className="input-field"
                        title="To Date"
                    />
                </div>
                {(search || statusFilter || paymentFilter || channelFilter || startDate || endDate) && (
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={() => {
                                setSearch('')
                                setStatusFilter('')
                                setPaymentFilter('')
                                setChannelFilter('')
                                setStartDate('')
                                setEndDate('')
                                setPage(1)
                            }}
                            className="btn-secondary text-xs py-1 px-2.5"
                        >
                            Clear Filters
                        </button>
                    </div>
                )}

                {loading ? (
                    <TableSkeleton rows={6} cols={6} />
                ) : (
                    <>
                        <div className="hidden lg:block overflow-x-auto max-h-[68vh]">
                            <table className="w-full">
                            <thead className="table-head-sticky">
                                <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                    <th className="text-left py-2.5 px-3">Bill No</th>
                                    <th className="text-left py-2.5 px-3">Customer</th>
                                    <th className="text-left py-2.5 px-3">Date</th>
                                    <th className="text-left py-2.5 px-3">Payment</th>
                                    <th className="text-right py-2.5 px-3">Total</th>
                                    <th className="text-center py-2.5 px-3">Status</th>
                                    <th className="text-center py-2.5 px-3">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sales.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="text-center py-8 text-sm text-slate-500">
                                            No sales found matching filters.
                                        </td>
                                    </tr>
                                ) : (
                                    sales.map((sale) => (
                                        <tr key={sale._id} className="table-row border-b border-slate-100 last:border-b-0">
                                            <td className="py-2.5 px-3 font-mono font-semibold text-sm text-slate-800 whitespace-nowrap">
                                                <span>{sale.billNumber}</span>
                                                {sale.saleChannel === 'online' || sale.onlineOrderNumber ? (
                                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-sans text-[10px] font-semibold">
                                                        Online{sale.onlineOrderNumber ? ` • ${sale.onlineOrderNumber}` : ''}
                                                    </span>
                                                ) : (
                                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-sans text-[10px] font-semibold">
                                                        POS
                                                    </span>
                                                )}
                                                {sale.prescriptionImageUrl && (
                                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/80 font-sans text-[10px] font-semibold">
                                                        Rx Photo
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3 text-sm text-slate-700">
                                                {sale.customerName || sale.customerId?.name || 'Walk-in Customer'}
                                            </td>
                                            <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                                                {new Date(sale.createdAt).toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-3 capitalize text-sm text-slate-600 whitespace-nowrap">
                                                {sale.paymentMethod}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 whitespace-nowrap">
                                                {formatCurrency(sale.totalAmount)}
                                            </td>
                                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <span
                                                        className={`badge ${sale.status === 'completed'
                                                            ? 'badge-success'
                                                            : sale.status === 'cancelled'
                                                                ? 'badge-danger'
                                                                : 'badge-warning'
                                                            }`}
                                                    >
                                                        {sale.status}
                                                    </span>
                                                    {sale.status === 'completed' && Number(sale.refundedAmount || 0) > 0 && (
                                                        <span className="badge badge-warning">Partial Return</span>
                                                    )}
                                                    {hasServiceItems(sale) && (
                                                        <span className="badge bg-sky-50 text-sky-700 border border-sky-200">
                                                            Lab Tests
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openDetails(sale)}
                                                        title="View Bill Details"
                                                        aria-label="View Bill Details"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                    >
                                                        {ActionIcons.eye}
                                                    </button>
                                                    {hasServiceItems(sale) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openTestResultsModal(sale)}
                                                            title="Lab Test Readings"
                                                            aria-label="Lab Test Readings"
                                                            className="inline-flex items-center justify-center p-1.5 rounded-md border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100"
                                                        >
                                                            {ActionIcons.readings}
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => printThermalReceipt(sale, settings)}
                                                        title="Print Thermal Receipt"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                    >
                                                        {ActionIcons.print}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownloadPDF(sale)}
                                                        title="Download PDF Invoice"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/60 text-teal-700 hover:bg-teal-100"
                                                    >
                                                        {ActionIcons.pdf}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => shareBillOnWhatsApp(sale, settings)}
                                                        title="Share bill on WhatsApp"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100"
                                                    >
                                                        {ActionIcons.whatsapp}
                                                    </button>
                                                    {canCancelSale(sale) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCancelSale(sale)}
                                                            title="Cancel Bill"
                                                            className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/60 text-rose-600 hover:bg-rose-100"
                                                        >
                                                            {ActionIcons.cancel}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                        </div>

                        <div className="space-y-2.5 lg:hidden">
                            {sales.length === 0 ? (
                                <div className="text-center py-8 text-sm text-slate-500">
                                    No sales found matching filters.
                                </div>
                            ) : (
                                sales.map((sale) => (
                                    <div key={sale._id} className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="font-mono font-bold text-sm text-slate-900">
                                                        {sale.billNumber}
                                                    </span>
                                                    {sale.saleChannel === 'online' || sale.onlineOrderNumber ? (
                                                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                                                            Online{sale.onlineOrderNumber ? ` • ${sale.onlineOrderNumber}` : ''}
                                                        </span>
                                                    ) : (
                                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold">
                                                            POS
                                                        </span>
                                                    )}
                                                    {sale.prescriptionImageUrl && (
                                                        <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/80 text-[10px] font-semibold">
                                                            Rx Photo
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-600 truncate mt-0.5">
                                                    {sale.customerName || sale.customerId?.name || 'Walk-in Customer'}
                                                </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="font-mono font-bold text-sm text-teal-700">
                                                    {formatCurrency(sale.totalAmount)}
                                                </p>
                                                <p className="text-[10px] uppercase text-slate-400">{sale.paymentMethod}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                            <span>{new Date(sale.createdAt).toLocaleString()}</span>
                                            <div className="flex items-center gap-1">
                                                <span
                                                    className={`badge ${sale.status === 'completed'
                                                        ? 'badge-success'
                                                        : sale.status === 'cancelled'
                                                            ? 'badge-danger'
                                                            : 'badge-warning'
                                                        }`}
                                                >
                                                    {sale.status}
                                                </span>
                                                {sale.status === 'completed' && Number(sale.refundedAmount || 0) > 0 && (
                                                    <span className="badge badge-warning">Partial</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
                                            <button type="button" onClick={() => openDetails(sale)} title="View Bill" className="p-1.5 rounded border border-slate-200 text-slate-700">
                                                {ActionIcons.eye}
                                            </button>
                                            <button type="button" onClick={() => printThermalReceipt(sale, settings)} title="Print" className="p-1.5 rounded border border-slate-200 text-slate-700">
                                                {ActionIcons.print}
                                            </button>
                                            <button type="button" onClick={() => handleDownloadPDF(sale)} title="PDF" className="p-1.5 rounded border border-teal-200 text-teal-700">
                                                {ActionIcons.pdf}
                                            </button>
                                            <button type="button" onClick={() => shareBillOnWhatsApp(sale, settings)} title="WhatsApp" className="p-1.5 rounded border border-emerald-200 text-emerald-700">
                                                {ActionIcons.whatsapp}
                                            </button>
                                            {isAdmin && sale.status === 'completed' && (
                                                <button type="button" onClick={() => handleCancelSale(sale)} title="Cancel" className="p-1.5 rounded border border-rose-200 text-rose-600">
                                                    {ActionIcons.cancel}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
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
                    </>
                )}
            </div>

            {selectedSale && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="surface-card max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="field-label">Invoice Details</p>
                                <h3 className="section-title font-mono text-xl text-slate-900 mt-1 flex items-center gap-2 flex-wrap">
                                    <span>{selectedSale.billNumber}</span>
                                    {selectedSale.saleChannel === 'online' || selectedSale.onlineOrderNumber ? (
                                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-sans text-xs font-semibold">
                                            Online{selectedSale.onlineOrderNumber ? ` • ${selectedSale.onlineOrderNumber}` : ''}
                                        </span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-sans text-xs font-semibold">
                                            POS
                                        </span>
                                    )}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {new Date(selectedSale.createdAt).toLocaleString()} • Staff:{' '}
                                    {selectedSale.staffId?.name || 'N/A'}
                                    {selectedSale.doctorName ? ` • ${formatDoctorName(selectedSale.doctorName)}` : ''}
                                    {selectedSale.prescriptionNumber ? ` (Rx: ${selectedSale.prescriptionNumber})` : ''}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedSale(null)}
                                className="btn-secondary text-xs"
                            >
                                Close
                            </button>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                            <div className="border border-slate-200 rounded-xl p-3">
                                <p className="text-xs text-slate-400">Customer</p>
                                <p className="font-semibold text-slate-800 mt-1 truncate">
                                    {selectedSale.customerName || selectedSale.customerId?.name || 'Walk-in'}
                                </p>
                                {(selectedSale.customerGstin || selectedSale.customerDlNumber) && (
                                    <p className="text-[11px] font-mono text-teal-700 mt-0.5">
                                        {[
                                            selectedSale.customerGstin ? `GSTIN: ${selectedSale.customerGstin}` : null,
                                            selectedSale.customerDlNumber ? `DL: ${selectedSale.customerDlNumber}` : null,
                                        ]
                                            .filter(Boolean)
                                            .join(' • ')}
                                    </p>
                                )}
                            </div>
                            <div className="border border-slate-200 rounded-xl p-3">
                                <p className="text-xs text-slate-400">Payment</p>
                                <p className="font-semibold text-slate-800 capitalize mt-1">
                                    {selectedSale.saleMode === 'wholesale' ? 'B2B • ' : ''}
                                    {selectedSale.paymentMethod === 'credit' ? 'Credit / Udhaar' : selectedSale.paymentMethod}
                                </p>
                                {selectedSale.paymentMethod === 'credit' && (
                                    <div className="mt-1 space-y-0.5 text-[11px] font-mono">
                                        <div className="text-emerald-700">
                                            Paid: {formatCurrency(selectedSale.amountPaid || 0)}
                                        </div>
                                        <div className={Number(selectedSale.dueAmount || 0) > 0 ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                                            Due: {formatCurrency(selectedSale.dueAmount || 0)}
                                        </div>
                                    </div>
                                )}
                                {selectedSale.paymentMethod === 'split' &&
                                    Array.isArray(selectedSale.paymentBreakdown) &&
                                    selectedSale.paymentBreakdown.length > 0 && (
                                        <div className="mt-1 space-y-0.5 text-[11px] text-slate-500 font-mono">
                                            {selectedSale.paymentBreakdown.map((p, i) => (
                                                <div key={i} className="capitalize">
                                                    {p.method}: {formatCurrency(p.amount)}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                            </div>
                            <div className="border border-slate-200 rounded-xl p-3">
                                <p className="text-xs text-slate-400">
                                    {selectedSale.gstMode === 'inclusive' ? 'GST (Incl.) & Discount' : 'GST & Discount'}
                                </p>
                                <div className="font-mono text-xs font-semibold text-slate-800 mt-1 space-y-0.5">
                                    <div>
                                        {selectedSale.gstMode === 'inclusive'
                                            ? `${formatCurrency(selectedSale.gstAmount)} incl.`
                                            : `+${formatCurrency(selectedSale.gstAmount)}`}
                                    </div>
                                    <div className={Number(selectedSale.discount || 0) > 0 ? 'text-amber-700' : 'text-slate-400'}>
                                        Disc: -{formatCurrency(selectedSale.discount)}
                                    </div>
                                </div>
                            </div>
                            <div className="border border-slate-200 rounded-xl p-3">
                                <p className="text-xs text-slate-400">Total</p>
                                <p className="font-mono font-bold text-teal-700 mt-1">
                                    {formatCurrency(selectedSale.totalAmount)}
                                </p>
                            </div>
                        </div>

                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="text-left py-2.5 px-3">Medicine</th>
                                        <th className="text-right py-2.5 px-3">Qty</th>
                                        <th className="text-right py-2.5 px-3">Price</th>
                                        <th className="text-right py-2.5 px-3">Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selectedSale.items?.map((item, idx) => (
                                        <tr key={idx} className="border-t border-slate-100">
                                            <td className="py-2.5 px-3 font-medium">
                                                <div className="flex items-center gap-2">
                                                    {item.medicineId?.imageUrl && (
                                                        <img
                                                            src={resolveMediaUrl(item.medicineId.imageUrl)}
                                                            alt={item.medicineName}
                                                            className="h-7 w-7 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                                                        />
                                                    )}
                                                    <div>
                                                        <span>{item.medicineName}</span>
                                                        {Number(item.returnedQuantity || 0) > 0 && (
                                                            <span className="badge badge-warning ml-1.5 text-[10px]">
                                                                Returned: {item.returnedQuantity}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono">
                                                {item.quantity}
                                                {Number(item.freeQuantity || 0) > 0 && (
                                                    <span className="block text-[10px] text-emerald-700 font-semibold">
                                                        +{item.freeQuantity} free
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.price)}</td>
                                            <td className="py-2.5 px-3 text-right font-mono font-semibold">
                                                {formatCurrency(item.subtotal)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {selectedSale.prescriptionImageUrl && (
                            <div className="border border-teal-200 bg-teal-50/40 rounded-xl p-3 flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <img
                                        src={resolveMediaUrl(selectedSale.prescriptionImageUrl)}
                                        alt="Doctor Prescription"
                                        className="h-12 w-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <p className="field-label text-teal-800">Attached Prescription</p>
                                        <p className="text-xs text-slate-600 truncate">
                                            {selectedSale.doctorName ? formatDoctorName(selectedSale.doctorName) : 'Doctor slip'}
                                            {selectedSale.prescriptionNumber ? ` • Rx #${selectedSale.prescriptionNumber}` : ''}
                                        </p>
                                    </div>
                                </div>
                                <a
                                    href={resolveMediaUrl(selectedSale.prescriptionImageUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-secondary text-xs shrink-0"
                                >
                                    View Full
                                </a>
                            </div>
                        )}

                        {Array.isArray(selectedSale.returns) && selectedSale.returns.length > 0 && (
                            <div className="border border-amber-200 bg-amber-50/50 rounded-xl p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <p className="field-label text-amber-800">Return History</p>
                                    <span className="font-mono text-xs font-bold text-amber-800">
                                        Total Refunded: {formatCurrency(selectedSale.refundedAmount)}
                                    </span>
                                </div>
                                <div className="space-y-1.5 text-xs text-slate-700">
                                    {selectedSale.returns.map((ret, idx) => (
                                        <div key={idx} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-1.5">
                                            <span>
                                                {ret.creditNoteNumber && (
                                                    <span className="font-mono font-semibold text-amber-900 mr-1.5">
                                                        {ret.creditNoteNumber} •
                                                    </span>
                                                )}
                                                {new Date(ret.returnedAt).toLocaleString()}
                                                {ret.reason ? ` — ${ret.reason}` : ''}
                                                {' ('}
                                                {(ret.items || []).map((i) => `${i.medicineName} ×${i.quantity}`).join(', ')}
                                                {')'}
                                            </span>
                                            <span className="font-mono font-semibold text-amber-800">
                                                -{formatCurrency(ret.refundAmount)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => printThermalReceipt(selectedSale, settings)}
                                className="btn-dark text-xs px-3 py-1.5 whitespace-nowrap"
                            >
                                Print 80mm
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDownloadPDF(selectedSale)}
                                className="btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
                            >
                                Download PDF
                            </button>
                            <button
                                type="button"
                                onClick={() => shareBillOnWhatsApp(selectedSale, settings)}
                                className="btn-success text-xs px-3 py-1.5 whitespace-nowrap"
                            >
                                WhatsApp
                            </button>
                            {selectedSale.status === 'completed' && (
                                <>
                                    {hasRemainingReturnable(selectedSale) && (
                                        <button
                                            type="button"
                                            onClick={() => openReturnModal(selectedSale)}
                                            className="btn-warning text-xs px-3 py-1.5 whitespace-nowrap"
                                        >
                                            Return Items
                                        </button>
                                    )}
                                    {canCancelSale(selectedSale) && (
                                        <button
                                            type="button"
                                            onClick={() => handleCancelSale(selectedSale)}
                                            className="btn-danger text-xs px-3 py-1.5 whitespace-nowrap"
                                        >
                                            Cancel Bill
                                        </button>
                                    )}
                                </>
                            )}
                        </div>

                        {settings?.emailEnabled && (
                            <div className="pt-3 border-t border-slate-200 flex gap-2">
                                <input
                                    type="email"
                                    placeholder="Customer email"
                                    value={emailInput}
                                    onChange={(e) => setEmailInput(e.target.value)}
                                    className="input-field flex-1"
                                />
                                <button
                                    type="button"
                                    onClick={handleSendEmail}
                                    disabled={sendingEmail}
                                    className="btn-success"
                                >
                                    {sendingEmail ? 'Sending...' : 'Email Invoice'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <Modal
                open={Boolean(returnSale)}
                onClose={() => setReturnSale(null)}
                maxWidth="max-w-xl"
                eyebrow="Sales Return"
                title={`Return Items — ${returnSale?.billNumber || ''}`}
                subtitle="Select return quantities below. Stock will be restored automatically."
            >
                {returnSale && (
                    <form onSubmit={handleProcessReturn} className="space-y-4">
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-xs sm:text-sm">
                                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="text-left py-2 px-3">Medicine</th>
                                        <th className="text-right py-2 px-3">Sold</th>
                                        <th className="text-right py-2 px-3">Remaining</th>
                                        <th className="text-right py-2 px-3">Return Qty</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(returnSale.items || []).map((it, idx) => {
                                        const medId = it.medicineId?._id || it.medicineId
                                        const remaining = Math.max(0, Number(it.quantity || 0) - Number(it.returnedQuantity || 0))
                                        return (
                                            <tr key={idx} className="border-t border-slate-100">
                                                <td className="py-2 px-3 font-medium text-slate-800">
                                                    {it.medicineName}
                                                    {isItemLockedForReturn(it) && (
                                                        <span className="ml-1.5 badge badge-success text-[10px]">
                                                            Report Ready
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-2 px-3 text-right font-mono">{it.quantity}</td>
                                                <td className="py-2 px-3 text-right font-mono text-teal-700">
                                                    {isItemLockedForReturn(it) ? 0 : remaining}
                                                </td>
                                                <td className="py-2 px-3 text-right">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={isItemLockedForReturn(it) ? 0 : remaining}
                                                        disabled={remaining === 0 || isItemLockedForReturn(it)}
                                                        value={returnQuantities[medId] ?? 0}
                                                        onChange={(e) => {
                                                            const next = Math.min(remaining, Math.max(0, Number(e.target.value || 0)))
                                                            setReturnQuantities((prev) => ({ ...prev, [medId]: next }))
                                                        }}
                                                        className="input-field w-20 text-right font-mono"
                                                    />
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div>
                            <label className="field-label mb-1">Return Reason (Optional)</label>
                            <input
                                type="text"
                                placeholder="e.g. Patient changed prescription / damaged strip"
                                value={returnReason}
                                onChange={(e) => setReturnReason(e.target.value)}
                                className="input-field"
                            />
                        </div>

                        <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm">
                            <span className="font-medium text-amber-900">Estimated Refund</span>
                            <span className="font-mono font-bold text-amber-900">
                                {formatCurrency(estimatedReturnRefund)}
                            </span>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button type="button" onClick={() => setReturnSale(null)} className="btn-secondary">
                                Cancel
                            </button>
                            <button type="submit" disabled={returning} className="btn-warning">
                                {returning ? 'Processing...' : 'Process Return'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            <Modal
                open={Boolean(testModalSale)}
                onClose={() => setTestModalSale(null)}
                maxWidth="max-w-2xl"
                eyebrow="Diagnostics & Vitals"
                title={`Test Readings — ${testModalSale?.billNumber || ''}`}
            >
                {testModalSale && (
                    <form onSubmit={handleSaveTestResults} className="space-y-3">
                        <div className="text-xs text-slate-600 flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                            <span>
                                Patient:{' '}
                                <strong className="text-slate-900">
                                    {testModalSale.customerName || testModalSale.customerId?.name || 'Walk-in Patient'}
                                </strong>
                            </span>
                            {(testModalSale.customerPhone || testModalSale.customerId?.phone) && (
                                <span className="font-mono">
                                    {testModalSale.customerPhone || testModalSale.customerId?.phone}
                                </span>
                            )}
                        </div>

                        <div className="space-y-2.5">
                            {testResultsForm.map((t, idx) => (
                                <div key={t.itemId} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-white">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                                            <p className="text-[11px] text-slate-500">
                                                {[t.sampleType && `Sample: ${t.sampleType}`, t.normalRange && `Ref: ${t.normalRange}`]
                                                    .filter(Boolean)
                                                    .join(' • ') || 'Diagnostic Checkup'}
                                            </p>
                                        </div>
                                        <select
                                            value={t.testStatus}
                                            onChange={(e) => {
                                                const val = e.target.value
                                                setTestResultsForm((prev) =>
                                                    prev.map((row, i) => (i === idx ? { ...row, testStatus: val } : row))
                                                )
                                            }}
                                            className="input-field w-44 text-xs"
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
                                            placeholder="e.g. BP: 120/80 mmHg, TSH: 2.8 mIU/L, Sugar: 108 mg/dL"
                                            value={t.testResult}
                                            onChange={(e) => {
                                                const val = e.target.value
                                                setTestResultsForm((prev) =>
                                                    prev.map((row, i) => (i === idx ? { ...row, testResult: val } : row))
                                                )
                                            }}
                                            className="input-field"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={shareTestResultsOnWhatsApp}
                                className="btn-secondary text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                            >
                                Send Result on WhatsApp
                            </button>
                            <div className="flex gap-2">
                                <button type="button" onClick={() => setTestModalSale(null)} className="btn-secondary">
                                    Close
                                </button>
                                <button type="submit" disabled={savingTests} className="btn-primary">
                                    {savingTests ? 'Saving...' : 'Save Readings'}
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    )
}
