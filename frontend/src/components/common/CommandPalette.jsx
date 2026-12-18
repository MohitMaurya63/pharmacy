import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { customerAPI, medicineAPI, saleAPI, supplierAPI } from '../../services/api'
import { formatCurrency } from '../../utils/format'

const QUICK_PAGES = [
    { id: 'pg-dash', label: 'Dashboard', sub: 'Today sales, alerts & summary', path: '/', keywords: 'home dashboard summary', roles: ['admin', 'staff'] },
    { id: 'pg-pos', label: 'POS Billing', sub: 'Create fast counter bill (F2)', path: '/pos', keywords: 'pos billing invoice counter', roles: ['admin', 'staff'] },
    { id: 'pg-sales', label: 'Sales & Invoices', sub: 'Search bills, PDF, WhatsApp, returns', path: '/sales', keywords: 'sales bills invoices', roles: ['admin', 'staff'] },
    { id: 'pg-online', label: 'Online Orders', sub: 'Manage storefront orders & quotes', path: '/online-orders', keywords: 'online orders storefront', roles: ['admin', 'staff'], requiresOnline: true },
    { id: 'pg-lab', label: 'Lab & Checkups', sub: 'Diagnostic tests & readings', path: '/lab-tests', keywords: 'lab tests checkups', roles: ['admin', 'staff'], requiresLab: true },
    { id: 'pg-meds', label: 'Medicines', sub: 'Inventory, salt search, Marg CSV import', path: '/medicines', keywords: 'medicines items stock inventory', roles: ['admin', 'staff'] },
    { id: 'pg-cat', label: 'Categories', sub: 'Browse medicine categories', path: '/categories', keywords: 'categories groups', roles: ['admin', 'staff'] },
    { id: 'pg-pur', label: 'Purchases', sub: 'Supplier bills & smart reorder', path: '/purchases', keywords: 'purchases po supplier bill', roles: ['admin'] },
    { id: 'pg-sup', label: 'Suppliers', sub: 'Distributors & expiry returns', path: '/suppliers', keywords: 'suppliers distributors debit note', roles: ['admin'] },
    { id: 'pg-batch', label: 'Batch & Expiry', sub: 'FEFO/FIFO batches & near-expiry', path: '/reports?tab=batches', keywords: 'batch expiry fefo fifo', roles: ['admin', 'staff'] },
    { id: 'pg-ledger', label: 'Stock Ledger', sub: 'Item movement & batch audit trail', path: '/reports?tab=movements', keywords: 'stock ledger movement audit', roles: ['admin', 'staff'] },
    { id: 'pg-cust', label: 'Customers & Khata', sub: 'Customer profiles & Udhaar ledger', path: '/customers', keywords: 'customers khata udhaar', roles: ['admin', 'staff'] },
    { id: 'pg-exp', label: 'Expenses', sub: 'Shop rent, salary & daily expenses', path: '/reports?tab=expenses', keywords: 'expenses', roles: ['admin'] },
    { id: 'pg-rep', label: 'Reports & GST', sub: 'GSTR-1, profit & analytics CSV', path: '/reports', keywords: 'reports gst gstr analytics', roles: ['admin', 'staff'] },
    { id: 'pg-users', label: 'Staff & Profile', sub: 'Manage users & password', path: '/users', keywords: 'users staff profile', roles: ['admin', 'staff'] },
    { id: 'pg-set', label: 'Settings', sub: 'Pharmacy profile, UPI QR & delivery zones', path: '/settings', keywords: 'settings upi pincode coupons', roles: ['admin'] },
]

export default function CommandPalette() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { settings } = useSettings()
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState('')
    const [activeIdx, setActiveIdx] = useState(0)
    const [searching, setSearching] = useState(false)
    const [liveResults, setLiveResults] = useState({ medicines: [], sales: [], customers: [], suppliers: [] })
    const inputRef = useRef(null)

    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault()
                setOpen((prev) => !prev)
            } else if (e.key === 'Escape' && open) {
                setOpen(false)
            }
        }
        const handleCustomOpen = () => setOpen(true)
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('open-command-palette', handleCustomOpen)
        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('open-command-palette', handleCustomOpen)
        }
    }, [open])

    useEffect(() => {
        if (open) {
            setQuery('')
            setActiveIdx(0)
            setLiveResults({ medicines: [], sales: [], customers: [], suppliers: [] })
            setTimeout(() => inputRef.current?.focus(), 20)
        }
    }, [open])

    useEffect(() => {
        const q = query.trim()
        if (!open || q.length < 2) {
            setLiveResults({ medicines: [], sales: [], customers: [], suppliers: [] })
            setSearching(false)
            return undefined
        }
        let cancelled = false
        const timer = setTimeout(async () => {
            try {
                setSearching(true)
                const [medRes, saleRes, custRes, supRes] = await Promise.allSettled([
                    medicineAPI.getAll({ search: q, limit: 5 }),
                    saleAPI.getAll({ search: q, limit: 5 }),
                    customerAPI.getAll({ search: q, limit: 5 }),
                    user?.role === 'admin' ? supplierAPI.getAll({ search: q, limit: 4 }) : Promise.resolve({ data: { data: [] } }),
                ])
                if (cancelled) return
                setLiveResults({
                    medicines: medRes.status === 'fulfilled' ? medRes.value.data?.data || [] : [],
                    sales: saleRes.status === 'fulfilled' ? saleRes.value.data?.data || [] : [],
                    customers: custRes.status === 'fulfilled' ? custRes.value.data?.data || [] : [],
                    suppliers: supRes.status === 'fulfilled' ? supRes.value.data?.data || [] : [],
                })
            } finally {
                if (!cancelled) setSearching(false)
            }
        }, 200)
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [query, open, user?.role])

    const items = useMemo(() => {
        const q = query.trim().toLowerCase()
        const visiblePages = QUICK_PAGES.filter(
            (p) =>
                p.roles.includes(user?.role) &&
                (!p.requiresOnline || Boolean(settings?.onlineStoreEnabled)) &&
                (!p.requiresLab || Boolean(settings?.labTestsEnabled))
        ).filter((p) => !q || p.label.toLowerCase().includes(q) || p.keywords.includes(q))

        const list = visiblePages.slice(0, q ? 5 : 8).map((p) => ({
            id: p.id,
            group: 'Pages',
            title: p.label,
            subtitle: p.sub,
            badge: 'Go',
            path: p.path,
        }))

        liveResults.medicines.forEach((m) => {
            list.push({
                id: `med-${m._id}`,
                group: 'Medicines',
                title: m.name,
                subtitle: `${m.genericSalt ? `${m.genericSalt} • ` : ''}Stock: ${m.quantity} ${m.packType || 'Strip'}`,
                badge: formatCurrency(m.price),
                path: `/medicines?search=${encodeURIComponent(m.name)}`,
            })
        })

        liveResults.sales.forEach((s) => {
            list.push({
                id: `sale-${s._id}`,
                group: 'Bills & Invoices',
                title: `${s.billNumber}${s.onlineOrderNumber ? ` (${s.onlineOrderNumber})` : ''}`,
                subtitle: `${s.customerName || 'Walk-in'} • ${new Date(s.createdAt).toLocaleDateString()}`,
                badge: formatCurrency(s.totalAmount),
                path: `/sales?search=${encodeURIComponent(s.billNumber)}`,
            })
        })

        liveResults.customers.forEach((c) => {
            list.push({
                id: `cust-${c._id}`,
                group: 'Customers',
                title: c.name,
                subtitle: `${c.phone}${Number(c.creditBalance || 0) > 0 ? ` • Due ${formatCurrency(c.creditBalance)}` : ''}`,
                badge: 'Customer',
                path: `/customers?search=${encodeURIComponent(c.phone || c.name)}`,
            })
        })

        liveResults.suppliers.forEach((sp) => {
            list.push({
                id: `sup-${sp._id}`,
                group: 'Suppliers',
                title: sp.supplierName,
                subtitle: sp.phone || sp.city || 'Supplier',
                badge: 'Supplier',
                path: `/suppliers?search=${encodeURIComponent(sp.supplierName)}`,
            })
        })

        return list
    }, [query, user?.role, settings?.onlineStoreEnabled, settings?.labTestsEnabled, liveResults])

    useEffect(() => {
        setActiveIdx(0)
    }, [items.length])

    const handleSelect = (item) => {
        if (!item) return
        setOpen(false)
        navigate(item.path)
    }

    const handleInputKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActiveIdx((prev) => (items.length > 0 ? (prev + 1) % items.length : 0))
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActiveIdx((prev) => (items.length > 0 ? (prev - 1 + items.length) % items.length : 0))
        } else if (e.key === 'Enter' && items[activeIdx]) {
            e.preventDefault()
            handleSelect(items[activeIdx])
        }
    }

    if (!open || !user) return null

    return (
        <div
            className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-3 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setOpen(false)}
        >
            <div
                className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-slate-200">
                    <svg className="w-4 h-4 text-teal-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <circle cx="11" cy="11" r="7" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 20l-3.5-3.5" />
                    </svg>
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="Search medicine, BILL000..., customer phone, supplier, or page..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 outline-none bg-transparent"
                    />
                    {searching && <span className="text-[11px] text-teal-600 font-medium">Searching...</span>}
                    <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-500">
                        ESC
                    </kbd>
                </div>

                <div className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100">
                    {items.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                            No matching pages, medicines, bills, or customers found.
                        </div>
                    ) : (
                        items.map((item, idx) => (
                            <button
                                key={item.id}
                                type="button"
                                onMouseEnter={() => setActiveIdx(idx)}
                                onClick={() => handleSelect(item)}
                                className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-3 transition ${
                                    idx === activeIdx ? 'bg-teal-50/90' : 'hover:bg-slate-50'
                                }`}
                            >
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9.5px] font-bold uppercase">
                                            {item.group}
                                        </span>
                                        <span className="text-xs font-semibold text-slate-900 truncate">{item.title}</span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                                </div>
                                <span className="font-mono text-[11px] font-semibold text-teal-700 shrink-0">
                                    {item.badge}
                                </span>
                            </button>
                        ))
                    )}
                </div>

                <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10.5px] text-slate-500">
                    <span>↑↓ Navigate • Enter Open</span>
                    <span>Ctrl + K anytime</span>
                </div>
            </div>
        </div>
    )
}
