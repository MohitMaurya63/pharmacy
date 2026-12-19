import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { resolveMediaUrl, storefrontAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useStoreAuth } from '../context/StoreAuthContext'
import CartDrawer from '../components/CartDrawer'
import { UploadRxModal, TrackOrderModal, WishlistDrawer } from '../components/StoreModals'
import StoreHeader from '../components/StoreHeader'
import StoreFooter from '../components/StoreFooter'
import {
    ArrowLeftIcon,
    CartIcon,
    CheckIcon,
    ClockIcon,
    CloseIcon,
    HeartIcon,
    MapPinIcon,
    MedicineTypeIcon,
    MinusIcon,
    PlusIcon,
    ShareIcon,
    ShieldIcon,
    StoreIcon,
    TruckIcon,
} from '../components/Icons'

export default function ProductDetail() {
    const { id } = useParams()
    const location = useLocation()
    const navigate = useNavigate()
    const {
        cart,
        addItem,
        updateQty,
        clearCart,
        wishlist,
        toggleWishlist,
        isWishlisted,
        pincode,
        setPincode,
        showToast,
    } = useStoreAuth()

    const preloadedProduct = location.state?.product?._id === id ? location.state.product : null
    const [store, setStore] = useState(null)
    const [product, setProduct] = useState(preloadedProduct)
    const [alternatives, setAlternatives] = useState([])
    const [relatedProducts, setRelatedProducts] = useState([])
    const [qty, setQty] = useState(1)
    const [imgFailed, setImgFailed] = useState(false)
    const [zoomOpen, setZoomOpen] = useState(false)
    const [infoTab, setInfoTab] = useState('usage')
    const [pinInput, setPinInput] = useState(pincode || '')
    const [pinResult, setPinResult] = useState(null)
    const [pinChecking, setPinChecking] = useState(false)
    const [loading, setLoading] = useState(!preloadedProduct)
    const [cartOpen, setCartOpen] = useState(false)
    const [rxOpen, setRxOpen] = useState(false)
    const [trackOpen, setTrackOpen] = useState(false)
    const [wishlistOpen, setWishlistOpen] = useState(false)

    useEffect(() => {
        setImgFailed(false)
        const nextPreloaded = location.state?.product?._id === id ? location.state.product : null
        if (nextPreloaded) {
            setProduct(nextPreloaded)
            setLoading(false)
        } else {
            setLoading(true)
        }
        const load = async () => {
            try {
                const { data } = await storefrontAPI.getProduct(id)
                setStore(data?.store || null)
                setProduct(data?.product || null)
                if (data?.product?.name) {
                    document.title = `${data.product.name} — ${data.store?.pharmacyName || 'Online Pharmacy'}`
                }
                setAlternatives(data?.alternatives || [])
                setRelatedProducts(data?.relatedProducts || [])
                setQty(1)
            } catch {
                if (!nextPreloaded) setProduct(null)
            } finally {
                setLoading(false)
            }
        }
        load()
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }, [id])

    const currency = store?.currency || 'INR'

    if (loading && !product) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col">
                <StoreHeader
                    store={store}
                    onOpenCart={() => setCartOpen(true)}
                    onOpenRx={() => setRxOpen(true)}
                    onOpenTrack={() => setTrackOpen(true)}
                    onOpenWishlist={() => setWishlistOpen(true)}
                />
                <div className="flex-1 w-full px-3 sm:px-6 pt-3">
                    <div className="surface-card p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 animate-pulse">
                        <div className="lg:col-span-4 h-72 rounded-xl bg-slate-200/70" />
                        <div className="lg:col-span-5 space-y-3 py-2">
                            <div className="h-3 w-28 rounded bg-slate-200" />
                            <div className="h-6 w-2/3 rounded bg-slate-200" />
                            <div className="h-14 w-full rounded-xl bg-slate-100" />
                            <div className="h-24 w-full rounded-xl bg-teal-50/60" />
                        </div>
                        <div className="lg:col-span-3 h-72 rounded-xl bg-slate-100" />
                    </div>
                </div>
                <StoreFooter store={store} />
            </div>
        )
    }

    if (!product) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col">
                <StoreHeader
                    store={store}
                    onOpenCart={() => setCartOpen(true)}
                    onOpenRx={() => setRxOpen(true)}
                    onOpenTrack={() => setTrackOpen(true)}
                    onOpenWishlist={() => setWishlistOpen(true)}
                />
                <div className="flex-1 flex items-center justify-center p-6">
                    <div className="surface-card p-6 text-center space-y-3 max-w-sm w-full">
                        <p className="text-sm font-bold text-slate-900">Product not found</p>
                        <Link to="/" className="btn-primary inline-flex text-xs">
                            <ArrowLeftIcon className="h-3.5 w-3.5" />
                            <span>Back to Store</span>
                        </Link>
                    </div>
                </div>
                <StoreFooter store={store} />
            </div>
        )
    }

    const mrp = Number(product.mrp || 0)
    const price = Number(product.price || 0)
    const outOfStock = Number(product.quantity || 0) <= 0
    const savings = mrp > price ? mrp - price : 0
    const offPct = mrp > price && mrp > 0 ? Math.round((savings / mrp) * 100) : 0
    const rawWa = String(store?.phone || '').replace(/\D/g, '')
    const waNumber = rawWa.length === 10 ? `91${rawWa}` : rawWa
    const waRequestHref = waNumber
        ? `https://wa.me/${waNumber}?text=${encodeURIComponent(
              `Hi ${store?.pharmacyName || 'Pharmacy'}, please notify me when "${product.name}" is back in stock.`
          )}`
        : ''
    const saved = isWishlisted(product._id)
    const recommendations = alternatives.length > 0 ? alternatives : relatedProducts
    const recTitle = alternatives.length > 0 ? 'Same-Salt Alternatives' : `Similar in ${product.category}`
    const expiryLabel = product.expiryDate
        ? new Date(product.expiryDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
        : ''

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col pb-16 sm:pb-0">
            <StoreHeader
                store={store}
                onOpenCart={() => setCartOpen(true)}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
                onOpenWishlist={() => setWishlistOpen(true)}
            />

            <main className="flex-1 w-full px-3 sm:px-6 pt-2.5 sm:pt-3 space-y-3 sm:space-y-5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1 flex-wrap">
                        <Link to="/" className="hover:text-teal-700">Home</Link>
                        <span>/</span>
                        <Link to={`/?category=${encodeURIComponent(product.category || '')}`} className="hover:text-teal-700">
                            {product.category}
                        </Link>
                        <span>/</span>
                        <span className="text-slate-700 font-medium">{product.name}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="btn-secondary py-1 px-2.5 text-[11px]"
                    >
                        <ArrowLeftIcon className="h-3 w-3" />
                        <span>All Medicines</span>
                    </button>
                </div>

                {/* 3-Column Pro Product Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Left: Image + Trust Pills */}
                    <div className="lg:col-span-4 space-y-2.5">
                        <div className="surface-card p-3">
                            <div
                                onClick={() => product.imageUrl && !imgFailed && setZoomOpen(true)}
                                className={`relative h-48 sm:h-72 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-center overflow-hidden ${
                                    product.imageUrl && !imgFailed ? 'cursor-zoom-in' : ''
                                }`}
                            >
                                {product.imageUrl && !imgFailed ? (
                                    <img
                                        src={resolveMediaUrl(product.imageUrl)}
                                        alt={product.name}
                                        onError={() => setImgFailed(true)}
                                        className="h-full w-full object-contain p-4"
                                    />
                                ) : (
                                    <div className="flex flex-col items-center gap-2 text-teal-600/45">
                                        <MedicineTypeIcon
                                            name={product.name}
                                            category={product.category}
                                            packType={product.packType}
                                            className="h-16 w-16"
                                        />
                                        <span className="text-xs font-semibold uppercase tracking-wider">{product.category}</span>
                                    </div>
                                )}
                                {product.imageUrl && !imgFailed && (
                                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/70 text-white px-2 py-0.5 text-[9.5px] font-medium pointer-events-none">
                                        Tap to zoom
                                    </span>
                                )}
                                {offPct > 0 && (
                                    <span className="absolute top-3 left-3 rounded-lg bg-rose-600 text-white px-2 py-0.5 text-[11px] font-bold shadow-xs">
                                        {offPct}% OFF
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => toggleWishlist(product)}
                                    className={`absolute top-3 right-3 h-8 w-8 rounded-full border flex items-center justify-center transition ${
                                        saved
                                            ? 'bg-rose-50 border-rose-200 text-rose-600'
                                            : 'bg-white border-slate-200 text-slate-400 hover:text-rose-500'
                                    }`}
                                    title={saved ? 'Saved' : 'Save Medicine'}
                                >
                                    <HeartIcon className="h-4 w-4" filled={saved} />
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <div className="surface-card p-2 text-center space-y-0.5">
                                <ShieldIcon className="h-4 w-4 text-teal-700 mx-auto" />
                                <p className="text-[10px] font-bold text-slate-800">100% Genuine</p>
                            </div>
                            <div className="surface-card p-2 text-center space-y-0.5">
                                <CheckIcon className="h-4 w-4 text-emerald-700 mx-auto" />
                                <p className="text-[10px] font-bold text-slate-800">Rx Verified</p>
                            </div>
                            <div className="surface-card p-2 text-center space-y-0.5">
                                <ClockIcon className="h-4 w-4 text-sky-700 mx-auto" />
                                <p className="text-[10px] font-bold text-slate-800">
                                    {expiryLabel ? `Exp ${expiryLabel}` : 'Fresh Batch'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Center: Product Details, Salt, Pricing, Offers, Tabs */}
                    <div className="lg:col-span-5 surface-card p-4 space-y-3">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                                {product.manufacturer || product.category}
                            </p>
                            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 mt-0.5 leading-snug">
                                {product.name}
                            </h1>
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                <span className="pill">{product.category}</span>
                                {outOfStock ? (
                                    <span className="pill bg-rose-100 text-rose-800">Out of Stock</span>
                                ) : (
                                    <span className="pill bg-emerald-50 text-emerald-700">
                                        In Stock ({product.quantity} {product.packType || 'Strip'})
                                    </span>
                                )}
                                {Number(product.quantity || 0) > 0 && Number(product.quantity || 0) <= 10 && (
                                    <span className="pill bg-rose-50 text-rose-700">
                                        Only {product.quantity} left!
                                    </span>
                                )}
                                {product.scheduleType && product.scheduleType !== 'OTC' && (
                                    <span className="pill bg-amber-50 text-amber-800">
                                        Rx Required (Sch {product.scheduleType})
                                    </span>
                                )}
                            </div>
                        </div>

                        {product.genericSalt && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                                <p className="text-[10px] font-semibold uppercase text-slate-400">Composition / Salt</p>
                                <p className="text-xs font-semibold text-slate-800 mt-0.5">{product.genericSalt}</p>
                            </div>
                        )}

                        <div className="rounded-xl bg-teal-50/50 border border-teal-100 px-3.5 py-2.5 space-y-0.5">
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                                <span className="font-mono text-lg sm:text-2xl font-extrabold text-slate-900">
                                    {formatCurrency(price, currency)}
                                </span>
                                {mrp > price && (
                                    <span className="font-mono text-sm text-slate-400 line-through">
                                        {formatCurrency(mrp, currency)}
                                    </span>
                                )}
                                {savings > 0 && (
                                    <span className="text-xs font-bold text-emerald-700">
                                        Save {formatCurrency(savings, currency)} ({offPct}%)
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Pack Size: <strong>1 {product.packType || 'Strip'}</strong>
                                {Number(product.unitsPerPack || 1) > 1 ? ` (${product.unitsPerPack} units)` : ''} • Inclusive of all taxes
                            </p>
                        </div>

                        {/* Dynamic Tap-to-Copy Coupon Offer Box */}
                        <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 px-3 py-2 text-[11px] text-emerald-900 space-y-1.5">
                            <p className="font-bold">Extra Savings (Tap code to copy):</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {(store?.coupons?.length
                                    ? store.coupons
                                    : [
                                          { code: 'FIRST10', type: 'percent', value: 10 },
                                          { code: 'HEALTH50', type: 'flat', value: 50 },
                                      ]
                                ).map((c) => (
                                    <button
                                        key={c.code}
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard?.writeText(c.code)
                                            showToast(`Coupon ${c.code} copied!`)
                                        }}
                                        className="inline-flex items-center gap-1 font-mono font-bold bg-white hover:bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-emerald-800 transition active:scale-95"
                                        title="Tap to copy coupon"
                                    >
                                        <span>{c.code}</span>
                                        <span className="font-sans font-semibold text-[10px] text-emerald-600">
                                            ({c.type === 'percent' ? `${c.value}% OFF` : `${formatCurrency(c.value, currency)} OFF`})
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Product Usage, Composition & Safety Tabs */}
                        <div className="pt-1 space-y-2">
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                                {[
                                    { id: 'usage', label: 'Usage & Highlights' },
                                    { id: 'composition', label: 'Composition & Pack' },
                                    { id: 'safety', label: 'Storage & Safety' },
                                ].map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setInfoTab(t.id)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap shrink-0 ${
                                            infoTab === t.id
                                                ? 'bg-teal-600 text-white border-teal-600'
                                                : 'bg-slate-50 text-slate-600 border-slate-200'
                                        }`}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600 leading-relaxed">
                                {infoTab === 'usage' && (
                                    <p>
                                        {product.description ||
                                            `${product.name} is a ${product.category} product manufactured by ${product.manufacturer || 'a licensed pharmaceutical brand'}. Follow your doctor's prescribed dosage.`}
                                    </p>
                                )}
                                {infoTab === 'composition' && (
                                    <ul className="space-y-1">
                                        <li><strong>Active Salt:</strong> {product.genericSalt || 'Standard Formulation'}</li>
                                        <li><strong>Pack Type:</strong> {product.packType || 'Strip'} ({product.unitsPerPack || 1} units/pack)</li>
                                        <li><strong>Manufacturer:</strong> {product.manufacturer || 'Verified Brand'}</li>
                                        {expiryLabel && <li><strong>Batch Expiry:</strong> {expiryLabel}</li>}
                                    </ul>
                                )}
                                {infoTab === 'safety' && (
                                    <ul className="space-y-1">
                                        <li>• Store in a cool, dry place away from direct sunlight.</li>
                                        <li>• Keep out of reach of children. Check expiry date before use.</li>
                                        <li>• {product.scheduleType && product.scheduleType !== 'OTC' ? 'Schedule drug: Dispensed against valid doctor prescription.' : 'Safe OTC product when used as directed.'}</li>
                                    </ul>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right: Sticky Buy Box Card */}
                    <div className="lg:col-span-3 surface-card p-4 space-y-3 lg:sticky lg:top-20">
                        <div className="hidden sm:flex items-baseline justify-between border-b border-slate-100 pb-2">
                            <span className="text-xs font-semibold text-slate-500">Total Price</span>
                            <span className="font-mono text-lg font-extrabold text-teal-800">
                                {formatCurrency(price * qty, currency)}
                            </span>
                        </div>

                        <div className="hidden sm:flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700">Quantity</span>
                            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                                <button
                                    type="button"
                                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                                    className="px-3 py-1.5 text-slate-700 flex items-center justify-center"
                                >
                                    <MinusIcon className="h-3.5 w-3.5" />
                                </button>
                                <span className="px-3 text-xs font-mono font-bold">{qty}</span>
                                <button
                                    type="button"
                                    onClick={() => setQty((q) => Math.min(Number(product.quantity || 1), q + 1))}
                                    className="px-3 py-1.5 text-slate-700 flex items-center justify-center"
                                >
                                    <PlusIcon className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>

                        {(() => {
                            const cheaperAlt = (alternatives || [])
                                .filter((a) => Number(a.price || 0) < price && Number(a.quantity || 0) > 0)
                                .sort((a, b) => Number(a.price || 0) - Number(b.price || 0))[0]
                            if (!cheaperAlt) return null
                            const saveAmt = price - Number(cheaperAlt.price || 0)
                            const savePct = price > 0 ? Math.round((saveAmt / price) * 100) : 0
                            return (
                                <Link
                                    to={`/product/${cheaperAlt._id}`}
                                    state={{ product: cheaperAlt }}
                                    className="block rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 hover:bg-emerald-50 transition"
                                >
                                    <p className="text-[10.5px] font-bold text-emerald-800">
                                        Save {formatCurrency(saveAmt, currency)} ({savePct}% OFF) with Same Salt
                                    </p>
                                    <p className="text-[11px] font-semibold text-slate-800 truncate mt-0.5">
                                        {cheaperAlt.name} •{' '}
                                        <span className="font-mono text-emerald-700">
                                            {formatCurrency(cheaperAlt.price, currency)}
                                        </span>
                                    </p>
                                </Link>
                            )
                        })()}

                        <div className="!mt-0 sm:!mt-3 space-y-2">
                            {outOfStock ? (
                                waRequestHref ? (
                                    <a
                                        href={waRequestHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="hidden sm:inline-flex w-full py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold items-center justify-center gap-1.5 transition"
                                    >
                                        <span>Request on WhatsApp</span>
                                    </a>
                                ) : (
                                    <div className="hidden sm:block rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-center text-xs font-semibold text-rose-700">
                                        Currently Out of Stock
                                    </div>
                                )
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        addItem({ ...product, quantityMax: product.quantity }, qty)
                                        setCartOpen(true)
                                    }}
                                    className="hidden sm:inline-flex btn-primary w-full py-2.5 text-xs"
                                >
                                    <CartIcon className="h-4 w-4" />
                                    <span>Add to Cart</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => toggleWishlist(product)}
                                className="btn-secondary w-full py-2 text-xs"
                            >
                                <HeartIcon className="h-3.5 w-3.5 text-rose-500" filled={saved} />
                                <span>{saved ? 'Saved in Wishlist' : 'Save for Later'}</span>
                            </button>
                        </div>

                        {/* Inline Pincode Check */}
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault()
                                if (pinInput.length !== 6) return
                                try {
                                    setPinChecking(true)
                                    setPincode(pinInput)
                                    const { data } = await storefrontAPI.checkPincode(pinInput)
                                    setPinResult(data)
                                } catch {
                                    setPinResult(null)
                                } finally {
                                    setPinChecking(false)
                                }
                            }}
                            className="pt-2 border-t border-slate-100 space-y-1.5"
                        >
                            <label className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                                <MapPinIcon className="h-3.5 w-3.5 text-teal-700" />
                                <span>Check Delivery Pincode</span>
                            </label>
                            <div className="flex gap-1.5">
                                <input
                                    type="text"
                                    maxLength={6}
                                    placeholder="Enter 6-digit PIN"
                                    value={pinInput}
                                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    className="input-field py-1.5 text-xs font-mono flex-1"
                                />
                                <button type="submit" disabled={pinChecking || pinInput.length !== 6} className="btn-secondary py-1.5 px-3 text-[11px] text-teal-800">
                                    {pinChecking ? '...' : 'Check'}
                                </button>
                            </div>
                            {pinResult && (
                                <p className={`text-[10.5px] font-semibold ${pinResult.serviceable ? 'text-emerald-700' : 'text-amber-700'}`}>
                                    {pinResult.serviceable
                                        ? `${pinResult.areaName} • ${pinResult.etaText}`
                                        : pinResult.etaText}
                                </p>
                            )}
                        </form>

                        <div className="space-y-2 pt-1 text-[11px] text-slate-600">
                            <div className="flex items-start gap-2">
                                <TruckIcon className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                                <span>
                                    {pinResult
                                        ? pinResult.etaText
                                        : pincode
                                          ? `Express delivery available to ${pincode}`
                                          : `Free delivery on orders above ${formatCurrency(store?.freeDeliveryThreshold ?? 499, currency)}`}
                                </span>
                            </div>
                            <div className="flex items-start gap-2">
                                <StoreIcon className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
                                <span>30-Min Click &amp; Collect available at store</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                            <a
                                href={`https://wa.me/?text=${encodeURIComponent(
                                    `${product.name} - ${formatCurrency(price, currency)} at ${store?.pharmacyName || 'our pharmacy'}\n${window.location.href}`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary flex-1 py-1.5 text-[11px] border-emerald-200 text-emerald-800 bg-emerald-50/50 hover:bg-emerald-50"
                            >
                                <ShareIcon className="h-3.5 w-3.5" />
                                <span>WhatsApp</span>
                            </a>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard?.writeText(window.location.href)
                                    showToast('Product link copied!')
                                }}
                                className="btn-secondary flex-1 py-1.5 text-[11px]"
                            >
                                <CheckIcon className="h-3.5 w-3.5 text-teal-700" />
                                <span>Copy Link</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Rich Similar / Same-Salt Product Cards */}
                {recommendations.length > 0 && (
                    <div className="space-y-2.5">
                        <h2 className="text-sm sm:text-base font-bold text-slate-900">{recTitle}</h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                            {recommendations.map((alt) => {
                                const altMrp = Number(alt.mrp || 0)
                                const altPrice = Number(alt.price || 0)
                                const altOff = altMrp > altPrice && altMrp > 0 ? Math.round(((altMrp - altPrice) / altMrp) * 100) : 0
                                return (
                                    <div
                                        key={alt._id}
                                        className="surface-card p-2.5 flex flex-col justify-between gap-2 hover:border-teal-300 hover:shadow-md transition"
                                    >
                                        <Link to={`/product/${alt._id}`} state={{ product: alt }} className="space-y-1.5 block">
                                            <div className="relative h-24 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden">
                                                {alt.imageUrl ? (
                                                    <img
                                                        src={resolveMediaUrl(alt.imageUrl)}
                                                        alt={alt.name}
                                                        className="h-full w-full object-contain p-1"
                                                    />
                                                ) : (
                                                    <MedicineTypeIcon
                                                        name={alt.name}
                                                        category={alt.category}
                                                        packType={alt.packType}
                                                        className="h-8 w-8 text-teal-600/50"
                                                    />
                                                )}
                                                {altOff > 0 && (
                                                    <span className="absolute top-1 left-1 rounded bg-rose-600 text-white px-1 py-0.5 text-[8.5px] font-bold leading-none">
                                                        {altOff}% OFF
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] font-bold text-slate-900 line-clamp-2 leading-tight">{alt.name}</p>
                                            <p className="text-[10px] text-slate-400 truncate">{alt.manufacturer || alt.category}</p>
                                        </Link>
                                        <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100">
                                            <span className="font-mono text-xs font-bold text-teal-700">
                                                {formatCurrency(alt.price, currency)}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => addItem({ ...alt, quantityMax: alt.quantity }, 1)}
                                                className="btn-primary py-1 px-2 text-[10px]"
                                            >
                                                + Add
                                            </button>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )}
            </main>

            <StoreFooter
                store={store}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
            />

            {/* Mobile Sticky Buy Bar */}
            <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-2 shadow-lg">
                {outOfStock ? (
                    waRequestHref ? (
                        <a
                            href={waRequestHref}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 py-2.5 rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <span>Out of Stock • Request on WhatsApp</span>
                        </a>
                    ) : (
                        <div className="flex-1 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold text-center">
                            Currently Out of Stock
                        </div>
                    )
                ) : (
                    <>
                        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                            <button
                                type="button"
                                onClick={() => setQty((q) => Math.max(1, q - 1))}
                                className="px-2.5 py-2 text-slate-700 flex items-center justify-center"
                            >
                                <MinusIcon className="h-3.5 w-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono font-bold">{qty}</span>
                            <button
                                type="button"
                                onClick={() => setQty((q) => Math.min(Number(product.quantity || 1), q + 1))}
                                className="px-2.5 py-2 text-slate-700 flex items-center justify-center"
                            >
                                <PlusIcon className="h-3.5 w-3.5" />
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                addItem({ ...product, quantityMax: product.quantity }, qty)
                                setCartOpen(true)
                            }}
                            className="btn-primary flex-1 py-2.5 text-xs"
                        >
                            <CartIcon className="h-4 w-4" />
                            <span>Add to Cart • {formatCurrency(price * qty, currency)}</span>
                        </button>
                    </>
                )}
            </div>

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

            {zoomOpen && product?.imageUrl && (
                <div
                    onClick={() => setZoomOpen(false)}
                    className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative max-w-2xl w-full bg-white rounded-2xl p-4 shadow-2xl space-y-2"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-800 truncate">{product.name}</p>
                            <button
                                type="button"
                                onClick={() => setZoomOpen(false)}
                                className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                            >
                                <CloseIcon className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="h-[60vh] flex items-center justify-center bg-slate-50 rounded-xl overflow-hidden">
                            <img
                                src={resolveMediaUrl(product.imageUrl)}
                                alt={product.name}
                                className="max-h-full max-w-full object-contain p-3"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
