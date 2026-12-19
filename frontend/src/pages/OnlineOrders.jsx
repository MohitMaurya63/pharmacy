import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { medicineAPI, resolveMediaUrl, saleAPI, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useUI } from '../context/UIContext'
import { useSettings } from '../context/SettingsContext'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import { PageSkeleton } from '../components/common/Skeleton'

const PAYMENT_LABEL = {
    cod: 'COD',
    upi_qr: 'UPI QR',
    upi: 'UPI on Delivery',
    pay_at_store: 'Pay at Store',
}

export default function OnlineOrdersAdmin() {
    const { toast, confirm } = useUI()
    const { settings } = useSettings()
    const [orders, setOrders] = useState([])
    const [summary, setSummary] = useState({ pending: 0, confirmed: 0, packed: 0, completed: 0, cancelled: 0 })
    const [statusFilter, setStatusFilter] = useState('')
    const [search, setSearch] = useState('')
    const [selectedOrder, setSelectedOrder] = useState(null)
    const [quoteSearch, setQuoteSearch] = useState('')
    const [quoteResults, setQuoteResults] = useState([])
    const [quoteItems, setQuoteItems] = useState([])
    const [quoting, setQuoting] = useState(false)
    const [loading, setLoading] = useState(true)
    const [updatingId, setUpdatingId] = useState('')

    useEffect(() => {
        const timer = setTimeout(() => {
            loadOrders()
        }, 200)
        return () => clearTimeout(timer)
    }, [statusFilter, search])

    const loadOrders = async () => {
        try {
            setLoading(true)
            const params = {}
            if (statusFilter) params.status = statusFilter
            if (search.trim()) params.search = search.trim()
            const { data } = await storefrontAPI.getOrders(params)
            setOrders(data?.data || [])
            if (data?.summary) setSummary(data.summary)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load online orders')
        } finally {
            setLoading(false)
        }
    }

    const handleDownloadOrderPdf = async (order) => {
        if (!order?.saleId) return
        try {
            const res = await saleAPI.downloadInvoice(order.saleId)
            const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
            const a = document.createElement('a')
            a.href = url
            a.download = `Invoice-${order.billNumber || order.orderNumber}.pdf`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(url)
        } catch {
            toast.error('Failed to download PDF invoice')
        }
    }

    const handleWhatsAppCustomer = (order) => {
        const phone = String(order.customerPhone || '').replace(/\D/g, '')
        if (!phone) {
            toast.warning('Customer phone number missing')
            return
        }
        const cc = phone.length === 10 ? '91' : ''
        const storeName = settings?.pharmacyName || 'Pharmacy'
        const itemsText = (order.items || [])
            .map((i) => `- ${i.medicineName} x ${i.quantity} ${i.packType || 'Strip'}`)
            .join('\n')
        const msg =
            `Hello ${order.customerName},\n` +
            `Update from *${storeName}* for Order *${order.orderNumber}*:\n` +
            `Status: *${String(order.status || '').toUpperCase()}*\n` +
            (order.billNumber ? `Bill No: ${order.billNumber}\n` : '') +
            `Total: ${formatCurrency(order.totalAmount)}\n` +
            (itemsText ? `\nItems:\n${itemsText}` : '')
        window.open(`https://wa.me/${cc}${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
    }

    const openOrderModal = (order) => {
        setSelectedOrder(order)
        setQuoteSearch('')
        setQuoteResults([])
        setQuoteItems(
            (order.items || []).map((it) => ({
                medicineId: it.medicineId?._id || it.medicineId,
                medicineName: it.medicineName,
                price: Number(it.price || 0),
                packType: it.packType || 'Strip',
                quantity: Number(it.quantity || 1),
            }))
        )
    }

    useEffect(() => {
        if (!selectedOrder || !quoteSearch.trim()) {
            setQuoteResults([])
            return undefined
        }
        const timer = setTimeout(async () => {
            try {
                const { data } = await medicineAPI.getAll({ search: quoteSearch.trim(), limit: 8 })
                setQuoteResults(data?.data || [])
            } catch {
                setQuoteResults([])
            }
        }, 250)
        return () => clearTimeout(timer)
    }, [quoteSearch, selectedOrder])

    const handleSaveQuote = async () => {
        if (!selectedOrder || quoteItems.length === 0) {
            toast.warning('Add at least one medicine to quote')
            return
        }
        try {
            setQuoting(true)
            const { data } = await storefrontAPI.quoteOrder(
                selectedOrder._id,
                quoteItems.map((it) => ({ medicineId: it.medicineId, quantity: it.quantity }))
            )
            setSelectedOrder(data)
            toast.success(`Quote saved (${formatCurrency(data.totalAmount)}) — order confirmed!`)
            loadOrders()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save quote')
        } finally {
            setQuoting(false)
        }
    }

    const handleStatusChange = async (order, nextStatus) => {
        if (nextStatus === 'completed') {
            const ok = await confirm({
                title: 'Complete Order & Generate Bill',
                message: `Mark ${order.orderNumber} as Completed? This will deduct stock and create a Tax Invoice.`,
                confirmLabel: 'Complete & Bill',
            })
            if (!ok) return
        }
        try {
            setUpdatingId(order._id)
            const { data } = await storefrontAPI.updateOrderStatus(order._id, nextStatus)
            toast.success(
                nextStatus === 'completed' && data.billNumber
                    ? `Order completed! Bill ${data.billNumber} generated.`
                    : `Order marked ${nextStatus}`
            )
            loadOrders()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update order')
        } finally {
            setUpdatingId('')
        }
    }

    if (loading && orders.length === 0) {
        return <PageSkeleton stats={4} rows={6} />
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">Online Store Orders</h1>
                    <p className="text-[11px] text-slate-500">
                        Manage public /shop orders: Confirm → Pack → Complete &amp; Auto-Generate POS Bill.
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <a
                        href={
                            import.meta.env.VITE_STOREFRONT_URL ||
                            (typeof window !== 'undefined' && window.location.hostname === 'localhost'
                                ? 'http://localhost:3001'
                                : 'https://pharmacy-beige-one.vercel.app')
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary inline-flex items-center gap-1.5"
                    >
                        {ActionIcons.eye}
                        <span>Open Storefront →</span>
                    </a>
                    <button type="button" onClick={loadOrders} className="btn-primary inline-flex items-center gap-1.5">
                        {ActionIcons.refresh}
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            <ModuleStatsGrid
                items={[
                    {
                        label: 'Pending Orders',
                        value: summary.pending || 0,
                        sub: 'Needs confirmation',
                        tone: 'amber',
                        icon: StatsIcons.clock,
                        active: statusFilter === 'pending',
                        onClick: () => setStatusFilter((p) => (p === 'pending' ? '' : 'pending')),
                    },
                    {
                        label: 'Confirmed',
                        value: summary.confirmed || 0,
                        sub: 'Ready to pack',
                        tone: 'sky',
                        icon: StatsIcons.box,
                        active: statusFilter === 'confirmed',
                        onClick: () => setStatusFilter((p) => (p === 'confirmed' ? '' : 'confirmed')),
                    },
                    {
                        label: 'Packed / Ready',
                        value: summary.packed || 0,
                        sub: 'Out for delivery / pickup',
                        tone: 'teal',
                        icon: StatsIcons.truck,
                        active: statusFilter === 'packed',
                        onClick: () => setStatusFilter((p) => (p === 'packed' ? '' : 'packed')),
                    },
                    {
                        label: 'Completed & Billed',
                        value: summary.completed || 0,
                        sub: 'Converted to Tax Invoice',
                        tone: 'emerald',
                        icon: StatsIcons.check,
                        active: statusFilter === 'completed',
                        onClick: () => setStatusFilter((p) => (p === 'completed' ? '' : 'completed')),
                    },
                ]}
            />

            <div className="surface-card p-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="text"
                        placeholder="Search Order # (ORD...), Customer Name, Phone, or Bill #..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input-field max-w-md text-xs"
                    />
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="input-field max-w-[180px] text-xs"
                    >
                        <option value="">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="packed">Packed / Ready</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                    {(search || statusFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearch('')
                                setStatusFilter('')
                            }}
                            className="btn-secondary py-1.5 px-2.5 text-xs"
                        >
                            Clear
                        </button>
                    )}
                </div>

                <div className="hidden lg:block overflow-x-auto max-h-[68vh]">
                    <table className="w-full text-xs">
                        <thead className="table-head-sticky border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="text-left py-2 px-2.5">Order #</th>
                                <th className="text-left py-2 px-2.5">Customer &amp; Mode</th>
                                <th className="text-left py-2 px-2.5">Items &amp; Details</th>
                                <th className="text-right py-2 px-2.5">Total &amp; Payment</th>
                                <th className="text-center py-2 px-2.5">Status</th>
                                <th className="text-right py-2 px-2.5">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-10 text-center text-slate-400">
                                        No online orders found. Share your <span className="font-mono font-semibold text-teal-700">/shop</span> link with customers!
                                    </td>
                                </tr>
                            ) : (
                                orders.map((order) => (
                                    <tr key={order._id} className="table-row border-b border-slate-100 last:border-b-0">
                                        <td className="py-2.5 px-2.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                                            {order.orderNumber}
                                            <span className="block text-[10px] font-normal text-slate-400">
                                                {new Date(order.createdAt).toLocaleString()}
                                            </span>
                                        </td>
                                        <td className="py-2.5 px-2.5">
                                            <p className="font-semibold text-slate-800">{order.customerName}</p>
                                            <p className="font-mono text-[11px] text-slate-500">{order.customerPhone}</p>
                                            <span className={`pill text-[10px] mt-0.5 ${order.fulfillmentType === 'pickup' ? 'bg-sky-50 text-sky-700' : 'bg-teal-50 text-teal-700'}`}>
                                                {order.fulfillmentType === 'pickup' ? 'Click & Collect' : 'Home Delivery'}
                                            </span>
                                            {order.deliveryAddress && order.fulfillmentType === 'delivery' && (
                                                <p className="text-[10px] text-slate-400 truncate max-w-[200px] mt-0.5">
                                                    {order.deliveryAddress}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-2.5 space-y-0.5">
                                            {(order.items || []).map((it, idx) => (
                                                <div key={idx} className="text-[11px] text-slate-700">
                                                    {it.medicineName} × {it.quantity} {it.packType || 'Strip'}
                                                </div>
                                            ))}
                                            {order.prescriptionImageUrl && (
                                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-semibold">
                                                    Rx Attached
                                                </span>
                                            )}
                                            {order.labBooking?.preferredDate && (
                                                <p className="text-[10px] text-indigo-700 font-medium mt-0.5">
                                                    Lab: {order.labBooking.collectionType === 'home_collection' ? 'Home' : 'Lab Visit'} • {order.labBooking.preferredDate} ({order.labBooking.timeSlot})
                                                </p>
                                            )}
                                            {order.notes && <p className="text-[10px] text-slate-400">Note: {order.notes}</p>}
                                        </td>
                                        <td className="py-2.5 px-2.5 text-right font-mono font-bold text-teal-700 whitespace-nowrap">
                                            <div>{formatCurrency(order.totalAmount)}</div>
                                            <div className="text-[10px] font-sans font-semibold text-slate-500">
                                                {PAYMENT_LABEL[order.paymentPreference] || order.paymentPreference || 'COD'}
                                            </div>
                                            {order.upiTransactionId && (
                                                <div className="text-[9.5px] font-mono text-teal-700">
                                                    UTR: {order.upiTransactionId}
                                                </div>
                                            )}
                                            {Number(order.deliveryCharge || 0) > 0 && (
                                                <div className="text-[9.5px] font-sans font-normal text-slate-400">
                                                    +Del {order.deliveryCharge}
                                                </div>
                                            )}
                                            {Number(order.discountAmount || 0) > 0 && (
                                                <div className="text-[9.5px] font-sans font-normal text-emerald-600">
                                                    -Disc {order.discountAmount}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                                            <span
                                                className={`badge text-[10px] capitalize ${
                                                    order.status === 'completed'
                                                        ? 'badge-success'
                                                        : order.status === 'cancelled'
                                                            ? 'badge-danger'
                                                            : 'badge-warning'
                                                }`}
                                            >
                                                {order.status}
                                            </span>
                                            {order.billNumber && (
                                                <Link
                                                    to={`/sales?search=${order.billNumber}`}
                                                    className="block font-mono text-[10px] text-teal-700 hover:underline mt-0.5"
                                                >
                                                    {order.billNumber}
                                                </Link>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openOrderModal(order)}
                                                    title="View Order Details"
                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                >
                                                    {ActionIcons.eye}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleWhatsAppCustomer(order)}
                                                    title="Message Customer on WhatsApp"
                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100"
                                                >
                                                    {ActionIcons.whatsapp}
                                                </button>
                                                {order.status === 'pending' && (
                                                    <button
                                                        type="button"
                                                        disabled={updatingId === order._id}
                                                        onClick={() => handleStatusChange(order, 'confirmed')}
                                                        title="Confirm Order"
                                                        aria-label="Confirm Order"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-sky-200 bg-sky-50/70 text-sky-700 hover:bg-sky-100"
                                                    >
                                                        {ActionIcons.check}
                                                    </button>
                                                )}
                                                {(order.status === 'pending' || order.status === 'confirmed') && (
                                                    <button
                                                        type="button"
                                                        disabled={updatingId === order._id}
                                                        onClick={() => handleStatusChange(order, 'packed')}
                                                        title="Mark Packed / Ready"
                                                        aria-label="Mark Packed / Ready"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100"
                                                    >
                                                        {ActionIcons.pack}
                                                    </button>
                                                )}
                                                {order.status !== 'completed' && order.status !== 'cancelled' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={updatingId === order._id}
                                                            onClick={() => handleStatusChange(order, 'completed')}
                                                            title="Complete & Generate Bill"
                                                            aria-label="Complete & Generate Bill"
                                                            className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-600 bg-teal-600 text-white hover:bg-teal-700"
                                                        >
                                                            {ActionIcons.bill}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={updatingId === order._id}
                                                            onClick={() => handleStatusChange(order, 'cancelled')}
                                                            title="Cancel Order"
                                                            aria-label="Cancel Order"
                                                            className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/60 text-rose-600 hover:bg-rose-100"
                                                        >
                                                            {ActionIcons.cancel}
                                                        </button>
                                                    </>
                                                )}
                                                {order.status === 'completed' && order.billNumber && (
                                                    <>
                                                        <Link
                                                            to={`/sales?search=${order.billNumber}`}
                                                            title={`View Bill (${order.billNumber})`}
                                                            aria-label={`View Bill (${order.billNumber})`}
                                                            className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                        >
                                                            {ActionIcons.bill}
                                                        </Link>
                                                        {order.saleId && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDownloadOrderPdf(order)}
                                                                title="Download Tax Invoice PDF"
                                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/60 text-teal-700 hover:bg-teal-100"
                                                            >
                                                                {ActionIcons.pdf}
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Cards View */}
                <div className="space-y-2.5 lg:hidden">
                    {orders.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                            No online orders found. Share your <span className="font-mono font-semibold text-teal-700">/shop</span> link with customers!
                        </div>
                    ) : (
                        orders.map((order) => (
                            <div key={order._id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-mono font-bold text-sm text-slate-900">{order.orderNumber}</p>
                                        <p className="text-[10.5px] text-slate-400">{new Date(order.createdAt).toLocaleString()}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-mono font-bold text-sm text-teal-700">{formatCurrency(order.totalAmount)}</p>
                                        <span className="text-[10px] font-semibold text-slate-500">
                                            {PAYMENT_LABEL[order.paymentPreference] || order.paymentPreference || 'COD'}
                                        </span>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                        <p className="font-semibold text-slate-800">{order.customerName}</p>
                                        <p className="font-mono text-[11px] text-slate-500">{order.customerPhone}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className={`pill text-[10px] ${order.fulfillmentType === 'pickup' ? 'bg-sky-50 text-sky-700' : 'bg-teal-50 text-teal-700'}`}>
                                            {order.fulfillmentType === 'pickup' ? 'Click & Collect' : 'Home Delivery'}
                                        </span>
                                        <span
                                            className={`badge text-[10px] capitalize ${
                                                order.status === 'completed'
                                                    ? 'badge-success'
                                                    : order.status === 'cancelled'
                                                        ? 'badge-danger'
                                                        : 'badge-warning'
                                            }`}
                                        >
                                            {order.status}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-[11px] text-slate-600 space-y-0.5 border-t border-slate-100 pt-1.5">
                                    {(order.items || []).map((it, idx) => (
                                        <div key={idx}>
                                            {it.medicineName} × {it.quantity} {it.packType || 'Strip'}
                                        </div>
                                    ))}
                                </div>
                                <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => openOrderModal(order)}
                                        title="View Order Details"
                                        className="icon-btn border-slate-200 bg-white text-slate-700"
                                    >
                                        {ActionIcons.eye}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleWhatsAppCustomer(order)}
                                        title="WhatsApp Customer"
                                        className="icon-btn border-emerald-200 bg-emerald-50/70 text-emerald-700"
                                    >
                                        {ActionIcons.whatsapp}
                                    </button>
                                    {order.status === 'pending' && (
                                        <button
                                            type="button"
                                            disabled={updatingId === order._id}
                                            onClick={() => handleStatusChange(order, 'confirmed')}
                                            title="Confirm Order"
                                            className="icon-btn border-sky-200 bg-sky-50/70 text-sky-700"
                                        >
                                            {ActionIcons.check}
                                        </button>
                                    )}
                                    {(order.status === 'pending' || order.status === 'confirmed') && (
                                        <button
                                            type="button"
                                            disabled={updatingId === order._id}
                                            onClick={() => handleStatusChange(order, 'packed')}
                                            title="Mark Packed"
                                            className="icon-btn border-indigo-200 bg-indigo-50/70 text-indigo-700"
                                        >
                                            {ActionIcons.pack}
                                        </button>
                                    )}
                                    {order.status !== 'completed' && order.status !== 'cancelled' && (
                                        <>
                                            <button
                                                type="button"
                                                disabled={updatingId === order._id}
                                                onClick={() => handleStatusChange(order, 'completed')}
                                                title="Complete & Bill"
                                                className="icon-btn border-teal-600 bg-teal-600 text-white"
                                            >
                                                {ActionIcons.bill}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={updatingId === order._id}
                                                onClick={() => handleStatusChange(order, 'cancelled')}
                                                title="Cancel Order"
                                                className="icon-btn border-rose-200 bg-rose-50/70 text-rose-600"
                                            >
                                                {ActionIcons.cancel}
                                            </button>
                                        </>
                                    )}
                                    {order.status === 'completed' && order.billNumber && (
                                        <>
                                            <Link
                                                to={`/sales?search=${order.billNumber}`}
                                                title={`View Bill (${order.billNumber})`}
                                                className="icon-btn border-slate-200 bg-white text-slate-700"
                                            >
                                                {ActionIcons.bill}
                                            </Link>
                                            {order.saleId && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadOrderPdf(order)}
                                                    title="Download PDF"
                                                    className="icon-btn border-teal-200 bg-teal-50/70 text-teal-700"
                                                >
                                                    {ActionIcons.pdf}
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {selectedOrder && (
                <Modal
                    open={Boolean(selectedOrder)}
                    onClose={() => setSelectedOrder(null)}
                    title={`Order ${selectedOrder.orderNumber}`}
                    maxWidth="max-w-xl"
                >
                    <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-slate-400">Customer</p>
                                <p className="font-semibold text-slate-900">{selectedOrder.customerName}</p>
                                <p className="font-mono text-slate-600">{selectedOrder.customerPhone}</p>
                            </div>
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-[10px] uppercase font-bold text-slate-400">Fulfillment &amp; Payment</p>
                                    <span
                                        className={`badge text-[10px] capitalize ${
                                            selectedOrder.status === 'completed'
                                                ? 'badge-success'
                                                : selectedOrder.status === 'cancelled'
                                                    ? 'badge-danger'
                                                    : 'badge-warning'
                                        }`}
                                    >
                                        {selectedOrder.status}
                                    </span>
                                </div>
                                <p className="font-semibold text-slate-900">
                                    {selectedOrder.fulfillmentType === 'pickup' ? 'Click & Collect' : 'Home Delivery'}
                                </p>
                                <p className="text-slate-600">
                                    {PAYMENT_LABEL[selectedOrder.paymentPreference] || selectedOrder.paymentPreference}
                                    {selectedOrder.upiTransactionId ? ` • UTR: ${selectedOrder.upiTransactionId}` : ''}
                                </p>
                            </div>
                            {selectedOrder.deliveryAddress && (
                                <div className="col-span-2">
                                    <p className="text-[10px] uppercase font-bold text-slate-400">Delivery Address</p>
                                    <p className="text-slate-700">{selectedOrder.deliveryAddress}</p>
                                </div>
                            )}
                            {selectedOrder.labBooking?.preferredDate && (
                                <div className="col-span-2">
                                    <p className="text-[10px] uppercase font-bold text-indigo-500">Lab Collection Slot</p>
                                    <p className="text-indigo-800 font-semibold">
                                        {selectedOrder.labBooking.collectionType === 'home_collection' ? 'Home Collection' : 'Lab Visit'} • {selectedOrder.labBooking.preferredDate} • {selectedOrder.labBooking.timeSlot}
                                    </p>
                                </div>
                            )}
                        </div>

                        {selectedOrder.prescriptionImageUrl && (
                            <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-2.5 space-y-1.5">
                                <p className="text-[10.5px] font-bold text-teal-800 uppercase">Uploaded Prescription</p>
                                <a
                                    href={resolveMediaUrl(selectedOrder.prescriptionImageUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block"
                                >
                                    <img
                                        src={resolveMediaUrl(selectedOrder.prescriptionImageUrl)}
                                        alt="Prescription"
                                        className="max-h-44 rounded-lg border border-teal-200 object-contain bg-white"
                                    />
                                </a>
                            </div>
                        )}

                        {selectedOrder.status !== 'completed' && selectedOrder.status !== 'cancelled' && (
                            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <p className="text-[11px] font-bold text-indigo-900 uppercase">
                                        Rx / Order Quote Builder
                                    </p>
                                    {selectedOrder.quoteStatus && selectedOrder.quoteStatus !== 'none' && (
                                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase">
                                            {selectedOrder.quoteStatus}
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Search medicine to add to quote..."
                                        value={quoteSearch}
                                        onChange={(e) => setQuoteSearch(e.target.value)}
                                        className="input-field text-xs bg-white"
                                    />
                                    {quoteResults.length > 0 && (
                                        <div className="mt-1 max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-md divide-y divide-slate-100">
                                            {quoteResults.map((med) => (
                                                <button
                                                    key={med._id}
                                                    type="button"
                                                    onClick={() => {
                                                        setQuoteItems((prev) => {
                                                            const existing = prev.find((p) => String(p.medicineId) === String(med._id))
                                                            if (existing) {
                                                                return prev.map((p) =>
                                                                    String(p.medicineId) === String(med._id)
                                                                        ? { ...p, quantity: p.quantity + 1 }
                                                                        : p
                                                                )
                                                            }
                                                            return [
                                                                ...prev,
                                                                {
                                                                    medicineId: med._id,
                                                                    medicineName: med.name,
                                                                    price: Number(med.price || 0),
                                                                    packType: med.packType || 'Strip',
                                                                    quantity: 1,
                                                                },
                                                            ]
                                                        })
                                                        setQuoteSearch('')
                                                        setQuoteResults([])
                                                    }}
                                                    className="w-full px-2.5 py-1.5 text-left text-xs hover:bg-teal-50 flex items-center justify-between"
                                                >
                                                    <span className="font-medium text-slate-800">{med.name}</span>
                                                    <span className="font-mono text-teal-700 font-semibold">
                                                        {formatCurrency(med.price)} • Stock {med.quantity}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {quoteItems.length > 0 && (
                                    <div className="space-y-1">
                                        {quoteItems.map((qi, idx) => (
                                            <div key={idx} className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-2.5 py-1">
                                                <span className="truncate font-medium text-slate-800 flex-1">{qi.medicineName}</span>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={qi.quantity}
                                                    onChange={(e) => {
                                                        const qty = Math.max(1, Number(e.target.value || 1))
                                                        setQuoteItems((prev) => prev.map((p, i) => (i === idx ? { ...p, quantity: qty } : p)))
                                                    }}
                                                    className="input-field w-14 py-0.5 text-center font-mono text-xs"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setQuoteItems((prev) => prev.filter((_, i) => i !== idx))}
                                                    className="text-rose-600 hover:text-rose-800 text-xs font-bold px-1"
                                                    title="Remove"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                        <div className="flex justify-end pt-1">
                                            <button
                                                type="button"
                                                disabled={quoting}
                                                onClick={handleSaveQuote}
                                                className="btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1"
                                            >
                                                {ActionIcons.check}
                                                <span>{quoting ? 'Saving Quote...' : 'Save & Send Quote'}</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="rounded-xl border border-slate-200 overflow-hidden">
                            <table className="w-full text-xs">
                                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                                    <tr>
                                        <th className="text-left py-2 px-3">Item</th>
                                        <th className="text-right py-2 px-3">Qty</th>
                                        <th className="text-right py-2 px-3">Price</th>
                                        <th className="text-right py-2 px-3">Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(selectedOrder.items || []).map((item, idx) => (
                                        <tr key={idx} className="border-b border-slate-100 last:border-b-0">
                                            <td className="py-2 px-3 font-medium text-slate-900">{item.medicineName}</td>
                                            <td className="py-2 px-3 text-right font-mono">
                                                {item.quantity} {item.packType}
                                            </td>
                                            <td className="py-2 px-3 text-right font-mono">{formatCurrency(item.price)}</td>
                                            <td className="py-2 px-3 text-right font-mono font-semibold">
                                                {formatCurrency(item.subtotal ?? item.price * item.quantity)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {(() => {
                            const itemsSub = (selectedOrder.items || []).reduce(
                                (sum, it) => sum + Number(it.subtotal ?? Number(it.price || 0) * Number(it.quantity || 0)),
                                0
                            )
                            const delFee = Number(selectedOrder.deliveryCharge || 0)
                            const discAmt = Number(selectedOrder.discountAmount || 0)
                            const taxAmt = Math.max(
                                0,
                                Number((Number(selectedOrder.totalAmount || 0) - itemsSub - delFee + discAmt).toFixed(2))
                            )
                            return (
                                <div className="space-y-1 text-right text-xs border-t border-slate-100 pt-2">
                                    <p className="text-slate-600">
                                        Items Subtotal: <span className="font-mono">{formatCurrency(itemsSub)}</span>
                                    </p>
                                    {taxAmt > 0 && (
                                        <p className="text-slate-600">
                                            GST / Tax: <span className="font-mono">+{formatCurrency(taxAmt)}</span>
                                        </p>
                                    )}
                                    {delFee > 0 && (
                                        <p className="text-slate-600">
                                            Delivery Charge: <span className="font-mono">+{formatCurrency(delFee)}</span>
                                        </p>
                                    )}
                                    {discAmt > 0 && (
                                        <p className="text-emerald-700">
                                            Coupon Discount ({selectedOrder.couponCode || 'PROMO'}):{' '}
                                            <span className="font-mono">-{formatCurrency(discAmt)}</span>
                                        </p>
                                    )}
                                    <p className="text-sm font-bold text-slate-900 pt-1 border-t border-slate-100">
                                        Total: <span className="font-mono text-teal-700">{formatCurrency(selectedOrder.totalAmount)}</span>
                                    </p>
                                </div>
                            )
                        })()}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => handleWhatsAppCustomer(selectedOrder)}
                                className="btn-secondary py-1.5 px-3 text-xs text-emerald-700 border-emerald-200 inline-flex items-center gap-1"
                            >
                                {ActionIcons.whatsapp}
                                <span>WhatsApp</span>
                            </button>
                            {selectedOrder.saleId && (
                                <button
                                    type="button"
                                    onClick={() => handleDownloadOrderPdf(selectedOrder)}
                                    className="btn-secondary py-1.5 px-3 text-xs text-teal-700 border-teal-200 inline-flex items-center gap-1"
                                >
                                    {ActionIcons.pdf}
                                    <span>Download PDF</span>
                                </button>
                            )}
                            {selectedOrder.billNumber && (
                                <Link
                                    to={`/sales?search=${selectedOrder.billNumber}`}
                                    className="btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1"
                                >
                                    {ActionIcons.bill}
                                    <span>View Bill ({selectedOrder.billNumber})</span>
                                </Link>
                            )}
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    )
}
