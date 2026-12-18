import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import { CartIcon, CheckIcon, CloseIcon, SearchIcon, StoreIcon, TruckIcon, UploadIcon } from './Icons'

export function UploadRxModal({ open, onClose, store }) {
    const { customer } = useStoreAuth()
    const [customerName, setCustomerName] = useState('')
    const [customerPhone, setCustomerPhone] = useState('')
    const [fulfillmentType, setFulfillmentType] = useState('delivery')
    const [deliveryAddress, setDeliveryAddress] = useState('')
    const [notes, setNotes] = useState('')
    const [rxUrl, setRxUrl] = useState('')
    const [uploading, setUploading] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')
    const [createdOrder, setCreatedOrder] = useState(null)
    const [editingDelivery, setEditingDelivery] = useState(false)

    useEffect(() => {
        if (customer) {
            const nextName = customer.name || ''
            const nextPhone = customer.phone || ''
            const nextAddr = customer.address || ''
            setCustomerName((prev) => prev || nextName)
            setCustomerPhone((prev) => prev || nextPhone)
            setDeliveryAddress((prev) => prev || nextAddr)
            setEditingDelivery(!(nextName && nextPhone && nextAddr))
        } else {
            setEditingDelivery(true)
        }
    }, [customer, open])

    if (!open) return null

    const handleFile = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        setError('')
        try {
            setUploading(true)
            const { data } = await storefrontAPI.uploadRx(file)
            setRxUrl(data?.url || '')
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to upload prescription')
        } finally {
            setUploading(false)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!rxUrl) {
            setError('Please upload your doctor prescription photo first')
            return
        }
        try {
            setSubmitting(true)
            const { data } = await storefrontAPI.placeOrder({
                customerName,
                customerPhone,
                fulfillmentType,
                deliveryAddress: fulfillmentType === 'delivery' ? deliveryAddress : 'Store Pickup',
                paymentPreference: fulfillmentType === 'pickup' ? 'pay_at_store' : 'cod',
                notes: notes || 'Order via Prescription Upload',
                prescriptionImageUrl: rxUrl,
                items: [],
            })
            setCreatedOrder(data)
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to submit prescription order')
        } finally {
            setSubmitting(false)
        }
    }

    const resetAndClose = () => {
        setCreatedOrder(null)
        setError('')
        setRxUrl('')
        onClose()
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
            onClick={resetAndClose}
        >
            <div
                className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-3.5 sm:p-4 space-y-2.5 shadow-2xl max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Quick Order</p>
                        <h3 className="text-sm font-bold text-slate-900">Order with Prescription (Rx)</h3>
                    </div>
                    <button type="button" onClick={resetAndClose} className="btn-secondary py-1 px-2.5 text-[11px]">
                        <CloseIcon className="h-3.5 w-3.5" />
                        <span>Close</span>
                    </button>
                </div>

                {createdOrder ? (
                    <div className="py-4 text-center space-y-3">
                        <div className="h-11 w-11 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-lg">
                            ✓
                        </div>
                        <h4 className="text-sm font-bold text-slate-900">Prescription Received!</h4>
                        <p className="text-xs text-slate-600">
                            Order <strong className="font-mono text-teal-700">{createdOrder.orderNumber}</strong> is submitted. Our pharmacist will review and confirm shortly.
                        </p>
                        <button type="button" onClick={resetAndClose} className="btn-primary w-full py-2 text-xs">
                            Done
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-2.5">
                        {error && (
                            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-700">
                                {error}
                            </div>
                        )}

                        <div className="rounded-xl border border-dashed border-teal-300 bg-teal-50/40 p-3 text-center space-y-1.5">
                            {rxUrl ? (
                                <img
                                    src={resolveMediaUrl(rxUrl)}
                                    alt="Uploaded Rx"
                                    className="h-28 mx-auto rounded-lg object-contain border border-slate-200 bg-white"
                                />
                            ) : (
                                <p className="text-xs font-semibold text-teal-800">Upload Doctor Prescription Photo</p>
                            )}
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleFile}
                                className="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-teal-600 file:text-white cursor-pointer"
                            />
                            {uploading && <p className="text-[11px] text-teal-700 font-medium">Uploading...</p>}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => setFulfillmentType('delivery')}
                                className={`py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 ${
                                    fulfillmentType === 'delivery' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                                }`}
                            >
                                <TruckIcon className="h-3.5 w-3.5" />
                                <span>Home Delivery</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setFulfillmentType('pickup')}
                                className={`py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 ${
                                    fulfillmentType === 'pickup' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                                }`}
                            >
                                <StoreIcon className="h-3.5 w-3.5" />
                                <span>Click &amp; Collect</span>
                            </button>
                        </div>

                        {!editingDelivery &&
                        customerName &&
                        customerPhone &&
                        (fulfillmentType === 'pickup' || deliveryAddress) ? (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-1">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10.5px] font-bold uppercase tracking-wide text-teal-800">
                                        {fulfillmentType === 'pickup' ? 'Pickup Contact' : 'Delivering To'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setEditingDelivery(true)}
                                        className="text-[10.5px] font-semibold text-teal-700 hover:underline"
                                    >
                                        Change
                                    </button>
                                </div>
                                <p className="text-xs font-semibold text-slate-900">
                                    {customerName}{' '}
                                    <span className="font-mono text-slate-500 font-normal">• {customerPhone}</span>
                                </p>
                                {fulfillmentType === 'delivery' && (
                                    <p className="text-[11px] text-slate-600 line-clamp-2">{deliveryAddress}</p>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-600">
                                        {fulfillmentType === 'pickup' ? 'Pickup Details' : 'Delivery Details'}
                                    </span>
                                    {customerName &&
                                        customerPhone &&
                                        (fulfillmentType === 'pickup' || deliveryAddress) && (
                                            <button
                                                type="button"
                                                onClick={() => setEditingDelivery(false)}
                                                className="text-[10.5px] font-semibold text-teal-700 hover:underline"
                                            >
                                                Done
                                            </button>
                                        )}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        required
                                        placeholder="Your Name *"
                                        value={customerName}
                                        onChange={(e) => setCustomerName(e.target.value)}
                                        className="input-field"
                                    />
                                    <input
                                        type="tel"
                                        required
                                        placeholder="Phone Number *"
                                        value={customerPhone}
                                        onChange={(e) => setCustomerPhone(e.target.value)}
                                        className="input-field font-mono"
                                    />
                                </div>

                                {fulfillmentType === 'delivery' && (
                                    <textarea
                                        rows={2}
                                        required
                                        placeholder="Delivery Address *"
                                        value={deliveryAddress}
                                        onChange={(e) => setDeliveryAddress(e.target.value)}
                                        className="input-field"
                                    />
                                )}
                            </div>
                        )}

                        <input
                            type="text"
                            placeholder="Instructions (e.g. Need 15 days stock)"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="input-field"
                        />

                        <button type="submit" disabled={submitting || uploading} className="btn-primary w-full py-2.5 text-xs">
                            <UploadIcon className="h-3.5 w-3.5" />
                            <span>{submitting ? 'Submitting...' : 'Submit Prescription Order'}</span>
                        </button>
                    </form>
                )}
            </div>
        </div>
    )
}

export function TrackOrderModal({ open, onClose, currency = 'INR' }) {
    const { customer } = useStoreAuth()
    const [query, setQuery] = useState('')
    const [loading, setLoading] = useState(false)
    const [results, setResults] = useState(null)

    useEffect(() => {
        if (open && customer?.phone && !query) {
            setQuery(customer.phone)
            setLoading(true)
            storefrontAPI
                .trackOrders(customer.phone)
                .then(({ data }) => setResults(Array.isArray(data) ? data : []))
                .catch(() => setResults([]))
                .finally(() => setLoading(false))
        }
    }, [open, customer?.phone])

    if (!open) return null

    const handleSearch = async (e) => {
        e.preventDefault()
        if (!query.trim()) return
        try {
            setLoading(true)
            const { data } = await storefrontAPI.trackOrders(query.trim())
            setResults(Array.isArray(data) ? data : [])
        } catch {
            setResults([])
        } finally {
            setLoading(false)
        }
    }

    const steps = ['pending', 'confirmed', 'packed', 'completed']

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
            onClick={onClose}
        >
            <div
                className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl p-3.5 sm:p-4 space-y-2.5 shadow-2xl max-h-[88vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Order Status</p>
                        <h3 className="text-sm font-bold text-slate-900">Track Your Order</h3>
                    </div>
                    <button type="button" onClick={onClose} className="btn-secondary py-1 px-2.5 text-[11px]">
                        <CloseIcon className="h-3.5 w-3.5" />
                        <span>Close</span>
                    </button>
                </div>

                <form onSubmit={handleSearch} className="flex gap-2">
                    <input
                        type="text"
                        placeholder="Enter Order # (ORD000001) or Phone..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="input-field flex-1"
                    />
                    <button type="submit" disabled={loading} className="btn-primary px-4">
                        <SearchIcon className="h-3.5 w-3.5" />
                        <span>{loading ? '...' : 'Track'}</span>
                    </button>
                </form>

                {results !== null && (
                    <div className="space-y-2.5 pt-1">
                        {results.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-4">No orders found matching "{query}".</p>
                        ) : (
                            results.map((ord) => {
                                const stepIdx = steps.indexOf(ord.status)
                                return (
                                    <div key={ord._id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <span className="font-mono text-xs font-bold text-slate-900">{ord.orderNumber}</span>
                                                <span className="text-[11px] text-slate-500 ml-2">
                                                    {new Date(ord.createdAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <span className="font-mono text-xs font-bold text-teal-700">
                                                {formatCurrency(ord.totalAmount, currency)}
                                            </span>
                                        </div>
                                        {ord.status === 'cancelled' ? (
                                            <span className="inline-block rounded-md bg-rose-50 text-rose-700 px-2 py-0.5 text-[10px] font-semibold">
                                                Order Cancelled
                                            </span>
                                        ) : (
                                            <div className="grid grid-cols-4 gap-1 pt-1">
                                                {steps.map((st, idx) => (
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
                                    </div>
                                )
                            })
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

export function WishlistDrawer({ open, onClose, wishlist = [], onRemove, onAddToCart, currency = 'INR' }) {
    if (!open) return null

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-slate-900/50 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-none max-h-[82vh] sm:max-h-full sm:h-full flex flex-col shadow-2xl pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">Saved Medicines ({wishlist.length})</h3>
                        <p className="text-[11px] text-slate-500">Quick-add your saved items to cart</p>
                    </div>
                    <button type="button" onClick={onClose} className="btn-secondary py-1 px-2.5 text-[11px]">
                        <CloseIcon className="h-3.5 w-3.5" />
                        <span>Close</span>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
                    {wishlist.length === 0 ? (
                        <div className="py-16 text-center space-y-1.5">
                            <p className="text-sm font-semibold text-slate-700">No saved medicines yet</p>
                            <p className="text-xs text-slate-400">Tap the heart icon on any medicine card to save it here.</p>
                        </div>
                    ) : (
                        wishlist.map((med) => (
                            <div key={med._id} className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2 bg-slate-50/50">
                                <Link
                                    to={`/product/${med._id}`}
                                    onClick={onClose}
                                    className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90"
                                >
                                    {med.imageUrl ? (
                                        <img
                                            src={resolveMediaUrl(med.imageUrl)}
                                            alt={med.name}
                                            className="h-11 w-11 rounded-lg object-contain border border-slate-200 bg-white shrink-0"
                                        />
                                    ) : (
                                        <div className="h-11 w-11 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center text-xs font-bold shrink-0">
                                            Rx
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold text-slate-900 truncate">{med.name}</p>
                                        <p className="font-mono text-xs font-semibold text-teal-700">
                                            {formatCurrency(med.price, currency)}
                                        </p>
                                    </div>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => onAddToCart(med)}
                                    className="btn-primary py-1.5 px-2.5 text-[11px] shrink-0"
                                >
                                    <CartIcon className="h-3 w-3" />
                                    <span>Add</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onRemove(med)}
                                    className="btn-secondary py-1.5 px-2 text-[11px] text-rose-600 shrink-0"
                                >
                                    <CloseIcon className="h-3 w-3" />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
