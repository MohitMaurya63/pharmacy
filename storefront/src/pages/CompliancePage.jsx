import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { storefrontAPI } from '../services/api'
import { useStoreAuth } from '../context/StoreAuthContext'
import StoreHeader from '../components/StoreHeader'
import StoreFooter from '../components/StoreFooter'
import ComplianceCard from '../components/ComplianceCard'
import CartDrawer from '../components/CartDrawer'
import { UploadRxModal, TrackOrderModal, WishlistDrawer } from '../components/StoreModals'
import { formatCurrency } from '../utils/format'

export default function CompliancePage() {
    const { cart, addItem, updateQty, wishlist, toggleWishlist, clearCart, showToast } = useStoreAuth()
    const [store, setStore] = useState(null)
    const [stockLastUpdated, setStockLastUpdated] = useState('')
    const [products, setProducts] = useState([])
    const [totalProducts, setTotalProducts] = useState(0)
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [loading, setLoading] = useState(true)
    const [cartOpen, setCartOpen] = useState(false)
    const [rxOpen, setRxOpen] = useState(false)
    const [trackOpen, setTrackOpen] = useState(false)
    const [wishlistOpen, setWishlistOpen] = useState(false)

    useEffect(() => {
        setPage(1)
    }, [search])

    useEffect(() => {
        const timer = setTimeout(() => {
            loadStock()
        }, 200)
        return () => clearTimeout(timer)
    }, [search, page])

    const loadStock = async () => {
        try {
            setLoading(true)
            const { data } = await storefrontAPI.getCatalog({
                page,
                limit: 30,
                search: search.trim() || undefined,
            })
            setStore(data?.store || null)
            setStockLastUpdated(data?.stockLastUpdated || '')
            setProducts(data?.products || [])
            setTotalProducts(Number(data?.totalProducts || 0))
            setTotalPages(Number(data?.totalPages || 1))
        } catch {
            // ignore
        } finally {
            setLoading(false)
        }
    }

    const currency = store?.currency || 'INR'
    const formattedUpdated = stockLastUpdated
        ? new Date(stockLastUpdated).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '-'

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            <StoreHeader
                store={store}
                search={search}
                onSearchChange={setSearch}
                onOpenCart={() => setCartOpen(true)}
                onOpenRx={() => setRxOpen(true)}
                onOpenTrack={() => setTrackOpen(true)}
                onOpenWishlist={() => setWishlistOpen(true)}
            />

            <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                            Store Licence &amp; Live Medicine Stock Register
                        </h1>
                        <p className="text-xs text-slate-500">
                            Public UP FSDA compliance disclosure &amp; searchable medicine availability (no login required).
                        </p>
                    </div>
                    <Link
                        to="/"
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-teal-300 transition"
                    >
                        ← Back to Storefront
                    </Link>
                </div>

                <ComplianceCard store={store} stockLastUpdated={stockLastUpdated} />

                <section className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Public Searchable Medicine Stock
                            </h2>
                            <span className="pill bg-teal-50 text-teal-700 text-[11px] font-semibold">
                                {totalProducts} medicines
                            </span>
                            <span className="pill bg-slate-100 text-slate-600 text-[11px] font-medium">
                                Last Updated: {formattedUpdated}
                            </span>
                        </div>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search medicine name, salt, or brand..."
                            className="w-full sm:w-72 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:outline-none focus:border-teal-500 focus:bg-white"
                        />
                    </div>

                    {loading ? (
                        <div className="py-10 text-center text-xs text-slate-500">Loading public medicine stock...</div>
                    ) : products.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-500">No medicines match your search.</div>
                    ) : (
                        <>
                            {/* Mobile-friendly cards */}
                            <div className="md:hidden space-y-2">
                                {products.map((m) => {
                                    const inStock = Number(m.quantity || 0) > 0
                                    return (
                                        <div key={m._id} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <Link to={`/product/${m._id}`} className="text-xs font-bold text-slate-900 hover:text-teal-700">
                                                        {m.name}
                                                    </Link>
                                                    {m.genericSalt && (
                                                        <p className="text-[11px] text-slate-500 truncate">{m.genericSalt}</p>
                                                    )}
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                        inStock
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                    }`}
                                                >
                                                    {inStock ? `In Stock (${m.quantity})` : 'Out of Stock'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                                                <span>{m.packType || 'Pack'} • {m.manufacturer || 'Standard'}</span>
                                                <span className="font-mono font-bold text-teal-700">
                                                    MRP {formatCurrency(m.mrp || m.price, currency)}
                                                </span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                                        <tr>
                                            <th className="py-2.5 px-3">Medicine Name</th>
                                            <th className="py-2.5 px-3">Composition / Salt</th>
                                            <th className="py-2.5 px-3">Pack &amp; Manufacturer</th>
                                            <th className="py-2.5 px-3 text-center">Availability</th>
                                            <th className="py-2.5 px-3 text-right">MRP</th>
                                            <th className="py-2.5 px-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {products.map((m) => {
                                            const inStock = Number(m.quantity || 0) > 0
                                            return (
                                                <tr key={m._id} className="hover:bg-slate-50/70">
                                                    <td className="py-2 px-3 font-semibold text-slate-900">
                                                        <Link to={`/product/${m._id}`} className="hover:text-teal-700">
                                                            {m.name}
                                                        </Link>
                                                    </td>
                                                    <td className="py-2 px-3 text-slate-600 max-w-[220px] truncate">{m.genericSalt || '-'}</td>
                                                    <td className="py-2 px-3 text-slate-500">
                                                        {m.packType || 'Pack'} • {m.manufacturer || '-'}
                                                    </td>
                                                    <td className="py-2 px-3 text-center">
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                inStock
                                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            }`}
                                                        >
                                                            {inStock ? `In Stock (${m.quantity})` : 'Out of Stock'}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800">
                                                        {formatCurrency(m.mrp || m.price, currency)}
                                                    </td>
                                                    <td className="py-2 px-3 text-right">
                                                        <button
                                                            type="button"
                                                            disabled={!inStock}
                                                            onClick={() => addItem({ ...m, quantityMax: m.quantity }, 1)}
                                                            className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-semibold transition"
                                                        >
                                                            {inStock ? '+ Add' : 'Unavailable'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {totalPages > 1 && (
                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                    <span className="text-slate-500">
                                        Page {page} of {totalPages}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={page <= 1}
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                            className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
                                        >
                                            Prev
                                        </button>
                                        <button
                                            type="button"
                                            disabled={page >= totalPages}
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                            className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </main>

            <StoreFooter store={store} onOpenRx={() => setRxOpen(true)} onOpenTrack={() => setTrackOpen(true)} />

            <CartDrawer
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                cart={cart}
                store={store}
                onUpdateQty={updateQty}
                onClearCart={clearCart}
                onOrderSuccess={(ord) => showToast(`Order ${ord.orderNumber} placed!`)}
            />
            <UploadRxModal
                open={rxOpen}
                onClose={() => setRxOpen(false)}
                store={store}
                onSuccess={(ord) => showToast(`Prescription order ${ord?.orderNumber || ''} submitted!`)}
            />
            <TrackOrderModal open={trackOpen} onClose={() => setTrackOpen(false)} currency={currency} />
            <WishlistDrawer
                open={wishlistOpen}
                onClose={() => setWishlistOpen(false)}
                wishlist={wishlist}
                currency={currency}
                onRemove={toggleWishlist}
                onAddToCart={(item) => addItem(item, 1)}
            />
        </div>
    )
}
