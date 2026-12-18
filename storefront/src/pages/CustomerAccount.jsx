import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import StoreHeader, { MobileBottomNav } from '../components/StoreHeader'
import StoreFooter from '../components/StoreFooter'
import CartDrawer from '../components/CartDrawer'
import { TrackOrderModal, UploadRxModal, WishlistDrawer } from '../components/StoreModals'
import {
    CartIcon,
    CheckIcon,
    ClockIcon,
    CloseIcon,
    HeartIcon,
    LogOutIcon,
    MapPinIcon,
    PackageIcon,
    PlusIcon,
    ShieldIcon,
    StoreIcon,
    TruckIcon,
    UserIcon,
} from '../components/Icons'

const STATUS_BADGE = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
    packed: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
}

const ORDER_STEPS = ['pending', 'confirmed', 'packed', 'completed']

export default function CustomerAccount() {
    const navigate = useNavigate()
    const {
        isAuthenticated,
        customer,
        logout,
        updateProfile,
        cart,
        addItem,
        updateQty,
        clearCart,
        wishlist,
        toggleWishlist,
        showToast,
    } = useStoreAuth()

    const [store, setStore] = useState(null)
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [tab, setTab] = useState('orders')
    const [orderFilter, setOrderFilter] = useState('all')
    const [cartOpen, setCartOpen] = useState(false)
    const [rxOpen, setRxOpen] = useState(false)
    const [trackOpen, setTrackOpen] = useState(false)
    const [wishlistOpen, setWishlistOpen] = useState(false)
    const [actionBusyId, setActionBusyId] = useState('')
    const [cancelTargetOrder, setCancelTargetOrder] = useState(null)

    const [name, setName] = useState(customer?.name || '')
    const [email, setEmail] = useState(customer?.email || '')
    const [address, setAddress] = useState(customer?.address || '')
    const [savedAddresses, setSavedAddresses] = useState(customer?.savedAddresses || [])
    const [newAddrLabel, setNewAddrLabel] = useState('Home')
    const [newAddrText, setNewAddrText] = useState('')
    const [newAddrPin, setNewAddrPin] = useState('')
    const [saving, setSaving] = useState(false)
    const [savedMsg, setSavedMsg] = useState('')

    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/login', { replace: true })
            return
        }
        loadAccount()
    }, [isAuthenticated, navigate])

    const loadAccount = async () => {
        try {
            setLoading(true)
            const [catRes, meRes] = await Promise.all([
                storefrontAPI.getCatalog(),
                storefrontAPI.getMe(),
            ])
            setStore(catRes.data?.store || null)
            setOrders(meRes.data?.orders || [])
            if (meRes.data?.customer) {
                setName(meRes.data.customer.name || '')
                setEmail(meRes.data.customer.email || '')
                setAddress(meRes.data.customer.address || '')
                setSavedAddresses(meRes.data.customer.savedAddresses || [])
            }
        } catch (err) {
            if (err.response?.status === 401) {
                logout()
                navigate('/login', { replace: true })
            }
        } finally {
            setLoading(false)
        }
    }

    const totalSpent = useMemo(() => {
        return orders
            .filter((o) => o.status !== 'cancelled')
            .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0)
    }, [orders])

    const filteredOrders = useMemo(() => {
        if (orderFilter === 'active') {
            return orders.filter((o) => ['pending', 'confirmed', 'packed'].includes(o.status))
        }
        if (orderFilter === 'completed') {
            return orders.filter((o) => o.status === 'completed')
        }
        if (orderFilter === 'cancelled') {
            return orders.filter((o) => o.status === 'cancelled')
        }
        return orders
    }, [orders, orderFilter])

    const handleSaveProfile = async (e) => {
        e.preventDefault()
        setSavedMsg('')
        try {
            setSaving(true)
            await updateProfile({ name, email, address, savedAddresses })
            setSavedMsg('Profile & addresses updated successfully!')
        } catch {
            setSavedMsg('Could not update profile')
        } finally {
            setSaving(false)
        }
    }

    const handleAddAddress = async () => {
        if (!newAddrText.trim()) return
        const nextList = [
            ...savedAddresses,
            { label: newAddrLabel || 'Home', address: newAddrText.trim(), pincode: newAddrPin.trim() },
        ]
        setSavedAddresses(nextList)
        setNewAddrText('')
        setNewAddrPin('')
        try {
            await updateProfile({ savedAddresses: nextList })
            setSavedMsg('New delivery address saved!')
        } catch {
            // ignore
        }
    }

    const handleDeleteAddress = async (idx) => {
        const nextList = savedAddresses.filter((_, i) => i !== idx)
        setSavedAddresses(nextList)
        try {
            await updateProfile({ savedAddresses: nextList })
        } catch {
            // ignore
        }
    }

    const confirmCancelOrder = async () => {
        if (!cancelTargetOrder) return
        const orderId = cancelTargetOrder._id
        try {
            setActionBusyId(orderId)
            const { data } = await storefrontAPI.cancelOrder(orderId)
            setOrders((prev) => prev.map((o) => (o._id === orderId ? data : o)))
            showToast?.(`Order ${cancelTargetOrder.orderNumber} cancelled`)
            setCancelTargetOrder(null)
        } catch (err) {
            showToast?.(err.response?.data?.message || 'Could not cancel order')
        } finally {
            setActionBusyId('')
        }
    }

    const handleDownloadInvoice = async (order) => {
        try {
            setActionBusyId(order._id)
            const res = await storefrontAPI.downloadInvoice(order._id)
            const blob = new Blob([res.data], { type: 'application/pdf' })
            const url = window.URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = `Invoice-${order.billNumber || order.orderNumber}.pdf`
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.URL.revokeObjectURL(url)
        } catch (err) {
            showToast?.(err.response?.data?.message || 'Invoice PDF could not be downloaded')
        } finally {
            setActionBusyId('')
        }
    }

    const handleToggleRefill = async (orderId) => {
        try {
            setActionBusyId(orderId)
            const { data } = await storefrontAPI.toggleRefill(orderId)
            setOrders((prev) => prev.map((o) => (o._id === orderId ? data : o)))
            showToast?.(data.isRefillSubscribed ? '30-day refill reminder enabled' : '30-day refill reminder turned off')
        } catch (err) {
            showToast?.(err.response?.data?.message || 'Could not update refill reminder')
        } finally {
            setActionBusyId('')
        }
    }

    const handleAcceptQuote = async (orderId) => {
        try {
            setActionBusyId(orderId)
            const { data } = await storefrontAPI.acceptQuote(orderId)
            setOrders((prev) => prev.map((o) => (o._id === orderId ? data : o)))
            showToast?.('Rx Quote accepted!')
        } catch (err) {
            showToast?.(err.response?.data?.message || 'Could not accept quote')
        } finally {
            setActionBusyId('')
        }
    }

    const handleReorder = (order) => {
        const items = Array.isArray(order.items) ? order.items : []
        items.forEach((item) => {
            if (item.medicineId) {
                addItem(
                    {
                        _id: item.medicineId?._id || item.medicineId,
                        name: item.medicineName || item.name,
                        price: item.price,
                        packType: item.packType || 'Strip',
                        imageUrl: item.medicineId?.imageUrl || item.imageUrl || '',
                        quantityMax: 99,
                    },
                    item.quantity || 1
                )
            }
        })
        setCartOpen(true)
    }

    const currency = store?.currency || 'INR'

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col pb-20 sm:pb-0">
            <StoreHeader
                store={store}
                onOpenCart={() => setCartOpen(true)}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
                onOpenWishlist={() => setWishlistOpen(true)}
            />

            <main className="flex-1 w-full px-3 sm:px-6 py-3 sm:py-4 space-y-3 sm:space-y-4">
                {/* Compact Gradient Customer Header + Inline KPIs */}
                <div className="rounded-2xl bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-600 text-white px-4 py-3 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-white/20 border border-white/25 text-white flex items-center justify-center font-bold text-sm shrink-0">
                            {(customer?.name || 'C').slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-sm font-bold leading-tight truncate">{customer?.name || 'Customer'}</h1>
                            <p className="text-[11px] text-teal-50/90 font-mono truncate">
                                {customer?.phone} {customer?.email ? `• ${customer.email}` : ''}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                        <div className="rounded-lg bg-white/10 border border-white/15 px-2 sm:px-2.5 py-1.5">
                            <p className="text-[9px] uppercase tracking-wider text-teal-100">Orders</p>
                            <p className="text-[11px] sm:text-xs font-bold font-mono whitespace-nowrap">{orders.length}</p>
                        </div>
                        <div className="rounded-lg bg-white/10 border border-white/15 px-2 sm:px-2.5 py-1.5">
                            <p className="text-[9px] uppercase tracking-wider text-teal-100">Spent</p>
                            <p className="text-[11px] sm:text-xs font-bold font-mono whitespace-nowrap">{formatCurrency(totalSpent, currency)}</p>
                        </div>
                        <div className="rounded-lg bg-white/10 border border-white/15 px-2 sm:px-2.5 py-1.5">
                            <p className="text-[9px] uppercase tracking-wider text-teal-100">Saved</p>
                            <p className="text-[11px] sm:text-xs font-bold font-mono whitespace-nowrap">{wishlist.length}</p>
                        </div>
                        <div className="rounded-lg bg-white/10 border border-white/15 px-2 sm:px-2.5 py-1.5">
                            <p className="text-[9px] uppercase tracking-wider text-teal-100">Addresses</p>
                            <p className="text-[11px] sm:text-xs font-bold font-mono whitespace-nowrap">{savedAddresses.length}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <Link to="/" className="px-3 py-1.5 rounded-lg bg-white text-teal-900 text-[11px] font-bold hover:bg-teal-50 transition">
                            Browse Medicines
                        </Link>
                        <button
                            type="button"
                            onClick={() => {
                                logout()
                                navigate('/')
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 border border-white/25 text-white text-[11px] font-semibold hover:bg-rose-600/80 transition"
                        >
                            <LogOutIcon className="h-3 w-3" />
                            <span>Logout</span>
                        </button>
                    </div>
                </div>

                {/* Navigation Tabs + Order Filter */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
                        <button
                            type="button"
                            onClick={() => setTab('orders')}
                            className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                                tab === 'orders'
                                    ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300'
                            }`}
                        >
                            <PackageIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>My Orders ({orders.length})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('wishlist')}
                            className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                                tab === 'wishlist'
                                    ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300'
                            }`}
                        >
                            <HeartIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>Saved ({wishlist.length})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('profile')}
                            className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                                tab === 'profile'
                                    ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300'
                            }`}
                        >
                            <UserIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>Profile &amp; Address ({savedAddresses.length})</span>
                        </button>
                    </div>

                    {tab === 'orders' && orders.length > 0 && (
                        <div className="flex items-center gap-1.5">
                            {[
                                { id: 'all', label: 'All' },
                                { id: 'active', label: 'Active' },
                                { id: 'completed', label: 'Completed' },
                                { id: 'cancelled', label: 'Cancelled' },
                            ].map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setOrderFilter(f.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                        orderFilter === f.id
                                            ? 'bg-slate-900 text-white border-slate-900'
                                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Tab Content */}
                {tab === 'orders' && (
                    <div className="space-y-2.5">
                        {loading ? (
                            <div className="surface-card p-6 text-center text-xs text-slate-500">Loading your orders...</div>
                        ) : filteredOrders.length === 0 ? (
                            <div className="surface-card p-8 text-center space-y-2">
                                <p className="text-sm font-bold text-slate-800">
                                    {orders.length === 0 ? 'No online orders yet' : 'No orders match this filter'}
                                </p>
                                <p className="text-xs text-slate-500">Order medicines or upload a prescription to get started.</p>
                                <Link to="/" className="btn-primary inline-flex text-xs mt-1">
                                    Start Shopping
                                </Link>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                {filteredOrders.map((order) => {
                                    const stepIdx = ORDER_STEPS.indexOf(order.status)
                                    const accentBorder =
                                        order.status === 'completed'
                                            ? 'border-l-4 border-l-emerald-500'
                                            : order.status === 'cancelled'
                                              ? 'border-l-4 border-l-rose-400'
                                              : order.status === 'pending'
                                                ? 'border-l-4 border-l-amber-400'
                                                : 'border-l-4 border-l-sky-500'
                                    const payLabel =
                                        order.paymentPreference === 'upi_qr'
                                            ? 'UPI QR'
                                            : order.paymentPreference === 'upi'
                                              ? 'UPI'
                                              : order.paymentPreference === 'pay_at_store'
                                                ? 'Pay at Store'
                                                : 'COD'
                                    return (
                                        <div
                                            key={order._id}
                                            className={`surface-card p-3.5 sm:p-4 flex flex-col justify-between gap-3 hover:border-teal-300 hover:shadow-md transition ${accentBorder}`}
                                        >
                                            <div className="space-y-3">
                                            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                                                <div>
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="font-mono text-xs font-extrabold text-teal-700">
                                                            {order.orderNumber}
                                                        </span>
                                                        <span className="pill bg-slate-100 text-slate-700">
                                                            {order.fulfillmentType === 'pickup' ? (
                                                                <>
                                                                    <StoreIcon className="h-3 w-3" />
                                                                    <span>Click &amp; Collect</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <TruckIcon className="h-3 w-3" />
                                                                    <span>Home Delivery</span>
                                                                </>
                                                            )}
                                                        </span>
                                                        <span className="pill bg-teal-50 text-teal-800">
                                                            {payLabel}
                                                        </span>
                                                    </div>
                                                    <p className="text-[10.5px] text-slate-400 mt-0.5">
                                                        {new Date(order.createdAt).toLocaleString()}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                                        STATUS_BADGE[order.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                                                    }`}
                                                >
                                                    {['pending', 'confirmed', 'packed'].includes(order.status) && (
                                                        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                                                    )}
                                                    <span>{order.status}</span>
                                                </span>
                                            </div>

                                            {/* Live 4-Step Order Progress (Active Orders Only) */}
                                            {['pending', 'confirmed', 'packed'].includes(order.status) && (
                                                <div className="grid grid-cols-4 gap-1.5">
                                                    {ORDER_STEPS.map((st, idx) => (
                                                        <div key={st} className="text-center">
                                                            <div
                                                                className={`h-1.5 rounded-full mb-1 ${
                                                                    idx <= stepIdx ? 'bg-teal-600' : 'bg-slate-200'
                                                                }`}
                                                            />
                                                            <span
                                                                className={`text-[9.5px] font-semibold capitalize ${
                                                                    idx <= stepIdx ? 'text-teal-800' : 'text-slate-400'
                                                                }`}
                                                            >
                                                                {st}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            <div className="space-y-1.5 text-xs bg-slate-50/70 rounded-xl p-2.5 border border-slate-100">
                                                {order.items?.length > 0 ? (
                                                    order.items.map((it, idx) => {
                                                        const imgUrl = it.medicineId?.imageUrl || it.imageUrl
                                                        const medId = it.medicineId?._id || (typeof it.medicineId === 'string' ? it.medicineId : '')
                                                        const content = (
                                                            <>
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    {imgUrl && (
                                                                        <img
                                                                            src={resolveMediaUrl(imgUrl)}
                                                                            alt={it.medicineName || it.name}
                                                                            onError={(e) => {
                                                                                e.currentTarget.style.display = 'none'
                                                                            }}
                                                                            className="h-11 w-11 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                                                                        />
                                                                    )}
                                                                    <span className="truncate font-medium">
                                                                        {it.medicineName || it.name} × {it.quantity}
                                                                    </span>
                                                                </div>
                                                                <span className="font-mono shrink-0">
                                                                    {formatCurrency(it.subtotal ?? it.price * it.quantity, currency)}
                                                                </span>
                                                            </>
                                                        )
                                                        return medId ? (
                                                            <Link
                                                                key={idx}
                                                                to={`/product/${medId}`}
                                                                className="flex items-center justify-between gap-2 text-slate-700 hover:bg-white hover:text-teal-700 rounded-lg px-1.5 py-1 -mx-1.5 transition"
                                                            >
                                                                {content}
                                                            </Link>
                                                        ) : (
                                                            <div key={idx} className="flex items-center justify-between gap-2 text-slate-700">
                                                                {content}
                                                            </div>
                                                        )
                                                    })
                                                ) : (
                                                    <p className="text-[11px] text-slate-500 italic">
                                                        Prescription Upload Order
                                                    </p>
                                                )}
                                                {order.deliveryAddress && order.fulfillmentType === 'delivery' && (
                                                    <p className="text-[10.5px] text-slate-500 flex items-start gap-1 pt-1 border-t border-slate-200/70 mt-1">
                                                        <MapPinIcon className="h-3 w-3 text-teal-600 shrink-0 mt-0.5" />
                                                        <span className="truncate">{order.deliveryAddress}</span>
                                                    </p>
                                                )}
                                                {order.labBooking?.preferredDate && (
                                                    <p className="text-[11px] text-indigo-700 font-medium pt-1">
                                                        Lab Slot: {order.labBooking.collectionType === 'lab_visit' ? 'Lab Visit' : 'Home Collection'} • {order.labBooking.preferredDate} ({order.labBooking.timeSlot})
                                                    </p>
                                                )}
                                            </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 mt-auto">
                                                <div className="text-xs space-y-0.5">
                                                    <div>
                                                        <span className="text-slate-500">Total: </span>
                                                        <span className="font-mono font-bold text-slate-900">
                                                            {formatCurrency(order.totalAmount || 0, currency)}
                                                        </span>
                                                        {order.billNumber && (
                                                            <span className="ml-2 text-[10.5px] text-emerald-700 font-mono">
                                                                Bill: {order.billNumber}
                                                            </span>
                                                        )}
                                                        {order.quoteStatus === 'quoted' && (
                                                            <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                                                Rx Quote Ready
                                                            </span>
                                                        )}
                                                    </div>
                                                    {order.isRefillSubscribed && order.nextRefillDate && (
                                                        <p className="text-[10px] text-teal-700 font-semibold">
                                                            30-Day Refill Active • Next: {new Date(order.nextRefillDate).toLocaleDateString()}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {order.quoteStatus === 'quoted' && (
                                                        <button
                                                            type="button"
                                                            disabled={actionBusyId === order._id}
                                                            onClick={() => handleAcceptQuote(order._id)}
                                                            className="btn-primary py-1.5 px-2.5 text-[11px] bg-indigo-600 hover:bg-indigo-700"
                                                        >
                                                            <CheckIcon className="h-3 w-3" />
                                                            <span>Accept Quote</span>
                                                        </button>
                                                    )}
                                                    {order.status !== 'cancelled' && (
                                                        <button
                                                            type="button"
                                                            disabled={actionBusyId === order._id}
                                                            onClick={() => handleToggleRefill(order._id)}
                                                            className={`btn-secondary py-1.5 px-2.5 text-[11px] ${
                                                                order.isRefillSubscribed
                                                                    ? 'bg-teal-50 text-teal-800 border-teal-300'
                                                                    : 'text-slate-600'
                                                            }`}
                                                        >
                                                            <ClockIcon className="h-3 w-3" />
                                                            <span>{order.isRefillSubscribed ? 'Refill On (30d)' : 'Repeat 30d'}</span>
                                                        </button>
                                                    )}
                                                    {order.status === 'pending' && (
                                                        <button
                                                            type="button"
                                                            disabled={actionBusyId === order._id}
                                                            onClick={() => setCancelTargetOrder(order)}
                                                            className="btn-secondary py-1.5 px-2.5 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50"
                                                        >
                                                            <CloseIcon className="h-3 w-3" />
                                                            <span>Cancel</span>
                                                        </button>
                                                    )}
                                                    {order.saleId && (
                                                        <button
                                                            type="button"
                                                            disabled={actionBusyId === order._id}
                                                            onClick={() => handleDownloadInvoice(order)}
                                                            className="btn-secondary py-1.5 px-2.5 text-[11px] text-teal-800 border-teal-200 hover:bg-teal-50"
                                                        >
                                                            <ShieldIcon className="h-3 w-3" />
                                                            <span>Bill PDF</span>
                                                        </button>
                                                    )}
                                                    {order.items?.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleReorder(order)}
                                                            className="btn-primary py-1.5 px-3 text-[11px]"
                                                        >
                                                            <CartIcon className="h-3.5 w-3.5" />
                                                            <span>Reorder</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'wishlist' && (
                    <div className="space-y-2">
                        {wishlist.length === 0 ? (
                            <div className="surface-card p-8 text-center space-y-2">
                                <p className="text-sm font-bold text-slate-800">No saved medicines</p>
                                <p className="text-xs text-slate-500">Tap the heart icon on any medicine to save it here.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                                {wishlist.map((med) => (
                                    <div key={med._id} className="surface-card p-2.5 flex flex-col justify-between gap-2">
                                        <Link to={`/product/${med._id}`} className="space-y-1">
                                            <div className="h-24 rounded-lg bg-slate-50 flex items-center justify-center overflow-hidden">
                                                {med.imageUrl ? (
                                                    <img
                                                        src={resolveMediaUrl(med.imageUrl)}
                                                        alt={med.name}
                                                        className="h-full w-full object-contain p-1"
                                                    />
                                                ) : (
                                                    <span className="text-xs font-bold text-teal-600">Rx</span>
                                                )}
                                            </div>
                                            <p className="text-xs font-bold text-slate-900 line-clamp-2">{med.name}</p>
                                            <p className="font-mono text-xs font-bold text-teal-700">
                                                {formatCurrency(med.price, currency)}
                                            </p>
                                        </Link>
                                        <div className="flex gap-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    addItem(med, 1)
                                                    setCartOpen(true)
                                                }}
                                                className="btn-primary flex-1 py-1 text-[11px]"
                                            >
                                                <CartIcon className="h-3 w-3" />
                                                <span>Add</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => toggleWishlist(med)}
                                                className="btn-secondary px-2 py-1 text-rose-600"
                                                title="Remove"
                                            >
                                                <HeartIcon className="h-3 w-3" filled />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'profile' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-6 surface-card p-3.5 sm:p-5">
                            <form onSubmit={handleSaveProfile} className="space-y-3">
                                <h2 className="text-sm font-bold text-slate-900">Personal Details</h2>
                                {savedMsg && (
                                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700 font-medium">
                                        {savedMsg}
                                    </div>
                                )}
                                <div className="space-y-1">
                                    <label className="text-[11px] font-semibold text-slate-700">Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        className="input-field"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-semibold text-slate-700">Email</label>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="input-field"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-semibold text-slate-700">Primary Delivery Address</label>
                                    <textarea
                                        rows={2}
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        className="input-field"
                                    />
                                </div>
                                <button type="submit" disabled={saving} className="btn-primary py-2 px-4 text-xs">
                                    <CheckIcon className="h-3.5 w-3.5" />
                                    <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                                </button>
                            </form>
                        </div>

                        <div className="lg:col-span-6 surface-card p-3.5 sm:p-5 space-y-3">
                            <h2 className="text-sm font-bold text-slate-900">Saved Delivery Addresses</h2>
                            <div className="space-y-2">
                                {savedAddresses.length === 0 ? (
                                    <p className="text-xs text-slate-400">No saved addresses yet. Add Home, Office, or Family addresses below for 1-click checkout.</p>
                                ) : (
                                    savedAddresses.map((addr, idx) => (
                                        <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 flex items-start justify-between gap-2">
                                            <div>
                                                <span className="pill bg-teal-50 text-teal-800">{addr.label || 'Address'}</span>
                                                <p className="text-xs text-slate-700 mt-1">
                                                    {addr.address} {addr.pincode ? `- ${addr.pincode}` : ''}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteAddress(idx)}
                                                className="btn-secondary py-1 px-2 text-[10px] text-rose-600"
                                            >
                                                <CloseIcon className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="pt-2 border-t border-slate-100 space-y-2">
                                <p className="text-xs font-bold text-slate-800">Add New Address</p>
                                <div className="grid grid-cols-2 gap-2">
                                    <select
                                        value={newAddrLabel}
                                        onChange={(e) => setNewAddrLabel(e.target.value)}
                                        className="input-field text-xs"
                                    >
                                        <option value="Home">Home</option>
                                        <option value="Office">Office</option>
                                        <option value="Parents">Parents</option>
                                        <option value="Other">Other</option>
                                    </select>
                                    <input
                                        type="text"
                                        placeholder="Pincode (Optional)"
                                        value={newAddrPin}
                                        onChange={(e) => setNewAddrPin(e.target.value)}
                                        className="input-field text-xs font-mono"
                                    />
                                </div>
                                <textarea
                                    rows={2}
                                    placeholder="House/Flat No, Street, Area, Landmark"
                                    value={newAddrText}
                                    onChange={(e) => setNewAddrText(e.target.value)}
                                    className="input-field text-xs"
                                />
                                <button type="button" onClick={handleAddAddress} className="btn-secondary py-1.5 px-3 text-xs border-teal-200 text-teal-800">
                                    <PlusIcon className="h-3.5 w-3.5" />
                                    <span>Add Address</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>

            <StoreFooter store={store} onOpenRx={() => setRxOpen(true)} onOpenTrack={() => setTrackOpen(true)} />
            <MobileBottomNav
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
                onOpenCart={() => setCartOpen(true)}
            />
            <CartDrawer
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                cart={cart}
                onUpdateQty={updateQty}
                onClearCart={clearCart}
                store={store}
            />
            <WishlistDrawer
                open={wishlistOpen}
                onClose={() => setWishlistOpen(false)}
                wishlist={wishlist}
                onRemove={toggleWishlist}
                onAddToCart={(med) => {
                    addItem({ ...med, quantityMax: med.quantity }, 1)
                    setWishlistOpen(false)
                    setCartOpen(true)
                }}
                currency={currency}
            />
            <UploadRxModal open={rxOpen} onClose={() => setRxOpen(false)} store={store} />
            <TrackOrderModal open={trackOpen} onClose={() => setTrackOpen(false)} currency={currency} />

            {cancelTargetOrder && (
                <div
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
                    onClick={() => setCancelTargetOrder(null)}
                >
                    <div
                        className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                                    Cancel Order
                                </p>
                                <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                                    Cancel {cancelTargetOrder.orderNumber}?
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCancelTargetOrder(null)}
                                className="btn-secondary py-1 px-2 text-[11px]"
                            >
                                <CloseIcon className="h-3.5 w-3.5" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-600">
                            Are you sure you want to cancel this pending order of{' '}
                            <strong className="font-mono text-slate-900">
                                {formatCurrency(cancelTargetOrder.totalAmount || 0, currency)}
                            </strong>
                            ?
                        </p>
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setCancelTargetOrder(null)}
                                className="btn-secondary py-2 px-3 text-xs"
                            >
                                Keep Order
                            </button>
                            <button
                                type="button"
                                disabled={actionBusyId === cancelTargetOrder._id}
                                onClick={confirmCancelOrder}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                                <CloseIcon className="h-3.5 w-3.5" />
                                <span>{actionBusyId === cancelTargetOrder._id ? 'Cancelling...' : 'Yes, Cancel Order'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
