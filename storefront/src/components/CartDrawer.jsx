import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import { CheckIcon, CloseIcon, MinusIcon, PlusIcon, ShieldIcon, StoreIcon, TruckIcon } from './Icons'

export default function CartDrawer({
    open,
    onClose,
    cart,
    onUpdateQty,
    onClearCart,
    store,
}) {
    const { customer } = useStoreAuth()
    const [fulfillmentType, setFulfillmentType] = useState('delivery')
    const [customerName, setCustomerName] = useState('')
    const [customerPhone, setCustomerPhone] = useState('')
    const [deliveryAddress, setDeliveryAddress] = useState('')
    const [paymentPreference, setPaymentPreference] = useState('cod')
    const [upiTransactionId, setUpiTransactionId] = useState('')
    const [qrDataUrl, setQrDataUrl] = useState('')
    const [editingDelivery, setEditingDelivery] = useState(false)
    const [notes, setNotes] = useState('')
    const [isRefillSubscribed, setIsRefillSubscribed] = useState(false)
    const [rxUrl, setRxUrl] = useState('')
    const [rxUploading, setRxUploading] = useState(false)
    const [labCollectionType, setLabCollectionType] = useState('home_collection')
    const [labDate, setLabDate] = useState(() => new Date().toISOString().slice(0, 10))
    const [labSlot, setLabSlot] = useState('Morning (7 AM - 11 AM)')
    const [couponInput, setCouponInput] = useState('')
    const [appliedCoupon, setAppliedCoupon] = useState('')
    const [couponError, setCouponError] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')
    const [placedOrder, setPlacedOrder] = useState(null)

    const hasLabTests = cart.some((item) => item.itemType === 'service' || item.packType === 'Test')

    useEffect(() => {
        if (customer) {
            const nextName = customer.name || ''
            const nextPhone = customer.phone || ''
            const nextAddr = customer.address || ''
            setCustomerName((prev) => prev || nextName)
            setCustomerPhone((prev) => prev || nextPhone)
            setDeliveryAddress((prev) => prev || nextAddr)
            if (nextName && nextPhone && nextAddr) {
                setEditingDelivery(false)
            } else {
                setEditingDelivery(true)
            }
        } else {
            setEditingDelivery(true)
        }
    }, [customer, open])

    const currency = store?.currency || 'INR'
    const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0)
    const freeThreshold = Number(store?.freeDeliveryThreshold ?? 499)
    const baseDeliveryFee = Number(store?.deliveryFee ?? 30)
    const deliveryCharge = fulfillmentType === 'delivery' && subtotal > 0 && subtotal < freeThreshold ? baseDeliveryFee : 0

    const availableCoupons = Array.isArray(store?.coupons) && store.coupons.length > 0
        ? store.coupons
        : [
              { code: 'FIRST10', type: 'percent', value: 10, maxDiscount: 100, minOrder: 199 },
              { code: 'HEALTH50', type: 'flat', value: 50, maxDiscount: 50, minOrder: 399 },
          ]

    let discountAmount = 0
    if (appliedCoupon) {
        const matched = availableCoupons.find((c) => c.code === appliedCoupon)
        if (matched && subtotal >= matched.minOrder) {
            discountAmount =
                matched.type === 'percent'
                    ? Math.min(matched.maxDiscount, (subtotal * matched.value) / 100)
                    : Math.min(matched.value, subtotal)
            discountAmount = Number(discountAmount.toFixed(2))
        }
    }
    const grandTotal = Math.max(0, Number((subtotal + deliveryCharge - discountAmount).toFixed(2)))
    const freeProgress = Math.min(100, Math.round((subtotal / freeThreshold) * 100))

    useEffect(() => {
        let active = true
        if (
            open &&
            fulfillmentType === 'delivery' &&
            paymentPreference === 'upi_qr' &&
            store?.storeUpiId &&
            grandTotal > 0
        ) {
            const pa = encodeURIComponent(store.storeUpiId)
            const pn = encodeURIComponent(store.storeUpiName || store.pharmacyName || 'Pharmacy')
            const am = grandTotal.toFixed(2)
            const tn = encodeURIComponent(`Order at ${store.pharmacyName || 'Pharmacy'}`)
            const upiUri = `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=${currency}&tn=${tn}`
            QRCode.toDataURL(upiUri, { width: 180, margin: 1 })
                .then((url) => {
                    if (active) setQrDataUrl(url)
                })
                .catch(() => {
                    if (active) setQrDataUrl('')
                })
        } else {
            setQrDataUrl('')
        }
        return () => {
            active = false
        }
    }, [open, fulfillmentType, paymentPreference, store?.storeUpiId, store?.storeUpiName, store?.pharmacyName, grandTotal, currency])

    if (!open) return null

    const handleApplyCoupon = (codeOverride) => {
        setCouponError('')
        const code = String(codeOverride ?? couponInput).trim().toUpperCase()
        if (!code) {
            setAppliedCoupon('')
            return
        }
        const matched = availableCoupons.find((c) => c.code === code)
        if (!matched) {
            setCouponError('Invalid coupon code')
            return
        }
        if (subtotal < matched.minOrder) {
            setCouponError(`Minimum order ${formatCurrency(matched.minOrder, currency)} required for ${code}`)
            return
        }
        setCouponInput(code)
        setAppliedCoupon(code)
    }

    const handlePlaceOrder = async (e) => {
        e.preventDefault()
        setError('')
        if (cart.length === 0) return
        try {
            setSubmitting(true)
            const { data } = await storefrontAPI.placeOrder({
                customerName,
                customerPhone,
                fulfillmentType,
                deliveryAddress: fulfillmentType === 'delivery' ? deliveryAddress : 'Store Pickup',
                paymentPreference: fulfillmentType === 'pickup' ? 'pay_at_store' : paymentPreference,
                upiTransactionId:
                    fulfillmentType === 'delivery' && paymentPreference === 'upi_qr'
                        ? upiTransactionId
                        : '',
                notes,
                prescriptionImageUrl: rxUrl,
                couponCode: appliedCoupon,
                isRefillSubscribed,
                labBooking: hasLabTests
                    ? {
                          collectionType: labCollectionType,
                          preferredDate: labDate,
                          timeSlot: labSlot,
                      }
                    : undefined,
                items: cart.map((item) => ({
                    medicineId: item._id,
                    quantity: item.quantity,
                })),
            })
            setPlacedOrder(data)
            onClearCart()
            setUpiTransactionId('')
            setRxUrl('')
            setAppliedCoupon('')
            setCouponInput('')
            setNotes('')
            setIsRefillSubscribed(false)
        } catch (err) {
            setError(err.response?.data?.message || 'Could not place order. Please try again.')
        } finally {
            setSubmitting(false)
        }
    }

    const handleClose = () => {
        setPlacedOrder(null)
        setError('')
        onClose()
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-slate-900/50 backdrop-blur-sm"
            onClick={handleClose}
        >
            <div
                className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-none h-[88vh] sm:h-full flex flex-col shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between bg-white rounded-t-3xl sm:rounded-none sticky top-0">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">
                            {placedOrder ? 'Order Confirmed' : `Your Cart (${cart.reduce((s, i) => s + i.quantity, 0)})`}
                        </h3>
                        <p className="text-[11px] text-slate-500">{store?.pharmacyName || 'Pharmacy Store'}</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="btn-secondary py-1 px-2.5 text-[11px]"
                    >
                        <CloseIcon className="h-3.5 w-3.5" />
                        <span>Close</span>
                    </button>
                </div>

                {placedOrder ? (
                    <div className="p-5 flex-1 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xl font-bold">
                            ✓
                        </div>
                        <h4 className="text-base font-bold text-slate-900">Thank you, {placedOrder.customerName}!</h4>
                        <p className="text-xs text-slate-600 max-w-xs">
                            Your order <strong className="font-mono text-teal-700">{placedOrder.orderNumber}</strong> has been received by{' '}
                            <strong>{store?.pharmacyName}</strong>.
                        </p>
                        <div className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 text-left">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Order Mode</span>
                                <span className="font-semibold capitalize">{placedOrder.fulfillmentType === 'pickup' ? 'Click & Collect (Pickup)' : 'Home Delivery'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Estimated Total</span>
                                <span className="font-mono font-bold text-teal-700">{formatCurrency(placedOrder.totalAmount, currency)}</span>
                            </div>
                        </div>
                        <div className="w-full space-y-2">
                            <button type="button" onClick={handleClose} className="btn-primary w-full py-2.5 text-xs">
                                <CheckIcon className="h-3.5 w-3.5" />
                                <span>Continue Shopping</span>
                            </button>
                            {store?.phone && (
                                <a
                                    href={`https://wa.me/${String(store.phone).replace(/\D/g, '').length === 10 ? '91' : ''}${String(store.phone).replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${store.pharmacyName}, I placed order ${placedOrder.orderNumber}.`)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-secondary w-full py-2 text-xs text-emerald-700 border-emerald-200"
                                >
                                    <StoreIcon className="h-3.5 w-3.5" />
                                    <span>Message Store on WhatsApp</span>
                                </a>
                            )}
                        </div>
                    </div>
                ) : cart.length === 0 ? (
                    <div className="p-6 flex-1 flex flex-col items-center justify-center text-center space-y-2">
                        <p className="text-sm font-semibold text-slate-700">Your cart is empty</p>
                        <p className="text-xs text-slate-400">Add medicines from the store to place an order.</p>
                    </div>
                ) : (
                    <form onSubmit={handlePlaceOrder} className="flex-1 flex flex-col overflow-hidden">
                        <div className="flex-1 overflow-y-auto p-3 space-y-2">
                            <div className="space-y-1.5">
                                {cart.map((item) => (
                                    <div key={item._id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-1.5 bg-slate-50/50">
                                        {item.imageUrl ? (
                                            <img
                                                src={resolveMediaUrl(item.imageUrl)}
                                                alt={item.name}
                                                className="h-11 w-11 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                                            />
                                        ) : (
                                            <div className="h-11 w-11 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center text-xs font-bold shrink-0">
                                                Rx
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-semibold text-slate-900 truncate">{item.name}</p>
                                            <p className="text-[10px] text-slate-500">
                                                {formatCurrency(item.price, currency)} / {item.packType || 'Strip'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => onUpdateQty(item._id, item.quantity - 1)}
                                                className="h-6 w-6 rounded-md border border-slate-200 bg-white flex items-center justify-center text-slate-700"
                                            >
                                                <MinusIcon className="h-3 w-3" />
                                            </button>
                                            <span className="w-6 text-center text-xs font-mono font-semibold">{item.quantity}</span>
                                            <button
                                                type="button"
                                                onClick={() => onUpdateQty(item._id, item.quantity + 1)}
                                                className="h-6 w-6 rounded-md border border-slate-200 bg-white flex items-center justify-center text-slate-700"
                                            >
                                                <PlusIcon className="h-3 w-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="border-t border-slate-100 pt-3 space-y-2.5">
                                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={() => setFulfillmentType('delivery')}
                                        className={`py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 ${
                                            fulfillmentType === 'delivery'
                                                ? 'bg-white text-teal-800 shadow-sm'
                                                : 'text-slate-600'
                                        }`}
                                    >
                                        <TruckIcon className="h-3.5 w-3.5" />
                                        <span>Home Delivery</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFulfillmentType('pickup')}
                                        className={`py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 ${
                                            fulfillmentType === 'pickup'
                                                ? 'bg-white text-teal-800 shadow-sm'
                                                : 'text-slate-600'
                                        }`}
                                    >
                                        <StoreIcon className="h-3.5 w-3.5" />
                                        <span>Click &amp; Collect</span>
                                    </button>
                                </div>

                                {error && (
                                    <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-700">
                                        {error}
                                    </div>
                                )}

                                {!editingDelivery &&
                                customerName &&
                                customerPhone &&
                                (fulfillmentType === 'pickup' || deliveryAddress) ? (
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-1.5">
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
                                            <span className="font-mono text-slate-500 font-normal">
                                                • {customerPhone}
                                            </span>
                                        </p>
                                        {fulfillmentType === 'delivery' && (
                                            <p className="text-[11px] text-slate-600 line-clamp-2">
                                                {deliveryAddress}
                                            </p>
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
                                                className="input-field text-xs"
                                            />
                                            <input
                                                type="tel"
                                                required
                                                placeholder="Phone Number *"
                                                value={customerPhone}
                                                onChange={(e) => setCustomerPhone(e.target.value)}
                                                className="input-field text-xs font-mono"
                                            />
                                        </div>

                                        {fulfillmentType === 'delivery' && (
                                            <div className="space-y-1.5">
                                                {customer?.savedAddresses?.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <span className="text-[10px] font-semibold text-slate-500">Saved:</span>
                                                        {customer.savedAddresses.map((sa, idx) => (
                                                            <button
                                                                key={idx}
                                                                type="button"
                                                                onClick={() =>
                                                                    setDeliveryAddress(
                                                                        `${sa.address}${sa.pincode ? ` - ${sa.pincode}` : ''}`
                                                                    )
                                                                }
                                                                className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100"
                                                            >
                                                                {sa.label || 'Address'}
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                                <textarea
                                                    rows={2}
                                                    required
                                                    placeholder="Full Delivery Address & Landmark *"
                                                    value={deliveryAddress}
                                                    onChange={(e) => setDeliveryAddress(e.target.value)}
                                                    className="input-field text-xs"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {hasLabTests && (
                                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-2.5 space-y-2">
                                        <p className="text-[11px] font-bold text-indigo-900">
                                            Diagnostic Sample Collection Slot
                                        </p>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setLabCollectionType('home_collection')}
                                                className={`py-1 px-2 rounded-lg text-[10.5px] font-semibold border transition ${
                                                    labCollectionType === 'home_collection'
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'bg-white text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                Home Collection
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setLabCollectionType('lab_visit')}
                                                className={`py-1 px-2 rounded-lg text-[10.5px] font-semibold border transition ${
                                                    labCollectionType === 'lab_visit'
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'bg-white text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                Visit Lab / Store
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <input
                                                type="date"
                                                min={new Date().toISOString().slice(0, 10)}
                                                value={labDate}
                                                onChange={(e) => setLabDate(e.target.value)}
                                                className="input-field text-[11px] py-1"
                                            />
                                            <select
                                                value={labSlot}
                                                onChange={(e) => setLabSlot(e.target.value)}
                                                className="input-field text-[11px] py-1"
                                            >
                                                <option value="Morning (7 AM - 11 AM)">Morning (7-11 AM)</option>
                                                <option value="Afternoon (12 PM - 4 PM)">Afternoon (12-4 PM)</option>
                                                <option value="Evening (5 PM - 8 PM)">Evening (5-8 PM)</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {fulfillmentType === 'delivery' && (
                                    <div className="space-y-2">
                                        <p className="text-[11px] font-semibold text-slate-700">Payment Method</p>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setPaymentPreference('cod')}
                                                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition inline-flex items-center justify-center gap-1 ${
                                                    paymentPreference === 'cod'
                                                        ? 'bg-teal-700 text-white border-teal-700'
                                                        : 'bg-white text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                <CheckIcon className="h-3 w-3 shrink-0" />
                                                <span>Cash on Delivery</span>
                                            </button>
                                            {store?.storeUpiId && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPaymentPreference('upi_qr')}
                                                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition inline-flex items-center justify-center gap-1 ${
                                                        paymentPreference === 'upi_qr'
                                                            ? 'bg-teal-700 text-white border-teal-700'
                                                            : 'bg-white text-slate-700 border-slate-200'
                                                    }`}
                                                >
                                                    <ShieldIcon className="h-3 w-3 shrink-0" />
                                                    <span>Pay Now (UPI QR)</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => setPaymentPreference('upi')}
                                                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition inline-flex items-center justify-center gap-1 ${
                                                    paymentPreference === 'upi'
                                                        ? 'bg-teal-700 text-white border-teal-700'
                                                        : 'bg-white text-slate-700 border-slate-200'
                                                }`}
                                            >
                                                <TruckIcon className="h-3 w-3 shrink-0" />
                                                <span>UPI on Delivery</span>
                                            </button>
                                        </div>

                                        {paymentPreference === 'upi_qr' && store?.storeUpiId && (
                                            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-2.5 flex flex-col items-center text-center space-y-2">
                                                <p className="text-[11px] font-bold text-teal-900">
                                                    Scan with GPay / PhonePe / Paytm
                                                </p>
                                                {qrDataUrl && (
                                                    <img
                                                        src={qrDataUrl}
                                                        alt="UPI Payment QR"
                                                        className="h-36 w-36 rounded-lg border border-teal-200 bg-white p-1"
                                                    />
                                                )}
                                                <div className="text-[10.5px] text-slate-700">
                                                    <p className="font-mono font-semibold text-teal-800">
                                                        {store.storeUpiId}
                                                    </p>
                                                    <p>
                                                        Amount:{' '}
                                                        <strong className="font-mono">
                                                            {formatCurrency(grandTotal, currency)}
                                                        </strong>
                                                    </p>
                                                </div>
                                                <input
                                                    type="text"
                                                    placeholder="UPI Ref / UTR Number (Optional)"
                                                    value={upiTransactionId}
                                                    onChange={(e) => setUpiTransactionId(e.target.value)}
                                                    className="input-field text-xs font-mono bg-white"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                <input
                                    type="text"
                                    placeholder="Notes / Doctor Ref (Optional)"
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="input-field text-xs"
                                />

                                <label className="flex items-center gap-2 rounded-xl border border-teal-200/80 bg-teal-50/40 px-2.5 py-2 text-[11px] text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={isRefillSubscribed}
                                        onChange={(e) => setIsRefillSubscribed(e.target.checked)}
                                        className="rounded border-teal-300 text-teal-600 focus:ring-teal-500"
                                    />
                                    <span className="font-semibold text-teal-900">
                                        Repeat every 30 days (Monthly Refill Reminder)
                                    </span>
                                </label>

                                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2 space-y-1">
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-semibold text-slate-700">Prescription Photo (Optional)</span>
                                        {rxUrl && <span className="text-emerald-700 font-semibold">Attached ✓</span>}
                                    </div>
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={async (e) => {
                                            const file = e.target.files?.[0]
                                            if (!file) return
                                            try {
                                                setRxUploading(true)
                                                const { data } = await storefrontAPI.uploadRx(file)
                                                setRxUrl(data?.url || '')
                                            } catch {
                                                setError('Could not upload Rx photo')
                                            } finally {
                                                setRxUploading(false)
                                            }
                                        }}
                                        className="block w-full text-[10px] text-slate-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-teal-50 file:text-teal-700 cursor-pointer"
                                    />
                                    {rxUploading && <p className="text-[10px] text-teal-700">Uploading Rx...</p>}
                                </div>
                            </div>
                        </div>

                        <div className="p-3.5 border-t border-slate-100 bg-slate-50/80 space-y-2">
                            {/* Free Delivery Progress */}
                            {fulfillmentType === 'delivery' && (
                                <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 space-y-1">
                                    <p className="text-[10.5px] font-semibold text-slate-700">
                                        {subtotal >= freeThreshold
                                            ? '🎉 You unlocked FREE Home Delivery!'
                                            : `Add ${formatCurrency(freeThreshold - subtotal, currency)} more for FREE Delivery`}
                                    </p>
                                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                        <div
                                            className="h-full bg-emerald-500 transition-all"
                                            style={{ width: `${freeProgress}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Promo Coupon */}
                            <div className="space-y-1">
                                <div className="flex gap-1.5">
                                    <input
                                        type="text"
                                        placeholder={availableCoupons[0] ? `Coupon code (e.g. ${availableCoupons[0].code})` : 'Enter coupon code'}
                                        value={couponInput}
                                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                        className="input-field py-1 text-[11px] font-mono flex-1"
                                    />
                                    {appliedCoupon ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAppliedCoupon('')
                                                setCouponInput('')
                                            }}
                                            className="btn-secondary py-1 px-2.5 text-[11px] text-rose-600 inline-flex items-center gap-1"
                                        >
                                            <CloseIcon className="h-3 w-3" />
                                            <span>Remove</span>
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => handleApplyCoupon()}
                                            className="btn-secondary py-1 px-2.5 text-[11px] text-teal-800 border-teal-200 inline-flex items-center gap-1"
                                        >
                                            <CheckIcon className="h-3 w-3" />
                                            <span>Apply</span>
                                        </button>
                                    )}
                                </div>
                                {!appliedCoupon && (
                                    <div className="flex flex-wrap items-center gap-1">
                                        {availableCoupons.map((c) => (
                                            <button
                                                key={c.code}
                                                type="button"
                                                onClick={() => handleApplyCoupon(c.code)}
                                                className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-[9.5px] font-mono font-bold hover:bg-teal-100"
                                            >
                                                {c.code}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {couponError && <p className="text-[10px] text-rose-600 font-medium">{couponError}</p>}
                            </div>

                            <div className="space-y-0.5 text-[11px] pt-1 border-t border-slate-200/70">
                                <div className="flex justify-between text-slate-600">
                                    <span>Item Subtotal</span>
                                    <span className="font-mono">{formatCurrency(subtotal, currency)}</span>
                                </div>
                                {fulfillmentType === 'delivery' && (
                                    <div className="flex justify-between text-slate-600">
                                        <span>Delivery Fee</span>
                                        <span className="font-mono">
                                            {deliveryCharge === 0 ? 'FREE' : formatCurrency(deliveryCharge, currency)}
                                        </span>
                                    </div>
                                )}
                                {discountAmount > 0 && (
                                    <div className="flex justify-between text-emerald-700 font-semibold">
                                        <span>Coupon ({appliedCoupon})</span>
                                        <span className="font-mono">-{formatCurrency(discountAmount, currency)}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between text-xs pt-1">
                                    <span className="font-bold text-slate-800">Estimated Total</span>
                                    <span className="font-mono font-bold text-slate-900 text-sm">
                                        {formatCurrency(grandTotal, currency)}
                                    </span>
                                </div>
                            </div>
                            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 text-xs">
                                <CheckIcon className="h-3.5 w-3.5" />
                                <span>{submitting ? 'Placing Order...' : 'Place Order'}</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    )
}
