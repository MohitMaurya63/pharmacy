import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { medicineAPI, purchaseAPI, supplierAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { exportToCSV } from '../utils/csvExport'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import ImageUploadField from '../components/common/ImageUploadField'
import { PageSkeleton } from '../components/common/Skeleton'

const createEmptyItem = (defaultGst = 18) => ({
    mode: 'existing',
    medicineId: '',
    medicineName: '',
    category: '',
    batchNumber: '',
    expiryDate: '',
    purchaseUnit: 'Strip',
    packsPerPurchaseUnit: 1,
    quantity: 1,
    freeQuantity: 0,
    price: '',
    gstRate: defaultGst,
})

export default function Purchases() {
    const { settings } = useSettings()
    const { toast, confirm } = useUI()
    const [purchases, setPurchases] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [medicines, setMedicines] = useState([])
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState(null)
    const [modalError, setModalError] = useState('')
    const [success, setSuccess] = useState('')
    const [showForm, setShowForm] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const [searchParams] = useSearchParams()
    const urlStatus = searchParams.get('status') || ''
    const [supplierFilter, setSupplierFilter] = useState('')
    const [statusFilter, setStatusFilter] = useState(
        ['pending', 'received', 'cancelled'].includes(urlStatus) ? urlStatus : ''
    )

    useEffect(() => {
        if (['pending', 'received', 'cancelled'].includes(urlStatus)) {
            setStatusFilter(urlStatus)
            setPage(1)
        }
    }, [urlStatus])
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')
    const [selectedPurchase, setSelectedPurchase] = useState(null)
    const [editMode, setEditMode] = useState(false)
    const [purchaseDraft, setPurchaseDraft] = useState({ status: '', notes: '', invoiceImageUrl: '' })
    const [paymentPurchase, setPaymentPurchase] = useState(null)
    const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'bank', reference: '', note: '' })
    const [recordingPayment, setRecordingPayment] = useState(false)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [summary, setSummary] = useState({
        totalOrders: 0,
        pendingCount: 0,
        pendingSpend: 0,
        receivedCount: 0,
        receivedSpend: 0,
        cancelledCount: 0,
    })

    const [poForm, setPoForm] = useState({
        supplier: '',
        status: 'pending',
        notes: '',
        invoiceImageUrl: '',
        items: [createEmptyItem(settings?.defaultGSTRate ?? 18)],
    })

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchPurchases()
        }, 250)
        return () => clearTimeout(timer)
    }, [searchTerm, supplierFilter, statusFilter, startDate, endDate, page, limit])

    useEffect(() => {
        fetchSuppliers()
        fetchMedicines()
    }, [])

    const fetchPurchases = async () => {
        try {
            setLoading(true)
            const params = { page, limit }
            if (searchTerm.trim()) params.search = searchTerm.trim()
            if (supplierFilter) params.supplier = supplierFilter
            if (statusFilter) params.status = statusFilter
            if (startDate) params.startDate = startDate
            if (endDate) params.endDate = endDate
            const response = await purchaseAPI.getAll(params)
            setPurchases(response.data?.data || [])
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
            if (response.data?.summary) {
                setSummary(response.data.summary)
            }
            setError(null)
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load purchases')
        } finally {
            setLoading(false)
        }
    }

    const fetchSuppliers = async () => {
        try {
            const response = await supplierAPI.getAll({ isActive: true })
            setSuppliers(response.data || [])
        } catch (err) {
            console.error('Failed to load suppliers')
        }
    }

    const fetchMedicines = async () => {
        try {
            const response = await medicineAPI.getAll()
            setMedicines(response.data || [])
        } catch (err) {
            console.error('Failed to load medicines')
        }
    }

    const handleItemChange = (index, field, value) => {
        setPoForm((prev) => {
            const updated = [...prev.items]
            const current = { ...updated[index], [field]: value }

            if (field === 'mode') {
                current.medicineId = ''
                current.medicineName = ''
                current.category = ''
                current.batchNumber = ''
                current.expiryDate = ''
                current.price = ''
            }

            if (field === 'medicineId' && value) {
                const med = medicines.find((m) => m._id === value)
                if (med) {
                    current.medicineName = med.name
                    current.batchNumber = med.batchNumber
                    current.expiryDate = med.expiryDate ? new Date(med.expiryDate).toISOString().slice(0, 10) : ''
                    current.purchaseUnit = med.packType || 'Strip'
                    current.packsPerPurchaseUnit = 1
                    current.category = med.category
                    current.price = med.purchasePrice || med.price
                    current.gstRate = med.gstRate ?? settings?.defaultGSTRate ?? 18
                }
            }

            updated[index] = current
            return { ...prev, items: updated }
        })
    }

    const addItemRow = () => {
        setPoForm((prev) => ({
            ...prev,
            items: [...prev.items, createEmptyItem(settings?.defaultGSTRate ?? 18)],
        }))
    }

    const removeItemRow = (index) => {
        setPoForm((prev) => ({
            ...prev,
            items: prev.items.filter((_, idx) => idx !== index),
        }))
    }

    const computedTotalGst = settings?.purchaseSchemeEnabled
        ? poForm.items.reduce((sum, item) => {
              const base = Number(item.quantity || 0) * Number(item.price || 0)
              const gst = Number(item.gstRate ?? 0)
              return sum + (base * gst) / 100
          }, 0)
        : 0

    const computedTotal = poForm.items.reduce((sum, item) => {
        const base = Number(item.quantity || 0) * Number(item.price || 0)
        const gstAmt = settings?.purchaseSchemeEnabled ? (base * Number(item.gstRate ?? 0)) / 100 : 0
        return sum + base + gstAmt
    }, 0)

    const handleCreatePO = async (e) => {
        e.preventDefault()
        setError(null)
        setSuccess('')

        if (!poForm.supplier) {
            setError('Please select a supplier')
            return
        }
        if (poForm.items.length === 0) {
            setError('Add at least one medicine item')
            return
        }

        try {
            setSubmitting(true)
            const payload = {
                supplier: poForm.supplier,
                status: poForm.status,
                notes: poForm.notes,
                invoiceImageUrl: poForm.invoiceImageUrl,
                totalCost: computedTotal,
                medicines: poForm.items.map((item) =>
                    item.mode === 'existing'
                        ? {
                            medicineId: item.medicineId,
                            medicineName: item.medicineName,
                            batchNumber: item.batchNumber,
                            expiryDate: item.expiryDate || undefined,
                            purchaseUnit: item.purchaseUnit || 'Strip',
                            packsPerPurchaseUnit: Math.max(1, Number(item.packsPerPurchaseUnit || 1)),
                            quantity: Number(item.quantity),
                            freeQuantity: settings?.purchaseSchemeEnabled ? Number(item.freeQuantity || 0) : 0,
                            price: Number(item.price),
                            gstRate: settings?.purchaseSchemeEnabled ? Number(item.gstRate ?? settings?.defaultGSTRate ?? 0) : 0,
                        }
                        : {
                            medicineName: item.medicineName,
                            category: item.category,
                            batchNumber: item.batchNumber,
                            expiryDate: item.expiryDate,
                            quantity: Number(item.quantity),
                            freeQuantity: settings?.purchaseSchemeEnabled ? Number(item.freeQuantity || 0) : 0,
                            price: Number(item.price),
                            gstRate: Number(item.gstRate ?? settings?.defaultGSTRate ?? 18),
                        }
                ),
            }

            await purchaseAPI.create(payload)
            setSuccess('Purchase order created successfully!')
            toast.success('Purchase order created')
            setModalError('')
            setShowForm(false)
            setPoForm({
                supplier: '',
                status: 'pending',
                notes: '',
                invoiceImageUrl: '',
                items: [createEmptyItem(settings?.defaultGSTRate ?? 18)],
            })
            await fetchPurchases()
            await fetchMedicines()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to create purchase order'
            setModalError(msg)
            toast.error(msg)
        } finally {
            setSubmitting(false)
        }
    }

    const handleStatusChange = async (id, status) => {
        try {
            setError(null)
            await purchaseAPI.updateStatus(id, { status })
            setSuccess(`Purchase status updated to ${status}`)
            toast.success(`Purchase status updated to ${status}`)
            fetchPurchases()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update purchase'
            setError(msg)
            toast.error(msg)
        }
    }

    const openPaymentModal = (purchase) => {
        const remaining = Math.max(0, Number(purchase.totalCost || 0) - Number(purchase.amountPaid || 0))
        setPaymentPurchase(purchase)
        setPaymentForm({
            amount: remaining > 0 ? remaining.toFixed(2) : '',
            method: 'bank',
            reference: '',
            note: '',
        })
    }

    const handleRecordPayment = async (e) => {
        e.preventDefault()
        if (!paymentPurchase) return
        try {
            setRecordingPayment(true)
            const { data } = await purchaseAPI.recordPayment(paymentPurchase._id, {
                amount: Number(paymentForm.amount),
                method: paymentForm.method,
                reference: paymentForm.reference,
                note: paymentForm.note,
            })
            toast.success(`Recorded payment for ${paymentPurchase.purchaseNumber}`)
            setPaymentPurchase(null)
            if (selectedPurchase?._id === data._id) {
                setSelectedPurchase(data)
            }
            fetchPurchases()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to record payment')
        } finally {
            setRecordingPayment(false)
        }
    }

    const handleDeletePurchase = async (purchase) => {
        const ok = await confirm({
            title: 'Delete Purchase Order',
            message: `Delete purchase order ${purchase.purchaseNumber}?`,
            confirmLabel: 'Delete PO',
            tone: 'danger',
        })
        if (!ok) return
        try {
            setError(null)
            await purchaseAPI.delete(purchase._id)
            setSuccess(`Deleted ${purchase.purchaseNumber}`)
            toast.success(`Deleted ${purchase.purchaseNumber}`)
            if (purchases.length === 1 && page > 1) {
                setPage((prev) => prev - 1)
            } else {
                fetchPurchases()
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to delete purchase'
            setError(msg)
            toast.error(msg)
        }
    }

    const handleViewPurchase = (purchase) => {
        setSelectedPurchase(purchase)
        setEditMode(false)
        setPurchaseDraft({
            status: purchase.status,
            notes: purchase.notes || '',
            invoiceImageUrl: purchase.invoiceImageUrl || '',
        })
    }

    const handleEditPurchase = (purchase) => {
        setSelectedPurchase(purchase)
        setEditMode(true)
        setPurchaseDraft({
            status: purchase.status,
            notes: purchase.notes || '',
            invoiceImageUrl: purchase.invoiceImageUrl || '',
        })
    }

    const [showBillImportModal, setShowBillImportModal] = useState(false)
    const [billImportSupplier, setBillImportSupplier] = useState('')
    const [billImportStatus, setBillImportStatus] = useState('received')
    const [billImportRows, setBillImportRows] = useState([])
    const [billImportFileName, setBillImportFileName] = useState('')
    const [billImporting, setBillImporting] = useState(false)

    const handleSavePurchase = async () => {
        try {
            setError(null)
            await purchaseAPI.updateStatus(selectedPurchase._id, {
                status: purchaseDraft.status,
                notes: purchaseDraft.notes,
                invoiceImageUrl: purchaseDraft.invoiceImageUrl,
            })
            setSelectedPurchase(null)
            setEditMode(false)
            setSuccess('Purchase order updated')
            toast.success('Purchase order updated')
            fetchPurchases()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update purchase'
            setError(msg)
            toast.error(msg)
        }
    }

    const parseCSVLine = (line) => {
        const result = []
        let current = ''
        let inQuotes = false
        for (let i = 0; i < line.length; i += 1) {
            const ch = line[i]
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    current += '"'
                    i += 1
                } else {
                    inQuotes = !inQuotes
                }
            } else if (ch === ',' && !inQuotes) {
                result.push(current.trim())
                current = ''
            } else {
                current += ch
            }
        }
        result.push(current.trim())
        return result
    }

    const handleDownloadSampleBillCSV = () => {
        exportToCSV(
            'supplier-purchase-bill-sample.csv',
            ['Medicine Name', 'Category', 'Batch Number', 'Expiry Date', 'Qty', 'Free Qty', 'Purchase Rate', 'GST %'],
            [
                ['Dolo 650mg Tablet', 'Pain & Fever', 'DL650-27A', '2027-12-31', 10, 1, 22.5, 12],
                ['Pan-D Capsule PR', 'Antacids & Gastro', 'PAND-27B', '2028-06-30', 20, 2, 130, 18],
            ]
        )
    }

    const handleBillCSVChange = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        setBillImportFileName(file.name)
        try {
            const text = await file.text()
            const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
            if (lines.length < 2) {
                toast.error('CSV must include header row and at least one medicine row')
                setBillImportRows([])
                return
            }
            const normalizeExpiry = (raw) => {
                const v = String(raw || '').trim()
                if (!v) return ''
                if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
                const mmYyyy = v.match(/^(\d{1,2})[\/\-](\d{4})$/)
                if (mmYyyy) {
                    const m = Number(mmYyyy[1])
                    const y = Number(mmYyyy[2])
                    if (m >= 1 && m <= 12) {
                        const lastDay = new Date(y, m, 0).getDate()
                        return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
                    }
                }
                const mmYy = v.match(/^(\d{1,2})[\/\-](\d{2})$/)
                if (mmYy) {
                    const m = Number(mmYy[1])
                    const y = 2000 + Number(mmYy[2])
                    if (m >= 1 && m <= 12) {
                        const lastDay = new Date(y, m, 0).getDate()
                        return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
                    }
                }
                return v
            }
            const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''))
            const mapped = lines.slice(1).map((line) => {
                const cols = parseCSVLine(line)
                const get = (...keys) => {
                    for (const key of keys) {
                        const idx = headers.indexOf(key)
                        if (idx !== -1 && cols[idx] !== undefined) return cols[idx]
                    }
                    return ''
                }
                return {
                    medicineName: get('medicinename', 'name', 'itemname', 'productname', 'product', 'particulars', 'item'),
                    category: get('category', 'group', 'itemgroup') || 'General',
                    batchNumber: get('batchnumber', 'batch', 'batchno'),
                    expiryDate: normalizeExpiry(get('expirydate', 'expdate', 'expirydt', 'expiry', 'exp')),
                    quantity: Number(get('qty', 'quantity', 'clstock', 'closingstock', 'stock', 'balqty') || 1),
                    freeQuantity: Number(get('freeqty', 'free', 'freequantity', 'schqty') || 0),
                    price: Number(get('purchaserate', 'purchaseprice', 'prate', 'purrate', 'netrate', 'rate', 'price', 'cost') || 0),
                    gstRate: Number(get('gst', 'gstrate', 'gstpercent', 'igst', 'tax', 'taxpercent') || (settings?.defaultGSTRate ?? 12)),
                }
            }).filter((r) => r.medicineName && r.batchNumber && r.quantity > 0)
            setBillImportRows(mapped)
        } catch {
            toast.error('Could not read CSV file')
            setBillImportRows([])
        }
        e.target.value = ''
    }

    const handleBillCSVImport = async (e) => {
        e.preventDefault()
        if (!billImportSupplier) {
            toast.error('Please select a supplier')
            return
        }
        if (billImportRows.length === 0) {
            toast.error('Please upload a valid supplier bill CSV')
            return
        }
        try {
            setBillImporting(true)
            await purchaseAPI.create({
                supplier: billImportSupplier,
                status: billImportStatus,
                notes: `Imported from ${billImportFileName}`,
                medicines: billImportRows,
            })
            toast.success(`Imported ${billImportRows.length} items into Purchase Order`)
            setShowBillImportModal(false)
            setBillImportRows([])
            setBillImportFileName('')
            await fetchPurchases()
            await fetchMedicines()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to import supplier bill')
        } finally {
            setBillImporting(false)
        }
    }

    const [showReorderModal, setShowReorderModal] = useState(false)
    const [reorderLoading, setReorderLoading] = useState(false)
    const [reorderGroups, setReorderGroups] = useState([])
    const [generatingSupplierId, setGeneratingSupplierId] = useState('')

    const openSmartReorderModal = async () => {
        setShowReorderModal(true)
        try {
            setReorderLoading(true)
            const { data } = await purchaseAPI.getReorderSuggestions()
            setReorderGroups(Array.isArray(data?.groups) ? data.groups : [])
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load reorder suggestions')
            setReorderGroups([])
        } finally {
            setReorderLoading(false)
        }
    }

    const handleReorderQtyChange = (supplierId, medicineId, nextQty) => {
        const parsed = Math.max(1, Number(nextQty || 1))
        setReorderGroups((prev) =>
            prev.map((g) => {
                if (g.supplierId !== supplierId) return g
                const nextItems = g.items.map((it) =>
                    it.medicineId === medicineId ? { ...it, suggestedQty: parsed } : it
                )
                const nextEst = nextItems.reduce((s, it) => s + it.suggestedQty * it.unitCost, 0)
                return { ...g, items: nextItems, estimatedCost: Number(nextEst.toFixed(2)) }
            })
        )
    }

    const handleGenerateReorderPO = async (group) => {
        try {
            setGeneratingSupplierId(group.supplierId)
            await purchaseAPI.create({
                supplier: group.supplierId,
                status: 'pending',
                notes: 'Auto-generated via Smart Reorder',
                medicines: group.items.map((it) => ({
                    medicineId: it.medicineId,
                    medicineName: it.medicineName,
                    batchNumber: it.batchNumber,
                    quantity: Number(it.suggestedQty || 1),
                    freeQuantity: 0,
                    price: Number(it.unitCost || 0),
                    gstRate: settings?.purchaseSchemeEnabled ? Number(it.gstRate ?? 12) : 0,
                })),
            })
            toast.success(`PO created for ${group.supplierName} (${group.items.length} items)`)
            setReorderGroups((prev) => prev.filter((g) => g.supplierId !== group.supplierId))
            await fetchPurchases()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to generate PO')
        } finally {
            setGeneratingSupplierId('')
        }
    }

    if (loading && purchases.length === 0) {
        return <PageSkeleton stats={4} rows={6} />
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">Purchases</h1>
                    <p className="text-[11px] text-slate-500">
                        Create purchase orders, track incoming stock, and update inventory on receipt.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={openSmartReorderModal}
                        className="btn-secondary border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-100 inline-flex items-center gap-1.5"
                    >
                        {ActionIcons.adjust}
                        <span>Smart Reorder</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setBillImportSupplier(suppliers[0]?._id || '')
                            setBillImportStatus('received')
                            setBillImportRows([])
                            setBillImportFileName('')
                            setShowBillImportModal(true)
                        }}
                        className="btn-secondary inline-flex items-center gap-1.5"
                    >
                        {ActionIcons.upload}
                        <span>Import Bill CSV</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setModalError('')
                            setShowForm(true)
                        }}
                        className="btn-primary inline-flex items-center gap-1.5"
                    >
                        {ActionIcons.plus}
                        <span>New Purchase Order</span>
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
                        label: 'Total Orders',
                        value: summary.totalOrders,
                        sub: 'All purchase orders',
                        tone: 'slate',
                        icon: StatsIcons.box,
                        active: statusFilter === '',
                        onClick: () => {
                            setStatusFilter('')
                            setPage(1)
                        },
                    },
                    {
                        label: 'Pending Delivery',
                        value: summary.pendingCount,
                        sub: `Value: ${formatCurrency(summary.pendingSpend)}`,
                        tone: 'amber',
                        icon: StatsIcons.clock,
                        active: statusFilter === 'pending',
                        onClick: () => {
                            setStatusFilter(statusFilter === 'pending' ? '' : 'pending')
                            setPage(1)
                        },
                    },
                    {
                        label: 'Received Spend',
                        value: formatCurrency(summary.receivedSpend),
                        sub: `${summary.receivedCount} completed POs`,
                        tone: 'teal',
                        icon: StatsIcons.check,
                        active: statusFilter === 'received',
                        onClick: () => {
                            setStatusFilter(statusFilter === 'received' ? '' : 'received')
                            setPage(1)
                        },
                    },
                    {
                        label: 'Cancelled Orders',
                        value: summary.cancelledCount,
                        sub: 'Voided purchase orders',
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

            <Modal
                open={showForm}
                onClose={() => setShowForm(false)}
                maxWidth="max-w-3xl"
                eyebrow="Procurement"
                title="Create Purchase Order"
                headerRight={
                    <div className="flex items-center gap-1.5">
                        {settings?.purchaseSchemeEnabled && computedTotalGst > 0 && (
                            <span className="pill bg-sky-50 text-sky-700 font-mono">
                                ITC GST: {formatCurrency(computedTotalGst)}
                            </span>
                        )}
                        <span className="pill bg-teal-50 text-teal-700 font-mono">
                            Total: {formatCurrency(computedTotal)}
                        </span>
                    </div>
                }
            >
                {modalError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                        {modalError}
                    </div>
                )}
                <form onSubmit={handleCreatePO} className="space-y-4">

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className="field-label mb-1">Supplier *</label>
                            <select
                                value={poForm.supplier}
                                onChange={(e) => setPoForm((prev) => ({ ...prev, supplier: e.target.value }))}
                                className="input-field"
                                required
                            >
                                <option value="">Select Supplier</option>
                                {suppliers.map((sup) => (
                                    <option key={sup._id} value={sup._id}>
                                        {sup.supplierName}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="field-label mb-1">Initial Status</label>
                            <select
                                value={poForm.status}
                                onChange={(e) => setPoForm((prev) => ({ ...prev, status: e.target.value }))}
                                className="input-field"
                            >
                                <option value="pending">Pending (Order Placed)</option>
                                <option value="received">Received (Add to Stock Immediately)</option>
                            </select>
                        </div>
                        <div>
                            <label className="field-label mb-1">Notes</label>
                            <input
                                type="text"
                                placeholder="Optional PO notes"
                                value={poForm.notes}
                                onChange={(e) => setPoForm((prev) => ({ ...prev, notes: e.target.value }))}
                                className="input-field"
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-700">Order Items</h3>
                            <button type="button" onClick={addItemRow} className="btn-secondary text-xs py-1.5 px-3">
                                + Add Line Item
                            </button>
                        </div>

                        {poForm.items.map((item, idx) => (
                            <div key={idx} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-xs font-semibold text-slate-600">Item #{idx + 1}</span>
                                        <select
                                            value={item.mode}
                                            onChange={(e) => handleItemChange(idx, 'mode', e.target.value)}
                                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                                        >
                                            <option value="existing">Existing Medicine</option>
                                            <option value="new">New Medicine Batch</option>
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-mono text-xs font-semibold text-slate-700">
                                            Subtotal: {formatCurrency(Number(item.quantity || 0) * Number(item.price || 0))}
                                        </span>
                                        {poForm.items.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeItemRow(idx)}
                                                className="text-xs font-semibold text-rose-600 hover:text-rose-800"
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {item.mode === 'existing' ? (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <select
                                            value={item.medicineId}
                                            onChange={(e) => handleItemChange(idx, 'medicineId', e.target.value)}
                                            className="input-field"
                                            required
                                        >
                                            <option value="">Select Medicine</option>
                                            {medicines.map((med) => (
                                                <option key={med._id} value={med._id}>
                                                    {med.name} (Batch: {med.batchNumber} | Stock: {med.quantity})
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="Quantity"
                                            value={item.quantity}
                                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="Unit Cost"
                                            value={item.price}
                                            onChange={(e) => handleItemChange(idx, 'price', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="text"
                                            placeholder="Batch Number *"
                                            title="Batch Number for this purchase line"
                                            value={item.batchNumber}
                                            onChange={(e) => handleItemChange(idx, 'batchNumber', e.target.value)}
                                            className="input-field font-mono"
                                            required
                                        />
                                        <input
                                            type="date"
                                            title="Expiry Date for this batch"
                                            value={item.expiryDate || ''}
                                            onChange={(e) => handleItemChange(idx, 'expiryDate', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <div className="flex gap-1.5">
                                            <select
                                                value={item.purchaseUnit || 'Strip'}
                                                onChange={(e) => handleItemChange(idx, 'purchaseUnit', e.target.value)}
                                                className="input-field flex-1"
                                                title="Purchase Unit"
                                            >
                                                <option value="Strip">Strip</option>
                                                <option value="Box">Box</option>
                                                <option value="Bottle">Bottle</option>
                                                <option value="Vial">Vial</option>
                                            </select>
                                            <input
                                                type="number"
                                                min="1"
                                                placeholder="Packs/Unit"
                                                title="Strips/Packs per Box (1 for Strip)"
                                                value={item.packsPerPurchaseUnit || 1}
                                                onChange={(e) => handleItemChange(idx, 'packsPerPurchaseUnit', e.target.value)}
                                                className="input-field w-20 font-mono"
                                            />
                                        </div>
                                        {settings?.purchaseSchemeEnabled && (
                                            <>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    placeholder="Free Qty (+)"
                                                    title="Scheme Free Qty (e.g. 10+1)"
                                                    value={item.freeQuantity}
                                                    onChange={(e) => handleItemChange(idx, 'freeQuantity', e.target.value)}
                                                    className="input-field font-mono"
                                                />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    placeholder="GST %"
                                                    title="Purchase GST % (ITC)"
                                                    value={item.gstRate}
                                                    onChange={(e) => handleItemChange(idx, 'gstRate', e.target.value)}
                                                    className="input-field font-mono"
                                                />
                                            </>
                                        )}
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <input
                                            type="text"
                                            placeholder="Medicine Name *"
                                            value={item.medicineName}
                                            onChange={(e) => handleItemChange(idx, 'medicineName', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="text"
                                            placeholder="Category *"
                                            value={item.category}
                                            onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="text"
                                            placeholder="Batch Number *"
                                            value={item.batchNumber}
                                            onChange={(e) => handleItemChange(idx, 'batchNumber', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="date"
                                            value={item.expiryDate}
                                            onChange={(e) => handleItemChange(idx, 'expiryDate', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="Quantity *"
                                            value={item.quantity}
                                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="Unit Price *"
                                            value={item.price}
                                            onChange={(e) => handleItemChange(idx, 'price', e.target.value)}
                                            className="input-field"
                                            required
                                        />
                                        {settings?.purchaseSchemeEnabled && (
                                            <>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    placeholder="Free Qty (+)"
                                                    title="Scheme Free Qty (e.g. 10+1)"
                                                    value={item.freeQuantity}
                                                    onChange={(e) => handleItemChange(idx, 'freeQuantity', e.target.value)}
                                                    className="input-field font-mono"
                                                />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    placeholder="GST %"
                                                    title="Purchase GST % (ITC)"
                                                    value={item.gstRate}
                                                    onChange={(e) => handleItemChange(idx, 'gstRate', e.target.value)}
                                                    className="input-field font-mono"
                                                />
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <ImageUploadField
                        label="Supplier Bill / Challan Scan (Optional)"
                        hint="Attach supplier paper bill or challan photo (PNG/JPG/WEBP • max 3MB)"
                        folder="purchases"
                        compact
                        value={poForm.invoiceImageUrl}
                        onChange={(url) => setPoForm((p) => ({ ...p, invoiceImageUrl: url }))}
                    />

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="btn-secondary"
                        >
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting ? 'Creating Purchase Order...' : 'Create Purchase Order'}
                        </button>
                    </div>
                </form>
            </Modal>

            <div className="surface-card p-2.5 space-y-2">
                {(searchTerm || supplierFilter || statusFilter || startDate || endDate) && (
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={() => {
                                setSearchTerm('')
                                setSupplierFilter('')
                                setStatusFilter('')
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

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
                    <input
                        type="text"
                        placeholder="Search PO #, supplier, medicine..."
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value)
                            setPage(1)
                        }}
                        className="input-field col-span-2 lg:col-span-1"
                    />
                    <select
                        value={supplierFilter}
                        onChange={(e) => {
                            setSupplierFilter(e.target.value)
                            setPage(1)
                        }}
                        className="input-field"
                    >
                        <option value="">All Suppliers</option>
                        {suppliers.map((sup) => (
                            <option key={sup._id} value={sup._id}>
                                {sup.supplierName}
                            </option>
                        ))}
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
                        <option value="pending">Pending</option>
                        <option value="received">Received</option>
                        <option value="cancelled">Cancelled</option>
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

                <div className="hidden lg:block overflow-x-auto max-h-[68vh]">
                    <table className="w-full">
                        <thead className="table-head-sticky">
                            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2.5 px-3">PO Number</th>
                                <th className="text-left py-2.5 px-3">Supplier</th>
                                <th className="text-center py-2.5 px-3">Items</th>
                                <th className="text-right py-2.5 px-3">Total Cost</th>
                                <th className="text-left py-2.5 px-3">Payment</th>
                                <th className="text-left py-2.5 px-3">Status</th>
                                <th className="text-left py-2.5 px-3">Date</th>
                                <th className="text-center py-2.5 px-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {purchases.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-8 text-sm text-slate-500">
                                        No purchases found
                                    </td>
                                </tr>
                            ) : (
                                purchases.map((purchase) => (
                                    <tr key={purchase._id} className="table-row border-b border-slate-100 last:border-b-0">
                                        <td className="py-2.5 px-3 font-mono font-semibold text-sm text-slate-800 whitespace-nowrap">
                                            <span>{purchase.purchaseNumber}</span>
                                            {purchase.invoiceImageUrl && (
                                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/80 font-sans text-[10px] font-semibold">
                                                    Bill
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-sm text-slate-700">
                                            {purchase.supplier?.supplierName || 'N/A'}
                                        </td>
                                        <td className="py-2.5 px-3 text-center font-mono text-sm">
                                            {purchase.medicines?.length || 0}
                                        </td>
                                        <td className="text-right py-2.5 px-3 font-mono tabular-nums text-sm font-semibold whitespace-nowrap">
                                            {formatCurrency(purchase.totalCost)}
                                        </td>
                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            {(() => {
                                                const pStatus = purchase.paymentStatus || 'unpaid'
                                                const due = Math.max(0, Number(purchase.totalCost || 0) - Number(purchase.amountPaid || 0))
                                                const cls =
                                                    pStatus === 'paid'
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : pStatus === 'partial'
                                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                                return (
                                                    <div className="space-y-0.5">
                                                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${cls}`}>
                                                            {pStatus}
                                                        </span>
                                                        {due > 0 && purchase.status !== 'cancelled' && (
                                                            <div className="text-[11px] font-mono text-slate-500">
                                                                Due: {formatCurrency(due)}
                                                            </div>
                                                        )}
                                                    </div>
                                                )
                                            })()}
                                        </td>
                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            <select
                                                value={purchase.status}
                                                onChange={(e) => handleStatusChange(purchase._id, e.target.value)}
                                                className="px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200 bg-white"
                                            >
                                                <option value="pending">Pending</option>
                                                <option value="received">Received</option>
                                                <option value="cancelled">Cancelled</option>
                                            </select>
                                        </td>
                                        <td className="py-2.5 px-3 text-sm text-slate-500 whitespace-nowrap">
                                            {new Date(purchase.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="text-center py-2.5 px-3 whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleViewPurchase(purchase)}
                                                    title="View Purchase Bill"
                                                    aria-label="View Purchase Bill"
                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                >
                                                    {ActionIcons.eye}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditPurchase(purchase)}
                                                    title="Edit Purchase Bill"
                                                    aria-label="Edit Purchase Bill"
                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                >
                                                    {ActionIcons.edit}
                                                </button>
                                                {purchase.status !== 'cancelled' && (purchase.paymentStatus || 'unpaid') !== 'paid' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openPaymentModal(purchase)}
                                                        title="Record Supplier Payment"
                                                        aria-label="Record Supplier Payment"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100"
                                                    >
                                                        {ActionIcons.pay}
                                                    </button>
                                                )}
                                                {purchase.status !== 'received' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeletePurchase(purchase)}
                                                        title="Delete Purchase"
                                                        aria-label="Delete Purchase"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                                                    >
                                                        {ActionIcons.trash}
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

                <div className="space-y-3 lg:hidden">
                    {purchases.length === 0 && (
                        <div className="text-center text-sm text-slate-500 py-8">No purchases found.</div>
                    )}
                    {purchases.map((purchase) => (
                        <div key={purchase._id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-mono font-semibold text-sm text-slate-900">{purchase.purchaseNumber}</p>
                                    <p className="text-xs text-slate-500">{purchase.supplier?.supplierName}</p>
                                </div>
                                <span className="pill font-mono">{formatCurrency(purchase.totalCost)}</span>
                            </div>
                            <div className="text-sm text-slate-600 flex items-center justify-between">
                                <span className="text-xs">{new Date(purchase.createdAt).toLocaleDateString()}</span>
                                <select
                                    value={purchase.status}
                                    onChange={(e) => handleStatusChange(purchase._id, e.target.value)}
                                    className="px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200 bg-white"
                                >
                                    <option value="pending">Pending</option>
                                    <option value="received">Received</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100 text-xs">
                                <button
                                    type="button"
                                    onClick={() => handleViewPurchase(purchase)}
                                    title="View Purchase"
                                    className="p-1.5 rounded-md border border-slate-200 text-slate-700"
                                >
                                    {ActionIcons.eye}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleEditPurchase(purchase)}
                                    title="Edit Purchase"
                                    className="p-1.5 rounded-md border border-teal-200 text-teal-700"
                                >
                                    {ActionIcons.edit}
                                </button>
                                {purchase.status !== 'received' && (
                                    <button
                                        type="button"
                                        onClick={() => handleDeletePurchase(purchase)}
                                        title="Delete Purchase"
                                        className="p-1.5 rounded-md border border-rose-200 text-rose-600"
                                    >
                                        {ActionIcons.trash}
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

            {selectedPurchase && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="surface-card max-w-3xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="field-label">Purchase Details</p>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${
                                            selectedPurchase.status === 'received'
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : selectedPurchase.status === 'cancelled'
                                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                        }`}
                                    >
                                        {selectedPurchase.status}
                                    </span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${
                                            selectedPurchase.paymentStatus === 'paid'
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : selectedPurchase.paymentStatus === 'partial'
                                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                        }`}
                                    >
                                        {selectedPurchase.paymentStatus || 'unpaid'}
                                    </span>
                                </div>
                                <h3 className="section-title font-mono text-xl text-slate-900 mt-1">
                                    {selectedPurchase.purchaseNumber}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Supplier: <span className="font-semibold text-slate-700">{selectedPurchase.supplier?.supplierName || 'N/A'}</span>
                                    {selectedPurchase.supplier?.phone ? ` • Ph: ${selectedPurchase.supplier.phone}` : ''}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {editMode ? (
                                    <button type="button" onClick={handleSavePurchase} className="btn-primary text-xs">
                                        Save Changes
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => handleEditPurchase(selectedPurchase)}
                                        className="btn-secondary text-xs"
                                    >
                                        Edit
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedPurchase(null)
                                        setEditMode(false)
                                    }}
                                    className="btn-secondary text-xs"
                                >
                                    Close
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="field-label">Status</p>
                                {editMode ? (
                                    <select
                                        value={purchaseDraft.status}
                                        onChange={(e) =>
                                            setPurchaseDraft((prev) => ({ ...prev, status: e.target.value }))
                                        }
                                        className="input-field mt-1.5"
                                    >
                                        <option value="pending">Pending</option>
                                        <option value="received">Received</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>
                                ) : (
                                    <p className="mt-1 text-sm font-bold text-slate-900 capitalize">
                                        {selectedPurchase.status}
                                    </p>
                                )}
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="field-label">Total Cost</p>
                                <p className="mt-1 font-mono text-sm font-bold text-teal-700">
                                    {formatCurrency(selectedPurchase.totalCost)}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="field-label">Payment Due</p>
                                {(() => {
                                    const due = Math.max(0, Number(selectedPurchase.totalCost || 0) - Number(selectedPurchase.amountPaid || 0))
                                    return (
                                        <p className={`mt-1 font-mono text-sm font-bold ${due > 0 && selectedPurchase.status !== 'cancelled' ? 'text-rose-700' : 'text-emerald-700'}`}>
                                            {selectedPurchase.status === 'cancelled' ? 'Cancelled' : due > 0 ? formatCurrency(due) : 'Fully Paid'}
                                        </p>
                                    )
                                })()}
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="field-label">Order Date</p>
                                <p className="mt-1 text-sm font-semibold text-slate-900">
                                    {new Date(selectedPurchase.createdAt).toLocaleDateString()}
                                </p>
                            </div>
                        </div>

                        <div>
                            <h4 className="section-title text-base text-slate-900 mb-2">Items</h4>
                            <div className="border border-slate-200 rounded-xl overflow-hidden">
                                <div className="max-h-72 overflow-y-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                            <tr>
                                                <th className="text-left py-2.5 px-3">Medicine</th>
                                                <th className="text-left py-2.5 px-3">Batch</th>
                                                <th className="text-right py-2.5 px-3">Qty</th>
                                                <th className="text-right py-2.5 px-3">Price</th>
                                                <th className="text-right py-2.5 px-3">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {selectedPurchase.medicines?.map((item, idx) => (
                                                <tr
                                                    key={item.medicineId?._id || item.medicineId || `${selectedPurchase._id}-${idx}`}
                                                    className="border-t border-slate-100"
                                                >
                                                    <td className="py-2.5 px-3 font-medium text-slate-800">
                                                        <div className="flex items-center gap-2">
                                                            {item.medicineId?.imageUrl && (
                                                                <img
                                                                    src={resolveMediaUrl(item.medicineId.imageUrl)}
                                                                    alt={item.medicineName}
                                                                    className="h-7 w-7 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                                                                />
                                                            )}
                                                            <span>{item.medicineName || 'N/A'}</span>
                                                        </div>
                                                    </td>
                                                    <td className="py-2.5 px-3 font-mono text-xs">{item.batchNumber || '-'}</td>
                                                    <td className="py-2.5 px-3 text-right font-mono">
                                                        {item.quantity}
                                                        {Number(item.freeQuantity || 0) > 0 && (
                                                            <span className="block text-[10px] text-emerald-700 font-semibold">
                                                                +{item.freeQuantity} free
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono">
                                                        {formatCurrency(item.price)}
                                                        {Number(item.gstRate || 0) > 0 && (
                                                            <span className="block text-[10px] text-slate-400">
                                                                GST {item.gstRate}%
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono font-semibold">
                                                        {formatCurrency(item.subtotal)}
                                                    </td>
                                                </tr>
                                            ))}
                                            {selectedPurchase.medicines?.length === 0 && (
                                                <tr>
                                                    <td colSpan="5" className="py-6 text-center text-slate-500">
                                                        No items recorded.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {editMode ? (
                            <div className="space-y-3">
                                <div>
                                    <label className="field-label mb-1">Notes</label>
                                    <textarea
                                        value={purchaseDraft.notes}
                                        onChange={(e) =>
                                            setPurchaseDraft((prev) => ({ ...prev, notes: e.target.value }))
                                        }
                                        className="input-field min-h-[80px]"
                                        placeholder="Add internal notes..."
                                    />
                                </div>
                                <ImageUploadField
                                    label="Supplier Bill / Challan Scan"
                                    hint="Attach or replace supplier bill photo (PNG/JPG/WEBP • max 3MB)"
                                    folder="purchases"
                                    compact
                                    value={purchaseDraft.invoiceImageUrl}
                                    onChange={(url) =>
                                        setPurchaseDraft((prev) => ({ ...prev, invoiceImageUrl: url }))
                                    }
                                />
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {selectedPurchase.invoiceImageUrl && (
                                    <div className="border border-teal-200 bg-teal-50/40 rounded-xl p-3 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img
                                                src={resolveMediaUrl(selectedPurchase.invoiceImageUrl)}
                                                alt="Supplier Bill"
                                                className="h-12 w-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <p className="field-label text-teal-800">Attached Supplier Bill / Challan</p>
                                                <p className="text-xs text-slate-600 truncate">
                                                    {selectedPurchase.purchaseNumber}
                                                </p>
                                            </div>
                                        </div>
                                        <a
                                            href={resolveMediaUrl(selectedPurchase.invoiceImageUrl)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn-secondary text-xs shrink-0"
                                        >
                                            View Full
                                        </a>
                                    </div>
                                )}
                                {selectedPurchase.notes && (
                                    <div className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3">
                                        <strong>Notes:</strong> {selectedPurchase.notes}
                                    </div>
                                )}
                                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <p className="field-label">Supplier Payment</p>
                                            <p className="text-xs text-slate-600 mt-0.5">
                                                Paid: <span className="font-mono font-semibold text-emerald-700">{formatCurrency(selectedPurchase.amountPaid || 0)}</span>
                                                {' • '}
                                                Due: <span className="font-mono font-semibold text-rose-700">{formatCurrency(Math.max(0, Number(selectedPurchase.totalCost || 0) - Number(selectedPurchase.amountPaid || 0)))}</span>
                                            </p>
                                        </div>
                                        {selectedPurchase.status !== 'cancelled' && (selectedPurchase.paymentStatus || 'unpaid') !== 'paid' && (
                                            <button
                                                type="button"
                                                onClick={() => openPaymentModal(selectedPurchase)}
                                                className="btn-success text-xs"
                                            >
                                                Record Payment
                                            </button>
                                        )}
                                    </div>
                                    {Array.isArray(selectedPurchase.paymentHistory) && selectedPurchase.paymentHistory.length > 0 && (
                                        <div className="border-t border-slate-100 pt-2 space-y-1 text-xs text-slate-600">
                                            {selectedPurchase.paymentHistory.map((p, idx) => (
                                                <div key={p._id || idx} className="flex items-center justify-between gap-2">
                                                    <span>
                                                        {new Date(p.paidAt).toLocaleDateString()} • <span className="uppercase font-semibold">{p.method}</span>
                                                        {p.reference ? ` (${p.reference})` : ''}
                                                    </span>
                                                    <span className="font-mono font-semibold text-slate-800">{formatCurrency(p.amount)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                                    {selectedPurchase.status === 'pending' && (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await handleStatusChange(selectedPurchase._id, 'received')
                                                setSelectedPurchase((prev) => (prev ? { ...prev, status: 'received' } : null))
                                            }}
                                            className="btn-primary text-xs"
                                        >
                                            Mark Received &amp; Add Stock
                                        </button>
                                    )}
                                    {selectedPurchase.status !== 'received' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const po = selectedPurchase
                                                setSelectedPurchase(null)
                                                handleDeletePurchase(po)
                                            }}
                                            className="btn-danger text-xs ml-auto"
                                        >
                                            Delete PO
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <Modal
                open={Boolean(paymentPurchase)}
                onClose={() => setPaymentPurchase(null)}
                subtitle={paymentPurchase?.supplier?.supplierName || 'Supplier Payment'}
                title={`Record Payment — ${paymentPurchase?.purchaseNumber || ''}`}
                maxWidth="max-w-md"
            >
                {paymentPurchase && (
                    <form onSubmit={handleRecordPayment} className="space-y-3.5">
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                            <div className="flex justify-between">
                                <span className="text-slate-500">PO Total</span>
                                <span className="font-mono font-semibold text-slate-800">{formatCurrency(paymentPurchase.totalCost)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Already Paid</span>
                                <span className="font-mono font-semibold text-emerald-700">{formatCurrency(paymentPurchase.amountPaid || 0)}</span>
                            </div>
                            <div className="flex justify-between border-t border-slate-200 pt-1">
                                <span className="text-slate-600 font-semibold">Remaining Due</span>
                                <span className="font-mono font-bold text-rose-700">
                                    {formatCurrency(Math.max(0, Number(paymentPurchase.totalCost || 0) - Number(paymentPurchase.amountPaid || 0)))}
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <div>
                                <label className="field-label mb-1">Amount *</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    required
                                    value={paymentForm.amount}
                                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, amount: e.target.value }))}
                                    className="input-field font-mono"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Method</label>
                                <select
                                    value={paymentForm.method}
                                    onChange={(e) => setPaymentForm((prev) => ({ ...prev, method: e.target.value }))}
                                    className="input-field"
                                >
                                    <option value="bank">Bank Transfer / NEFT</option>
                                    <option value="upi">UPI</option>
                                    <option value="cash">Cash</option>
                                    <option value="cheque">Cheque</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="field-label mb-1">Reference / UTR / Cheque #</label>
                            <input
                                type="text"
                                value={paymentForm.reference}
                                onChange={(e) => setPaymentForm((prev) => ({ ...prev, reference: e.target.value }))}
                                className="input-field font-mono"
                                placeholder="Optional transaction reference"
                            />
                        </div>

                        <div>
                            <label className="field-label mb-1">Note</label>
                            <input
                                type="text"
                                value={paymentForm.note}
                                onChange={(e) => setPaymentForm((prev) => ({ ...prev, note: e.target.value }))}
                                className="input-field"
                                placeholder="Optional note"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button type="button" onClick={() => setPaymentPurchase(null)} className="btn-secondary">
                                Cancel
                            </button>
                            <button type="submit" disabled={recordingPayment} className="btn-primary">
                                {recordingPayment ? 'Saving...' : 'Save Payment'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            <Modal
                open={showBillImportModal}
                onClose={() => setShowBillImportModal(false)}
                subtitle="Marg-Style 1-Click Distributor Bill Upload"
                title="Import Supplier Bill (CSV)"
                maxWidth="max-w-lg"
            >
                <form onSubmit={handleBillCSVImport} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                        <span className="text-slate-600">
                            Expiry Date: <span className="font-mono font-semibold">YYYY-MM-DD</span>. Includes Free Qty &amp; GST.
                        </span>
                        <button
                            type="button"
                            onClick={handleDownloadSampleBillCSV}
                            className="text-teal-700 font-semibold hover:underline shrink-0"
                        >
                            Sample Bill CSV
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="field-label mb-1">Supplier *</label>
                            <select
                                value={billImportSupplier}
                                onChange={(e) => setBillImportSupplier(e.target.value)}
                                className="input-field"
                                required
                            >
                                <option value="">Select Supplier</option>
                                {suppliers.map((sup) => (
                                    <option key={sup._id} value={sup._id}>
                                        {sup.supplierName}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="field-label mb-1">Stock Action</label>
                            <select
                                value={billImportStatus}
                                onChange={(e) => setBillImportStatus(e.target.value)}
                                className="input-field"
                            >
                                <option value="received">Receive &amp; Add Stock Now</option>
                                <option value="pending">Save as Pending PO</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="field-label mb-1.5">Select Supplier Bill CSV *</label>
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleBillCSVChange}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer"
                        />
                        {billImportFileName && (
                            <p className="text-xs text-slate-500 mt-1.5">
                                Loaded <span className="font-semibold">{billImportFileName}</span> —{' '}
                                <span className="font-mono font-semibold text-teal-700">{billImportRows.length}</span> valid items ready
                            </p>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={() => setShowBillImportModal(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={billImporting || billImportRows.length === 0 || !billImportSupplier}
                            className="btn-primary"
                        >
                            {billImporting ? 'Importing...' : `Import ${billImportRows.length || ''} Items`}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={showReorderModal}
                onClose={() => setShowReorderModal(false)}
                subtitle="Low Stock & Fast-Moving Replenishment Grouped by Supplier"
                title="Smart Reorder PO Generator"
                maxWidth="max-w-3xl"
            >
                {reorderLoading ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                        Analyzing stock levels and 30-day sales velocity...
                    </div>
                ) : reorderGroups.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                        <p className="text-sm font-semibold text-emerald-700">All medicines are well stocked!</p>
                        <p className="text-xs text-slate-500">
                            No low-stock or fast-depleting items need reordering right now.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
                        {reorderGroups.map((group) => (
                            <div key={group.supplierId} className="rounded-xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
                                    <div>
                                        <p className="text-sm font-bold text-slate-900">{group.supplierName}</p>
                                        <p className="text-[11px] text-slate-500">
                                            {group.items.length} items • Est. Cost:{' '}
                                            <strong className="font-mono text-slate-800">
                                                {formatCurrency(group.estimatedCost)}
                                            </strong>
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={generatingSupplierId === group.supplierId}
                                        onClick={() => handleGenerateReorderPO(group)}
                                        className="btn-primary text-xs"
                                    >
                                        {generatingSupplierId === group.supplierId
                                            ? 'Creating PO...'
                                            : 'Generate PO (1-Click)'}
                                    </button>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs">
                                        <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400">
                                            <tr>
                                                <th className="text-left py-1.5 px-3">Medicine</th>
                                                <th className="text-right py-1.5 px-2">Stock</th>
                                                <th className="text-right py-1.5 px-2">30d Sold</th>
                                                <th className="text-right py-1.5 px-2">Unit Cost</th>
                                                <th className="text-right py-1.5 px-3">Order Qty</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {group.items.map((it) => (
                                                <tr key={it.medicineId} className="border-b border-slate-100 last:border-b-0">
                                                    <td className="py-1.5 px-3 font-medium text-slate-800">
                                                        {it.medicineName}
                                                        {it.hasPendingPo && (
                                                            <span className="pill bg-amber-50 text-amber-700 text-[10px] ml-1.5">
                                                                PO Pending
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-mono text-rose-600 font-semibold">
                                                        {it.currentQty}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-mono text-slate-600">
                                                        {it.sold30d}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-right font-mono">
                                                        {formatCurrency(it.unitCost)}
                                                    </td>
                                                    <td className="py-1.5 px-3 text-right">
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            value={it.suggestedQty}
                                                            onChange={(e) =>
                                                                handleReorderQtyChange(
                                                                    group.supplierId,
                                                                    it.medicineId,
                                                                    e.target.value
                                                                )
                                                            }
                                                            className="input-field w-16 py-0.5 text-center font-mono text-xs inline-block"
                                                        />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Modal>
        </div>
    )
}
