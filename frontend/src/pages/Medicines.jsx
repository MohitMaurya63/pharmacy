import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { medicineAPI, supplierAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { exportToCSV } from '../utils/csvExport'
import { printBarcodeSheet } from '../utils/barcodePrint'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ImageUploadField from '../components/common/ImageUploadField'
import { TableSkeleton } from '../components/common/Skeleton'

export default function Medicines() {
    const { user } = useAuth()
    const { settings } = useSettings()
    const { toast, confirm } = useUI()
    const [searchParams, setSearchParams] = useSearchParams()
    const isAdmin = user?.role === 'admin'

    const initialForm = {
        name: '',
        category: '',
        batchNumber: '',
        price: '',
        purchasePrice: '',
        mrp: '',
        quantity: '',
        expiryDate: '',
        supplier: '',
        reorderLevel: String(settings?.defaultReorderLevel ?? 10),
        gstRate: String(settings?.defaultGSTRate ?? 18),
        barcode: '',
        hsnCode: '',
        rackLocation: '',
        manufacturer: '',
        genericSalt: '',
        scheduleType: 'OTC',
        packType: 'Strip',
        unitsPerPack: '1',
        allowLooseSale: false,
        imageUrl: '',
        description: '',
    }

    const [medicines, setMedicines] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [categories, setCategories] = useState([])
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState(null)
    const [modalError, setModalError] = useState('')
    const [showForm, setShowForm] = useState(false)
    const [selectedMedicine, setSelectedMedicine] = useState(null)
    const [adjustMed, setAdjustMed] = useState(null)
    const [adjustForm, setAdjustForm] = useState({ type: 'damage', quantity: '1', reason: '' })
    const [adjustments, setAdjustments] = useState([])
    const [loadingAdjustments, setLoadingAdjustments] = useState(false)
    const [barcodeMed, setBarcodeMed] = useState(null)
    const [labelCount, setLabelCount] = useState(12)
    const [showImportModal, setShowImportModal] = useState(false)
    const [importRows, setImportRows] = useState([])
    const [importFileName, setImportFileName] = useState('')
    const [importSupplierId, setImportSupplierId] = useState('')
    const [importing, setImporting] = useState(false)
    const [importResult, setImportResult] = useState(null)
    const [formData, setFormData] = useState(initialForm)
    const [searchTerm, setSearchTerm] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('')
    const [supplierFilter, setSupplierFilter] = useState('')
    const [stockFilter, setStockFilter] = useState(searchParams.get('filter') || '')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [summary, setSummary] = useState({
        totalMedicines: 0,
        totalStockUnits: 0,
        totalInventoryValue: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        expiringCount: 0,
        expiredCount: 0,
        expiryAlertDays: settings?.expiryAlertDays || 30,
    })

    const formatDateInput = (value) => {
        if (!value) return ''
        const date = new Date(value)
        if (Number.isNaN(date.getTime())) return ''
        return date.toISOString().split('T')[0]
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchMedicines()
        }, 200)
        return () => clearTimeout(timer)
    }, [searchTerm, categoryFilter, supplierFilter, stockFilter, page, limit])

    useEffect(() => {
        fetchSuppliers()
        fetchCategories()
    }, [])

    const fetchSuppliers = async () => {
        try {
            const response = await supplierAPI.getAll()
            setSuppliers(response.data || [])
        } catch (err) {
            console.error('Failed to load suppliers')
        }
    }

    const fetchCategories = async () => {
        try {
            const response = await medicineAPI.getCategories()
            setCategories(response.data || [])
        } catch (err) {
            console.error('Failed to load categories')
        }
    }

    const fetchMedicines = async () => {
        try {
            setLoading(true)
            const params = { page, limit }
            if (searchTerm.trim()) params.search = searchTerm.trim()
            if (categoryFilter) params.category = categoryFilter
            if (supplierFilter) params.supplier = supplierFilter
            if (stockFilter === 'lowStock') params.lowStock = 'true'
            if (stockFilter === 'expiring') params.expiring = 'true'
            if (stockFilter === 'expired') params.expired = 'true'

            const response = await medicineAPI.getAll(params)
            setMedicines(response.data?.data || [])
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
            if (response.data?.summary) {
                setSummary(response.data.summary)
            }
            setError(null)
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load medicines')
        } finally {
            setLoading(false)
        }
    }

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const urlFilter = searchParams.get('filter') || ''
    useEffect(() => {
        if (urlFilter !== stockFilter) {
            setStockFilter(urlFilter)
            setPage(1)
        }
    }, [urlFilter])

    const handleFilterChange = (val) => {
        setStockFilter(val)
        setPage(1)
        if (val) {
            setSearchParams({ filter: val })
        } else {
            setSearchParams({})
        }
    }

    const closeForm = () => {
        setShowForm(false)
        setFormData(initialForm)
        setModalError('')
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError(null)
        setModalError('')
        try {
            setSubmitting(true)
            const isEdit = Boolean(formData._id)
            if (isEdit) {
                await medicineAPI.update(formData._id, formData)
            } else {
                await medicineAPI.create(formData)
            }
            closeForm()
            toast.success(isEdit ? 'Medicine updated' : 'Medicine added')
            fetchMedicines()
            fetchCategories()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to save medicine'
            setModalError(msg)
            toast.error(msg)
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (id) => {
        const ok = await confirm({
            title: 'Delete Medicine',
            message: 'Are you sure you want to delete this medicine? This cannot be undone.',
            confirmLabel: 'Delete',
            tone: 'danger',
        })
        if (!ok) return
        try {
            await medicineAPI.delete(id)
            toast.success('Medicine deleted')
            if (medicines.length === 1 && page > 1) {
                setPage((prev) => prev - 1)
            } else {
                fetchMedicines()
            }
            fetchCategories()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to delete medicine'
            setError(msg)
            toast.error(msg)
        }
    }

    const handleEditMedicine = (med) => {
        setModalError('')
        setFormData({
            _id: med._id,
            name: med.name || '',
            category: med.category || '',
            batchNumber: med.batchNumber || '',
            price: med.price !== undefined ? String(med.price) : '',
            purchasePrice: med.purchasePrice !== undefined ? String(med.purchasePrice) : '',
            mrp: med.mrp !== undefined ? String(med.mrp) : '',
            quantity: med.quantity !== undefined ? String(med.quantity) : '',
            expiryDate: formatDateInput(med.expiryDate),
            supplier: med.supplier?._id || med.supplier || '',
            reorderLevel: med.reorderLevel !== undefined ? String(med.reorderLevel) : '10',
            gstRate: med.gstRate !== undefined ? String(med.gstRate) : String(settings?.defaultGSTRate ?? 18),
            barcode: med.barcode || '',
            hsnCode: med.hsnCode || '',
            rackLocation: med.rackLocation || '',
            manufacturer: med.manufacturer || '',
            genericSalt: med.genericSalt || '',
            scheduleType: med.scheduleType || 'OTC',
            packType: med.packType || 'Strip',
            unitsPerPack: med.unitsPerPack !== undefined ? String(med.unitsPerPack) : '1',
            allowLooseSale: Boolean(med.allowLooseSale),
            imageUrl: med.imageUrl || '',
            description: med.description || '',
        })
        setShowForm(true)
    }

    const isExpiredDate = (dateStr) => {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        return new Date(dateStr) < today
    }

    const openAdjustModal = async (med) => {
        setAdjustMed(med)
        setAdjustForm({ type: 'damage', quantity: '1', reason: '' })
        setAdjustments([])
        try {
            setLoadingAdjustments(true)
            const { data } = await medicineAPI.getAdjustments(med._id)
            setAdjustments(Array.isArray(data) ? data : [])
        } catch (err) {
            setAdjustments([])
        } finally {
            setLoadingAdjustments(false)
        }
    }

    const handleAdjustSubmit = async (e) => {
        e.preventDefault()
        if (!adjustMed) return
        try {
            setSubmitting(true)
            const { data } = await medicineAPI.adjustStock(adjustMed._id, {
                type: adjustForm.type,
                quantity: Number(adjustForm.quantity),
                reason: adjustForm.reason,
            })
            toast.success(`Stock updated for ${adjustMed.name} (New Qty: ${data.medicine.quantity})`)
            setAdjustMed(data.medicine)
            setAdjustForm({ type: 'damage', quantity: '1', reason: '' })
            setAdjustments((prev) => [data.adjustment, ...prev])
            if (selectedMedicine?._id === data.medicine._id) {
                setSelectedMedicine(data.medicine)
            }
            fetchMedicines()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to adjust stock')
        } finally {
            setSubmitting(false)
        }
    }

    const handleExportInventory = async () => {
        try {
            const params = {}
            if (searchTerm.trim()) params.search = searchTerm.trim()
            if (categoryFilter) params.category = categoryFilter
            if (supplierFilter) params.supplier = supplierFilter
            if (stockFilter) params.filter = stockFilter

            const response = await medicineAPI.getAll(params)
            const rows = Array.isArray(response.data) ? response.data : response.data?.data || []
            if (rows.length === 0) {
                toast.warning('No medicines to export')
                return
            }

            exportToCSV(
                `medicines-inventory-${new Date().toISOString().split('T')[0]}.csv`,
                ['Name', 'Generic Salt', 'Category', 'Batch Number', 'Supplier', 'Manufacturer', 'Schedule', 'HSN Code', 'Rack', 'Purchase Price', 'Selling Price', 'MRP', 'Quantity', 'Reorder Level', 'GST %', 'Expiry Date', 'Barcode'],
                rows.map((m) => [
                    m.name,
                    m.genericSalt || '',
                    m.category,
                    m.batchNumber,
                    m.supplier?.supplierName || '',
                    m.manufacturer || '',
                    m.scheduleType || 'OTC',
                    m.hsnCode || '',
                    m.rackLocation || '',
                    m.purchasePrice || 0,
                    m.price,
                    m.mrp || m.price,
                    m.quantity,
                    m.reorderLevel,
                    m.gstRate,
                    m.expiryDate ? new Date(m.expiryDate).toLocaleDateString() : '',
                    m.barcode || '',
                ])
            )
            toast.success(`Exported ${rows.length} medicines to CSV`)
        } catch (err) {
            toast.error('Failed to export inventory CSV')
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

    const handleDownloadSampleCSV = () => {
        const defaultSuppName = suppliers[0]?.supplierName || 'MedLife Pharma Distributors'
        exportToCSV(
            'medicines-import-sample.csv',
            ['Name', 'Generic Salt', 'Category', 'Batch Number', 'Supplier', 'Manufacturer', 'Schedule', 'HSN Code', 'Rack', 'Purchase Price', 'Selling Price', 'MRP', 'Quantity', 'Reorder Level', 'GST %', 'Expiry Date', 'Barcode'],
            [
                ['Dolo 650mg Tablet', 'Paracetamol IP 650mg', 'Pain & Fever', 'DL650-26A', defaultSuppName, 'Micro Labs', 'OTC', '30049099', 'A-01', 22, 34, 34, 100, 20, 12, '2027-12-31', ''],
                ['Augmentin 625 Duo', 'Amoxycillin 500mg + Clavulanic Acid 125mg', 'Antibiotics', 'AUG625-26B', defaultSuppName, 'GSK', 'H', '30041030', 'B-04', 145, 205, 223, 50, 15, 12, '2027-10-15', ''],
            ]
        )
    }

    const handleImportFileChange = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        setImportResult(null)
        setImportFileName(file.name)
        try {
            const text = await file.text()
            const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
            if (lines.length < 2) {
                toast.error('CSV must include a header row and at least one medicine row')
                setImportRows([])
                return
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
                    name: get('name', 'medicinename'),
                    genericSalt: get('genericsalt', 'salt', 'composition'),
                    category: get('category'),
                    batchNumber: get('batchnumber', 'batch', 'batchno'),
                    supplier: get('supplier', 'suppliername'),
                    manufacturer: get('manufacturer', 'mfg'),
                    scheduleType: get('schedule', 'scheduletype') || 'OTC',
                    hsnCode: get('hsncode', 'hsn'),
                    rackLocation: get('rack', 'racklocation'),
                    purchasePrice: get('purchaseprice', 'purchaserate', 'cost'),
                    price: get('sellingprice', 'price', 'rate'),
                    mrp: get('mrp'),
                    quantity: get('quantity', 'qty', 'stock'),
                    reorderLevel: get('reorderlevel', 'reorder'),
                    gstRate: get('gst', 'gstrate', 'gstpercent'),
                    expiryDate: get('expirydate', 'expiry', 'exp'),
                    barcode: get('barcode'),
                    description: get('description', 'notes'),
                }
            })
            setImportRows(mapped)
        } catch {
            toast.error('Could not read CSV file')
            setImportRows([])
        }
        e.target.value = ''
    }

    const handleBulkImportSubmit = async () => {
        if (importRows.length === 0) {
            toast.error('Please select a valid CSV file first')
            return
        }
        try {
            setImporting(true)
            const { data } = await medicineAPI.bulkImport({
                items: importRows,
                defaultSupplierId: importSupplierId,
            })
            setImportResult(data)
            if (data.importedCount > 0) {
                toast.success(`Imported ${data.importedCount} medicines`)
                fetchMedicines()
                fetchCategories()
            } else {
                toast.warning('No medicines were imported; check row errors below')
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Bulk import failed')
        } finally {
            setImporting(false)
        }
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">Medicines</h1>
                    <p className="text-[11px] text-slate-500">
                        Track stock levels, pricing, barcodes, and expiry dates across your inventory.
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={handleExportInventory}
                        className="btn-secondary"
                    >
                        Export CSV
                    </button>
                    {isAdmin && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setImportRows([])
                                    setImportFileName('')
                                    setImportResult(null)
                                    setImportSupplierId(suppliers[0]?._id || '')
                                    setShowImportModal(true)
                                }}
                                className="btn-secondary"
                            >
                                Import CSV
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setFormData(initialForm)
                                    setModalError('')
                                    setShowForm(true)
                                }}
                                className="btn-primary"
                            >
                                + Add Medicine
                            </button>
                        </>
                    )}
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}

            <ModuleStatsGrid
                items={[
                    {
                        label: 'Inventory Value',
                        value: formatCurrency(summary.totalInventoryValue),
                        sub: `${summary.totalMedicines} SKUs • ${summary.totalStockUnits} units`,
                        tone: 'teal',
                        icon: StatsIcons.box,
                        active: stockFilter === '',
                        onClick: () => handleFilterChange(''),
                    },
                    {
                        label: 'Low Stock',
                        value: summary.lowStockCount,
                        sub: `${summary.outOfStockCount} out of stock`,
                        tone: 'amber',
                        icon: StatsIcons.alert,
                        active: stockFilter === 'lowStock',
                        onClick: () => handleFilterChange(stockFilter === 'lowStock' ? '' : 'lowStock'),
                    },
                    {
                        label: 'Expiring Soon',
                        value: summary.expiringCount,
                        sub: `Within ${summary.expiryAlertDays || 30} days`,
                        tone: 'sky',
                        icon: StatsIcons.clock,
                        active: stockFilter === 'expiring',
                        onClick: () => handleFilterChange(stockFilter === 'expiring' ? '' : 'expiring'),
                    },
                    {
                        label: 'Expired Stock',
                        value: summary.expiredCount,
                        sub: 'Blocked from POS billing',
                        tone: 'rose',
                        icon: StatsIcons.alert,
                        active: stockFilter === 'expired',
                        onClick: () => handleFilterChange(stockFilter === 'expired' ? '' : 'expired'),
                    },
                ]}
            />

            <Modal
                open={showForm && isAdmin}
                onClose={closeForm}
                maxWidth="max-w-5xl"
                eyebrow="Inventory"
                title={formData._id ? 'Edit Medicine' : 'Add Medicine'}
            >
                {modalError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                        {modalError}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-2.5">
                    <datalist id="medicine-category-options">
                        {categories.map((cat) => (
                            <option key={cat} value={cat} />
                        ))}
                    </datalist>

                    {/* Section 1: Identity & Pack Photo */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-2.5 space-y-2">
                        <div className="flex items-center justify-between">
                            <p className="field-label text-teal-800">1. Product Identity &amp; Compliance</p>
                            <span className="text-[11px] text-slate-400">* Required fields</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
                            <div className="sm:col-span-2 lg:col-span-4">
                                <ImageUploadField
                                    label="Medicine Pack Photo (Optional)"
                                    hint="PNG, JPG, WEBP • max 3MB"
                                    folder="medicines"
                                    compact
                                    value={formData.imageUrl}
                                    onChange={(url) => setFormData((prev) => ({ ...prev, imageUrl: url }))}
                                />
                            </div>
                            <div className="lg:col-span-3">
                                <label className="field-label mb-1">Medicine Name *</label>
                                <input
                                    type="text"
                                    name="name"
                                    placeholder="e.g. Paracetamol 500mg"
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div className="lg:col-span-2">
                                <label className="field-label mb-1">Category *</label>
                                <input
                                    type="text"
                                    name="category"
                                    list="medicine-category-options"
                                    placeholder="e.g. Pain & Fever"
                                    value={formData.category}
                                    onChange={handleChange}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div className="lg:col-span-3">
                                <label className="field-label mb-1">Supplier *</label>
                                <select
                                    name="supplier"
                                    value={formData.supplier}
                                    onChange={handleChange}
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
                            <div className="sm:col-span-2 lg:col-span-6">
                                <label className="field-label mb-1">Generic Salt / Composition</label>
                                <input
                                    type="text"
                                    name="genericSalt"
                                    placeholder="e.g. Paracetamol 500mg + Caffeine 30mg"
                                    value={formData.genericSalt}
                                    onChange={handleChange}
                                    className="input-field"
                                />
                            </div>
                            <div className="lg:col-span-3">
                                <label className="field-label mb-1">Drug Schedule</label>
                                <select
                                    name="scheduleType"
                                    value={formData.scheduleType}
                                    onChange={handleChange}
                                    className="input-field"
                                >
                                    <option value="OTC">OTC (General)</option>
                                    <option value="H">Schedule H (Rx)</option>
                                    <option value="H1">Schedule H1 (Strict Rx)</option>
                                    <option value="X">Schedule X (Narcotic)</option>
                                </select>
                            </div>
                            <div className="lg:col-span-3">
                                <label className="field-label mb-1">Manufacturer</label>
                                <input
                                    type="text"
                                    name="manufacturer"
                                    placeholder="e.g. Cipla"
                                    value={formData.manufacturer}
                                    onChange={handleChange}
                                    className="input-field"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Pricing, Stock & Batch */}
                    <div className="rounded-xl border border-slate-200 p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="field-label text-teal-800">2. Pricing, Tax, Batch &amp; Stock</p>
                            {Number(formData.price || 0) > 0 && Number(formData.purchasePrice || 0) > 0 && (
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${
                                        Number(formData.price) >= Number(formData.purchasePrice)
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                >
                                    Margin: {formatCurrency(Number(formData.price) - Number(formData.purchasePrice))} (
                                    {(((Number(formData.price) - Number(formData.purchasePrice)) / Number(formData.price)) * 100).toFixed(1)}%)
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                                <label className="field-label mb-1">Batch Number *</label>
                                <input
                                    type="text"
                                    name="batchNumber"
                                    placeholder="e.g. B-1042"
                                    value={formData.batchNumber}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Expiry Date *</label>
                                <input
                                    type="date"
                                    name="expiryDate"
                                    value={formData.expiryDate}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Quantity *</label>
                                <input
                                    type="number"
                                    name="quantity"
                                    placeholder="0"
                                    value={formData.quantity}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    min="0"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Reorder Level</label>
                                <input
                                    type="number"
                                    name="reorderLevel"
                                    placeholder="10"
                                    value={formData.reorderLevel}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    min="0"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Purchase Price</label>
                                <input
                                    type="number"
                                    name="purchasePrice"
                                    placeholder="0.00"
                                    value={formData.purchasePrice}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    min="0"
                                    step="0.01"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Selling Price *</label>
                                <input
                                    type="number"
                                    name="price"
                                    placeholder="0.00"
                                    value={formData.price}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    min="0"
                                    step="0.01"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">MRP</label>
                                <input
                                    type="number"
                                    name="mrp"
                                    placeholder="0.00"
                                    value={formData.mrp}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    min="0"
                                    step="0.01"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">GST Rate %</label>
                                <input
                                    type="number"
                                    name="gstRate"
                                    placeholder="18"
                                    value={formData.gstRate}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-slate-100">
                            <div>
                                <label className="field-label mb-1">Pack Type</label>
                                <select
                                    name="packType"
                                    value={formData.packType}
                                    onChange={handleChange}
                                    className="input-field"
                                >
                                    <option value="Strip">Strip</option>
                                    <option value="Box">Box</option>
                                    <option value="Bottle">Bottle</option>
                                    <option value="Tube">Tube</option>
                                    <option value="Vial">Vial</option>
                                    <option value="Sachet">Sachet</option>
                                    <option value="Unit">Unit</option>
                                </select>
                            </div>
                            <div>
                                <label className="field-label mb-1">Units / Pack (e.g. 10 tabs)</label>
                                <input
                                    type="number"
                                    name="unitsPerPack"
                                    min="1"
                                    step="1"
                                    value={formData.unitsPerPack}
                                    onChange={(e) => {
                                        const val = e.target.value
                                        setFormData((prev) => ({
                                            ...prev,
                                            unitsPerPack: val,
                                            allowLooseSale: Number(val || 1) > 1 ? prev.allowLooseSale : false,
                                        }))
                                    }}
                                    className="input-field font-mono"
                                />
                            </div>
                            <div className="flex items-end">
                                <label
                                    className={`w-full flex items-center gap-2 border rounded-xl px-2.5 py-1.5 text-xs cursor-pointer transition ${
                                        Number(formData.unitsPerPack || 1) > 1
                                            ? 'border-teal-200 bg-teal-50/40 hover:bg-teal-50'
                                            : 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        name="allowLooseSale"
                                        disabled={Number(formData.unitsPerPack || 1) <= 1}
                                        checked={Boolean(formData.allowLooseSale) && Number(formData.unitsPerPack || 1) > 1}
                                        onChange={handleChange}
                                        className="accent-teal-600"
                                    />
                                    <span className="min-w-0">
                                        <span className="font-semibold text-slate-800 block leading-tight">Allow Loose Sale</span>
                                        <span className="text-[10px] text-slate-500 block truncate">
                                            {Number(formData.unitsPerPack || 1) > 1 && Number(formData.price || 0) > 0
                                                ? `${formatCurrency(Number(formData.price) / Number(formData.unitsPerPack))} / unit`
                                                : 'Set Units > 1'}
                                        </span>
                                    </span>
                                </label>
                            </div>
                            <div>
                                <label className="field-label mb-1">Rack / Shelf</label>
                                <input
                                    type="text"
                                    name="rackLocation"
                                    placeholder="e.g. A-12"
                                    value={formData.rackLocation}
                                    onChange={handleChange}
                                    className="input-field"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Codes & Notes */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                            <label className="field-label mb-1">HSN Code</label>
                            <input
                                type="text"
                                name="hsnCode"
                                placeholder="e.g. 30049099"
                                value={formData.hsnCode}
                                onChange={handleChange}
                                className="input-field font-mono"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">Barcode</label>
                            <input
                                type="text"
                                name="barcode"
                                placeholder="Auto if blank"
                                value={formData.barcode}
                                onChange={handleChange}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') e.preventDefault()
                                }}
                                className="input-field font-mono"
                            />
                        </div>
                        <div className="col-span-2">
                            <label className="field-label mb-1">Description / Notes</label>
                            <input
                                type="text"
                                name="description"
                                placeholder="Optional pack size or storage notes (e.g. Strip of 15 tablets)"
                                value={formData.description}
                                onChange={handleChange}
                                className="input-field"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={closeForm} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting ? 'Saving...' : formData._id ? 'Update Medicine' : 'Save Medicine'}
                        </button>
                    </div>
                </form>
            </Modal>

            <div className="surface-card p-2.5 space-y-2">
                <div className="grid grid-cols-2 lg:flex lg:items-center gap-2">
                    <input
                        type="text"
                        placeholder="Search by name, batch, category, or barcode..."
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value)
                            setPage(1)
                        }}
                        className="input-field col-span-2 lg:flex-1"
                    />
                    <select
                        value={categoryFilter}
                        onChange={(e) => {
                            setCategoryFilter(e.target.value)
                            setPage(1)
                        }}
                        className="input-field w-full lg:w-44"
                    >
                        <option value="">All Categories</option>
                        {categories.map((cat) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>
                    <select
                        value={supplierFilter}
                        onChange={(e) => {
                            setSupplierFilter(e.target.value)
                            setPage(1)
                        }}
                        className="input-field w-full lg:w-44"
                    >
                        <option value="">All Suppliers</option>
                        {suppliers.map((sup) => (
                            <option key={sup._id} value={sup._id}>
                                {sup.supplierName}
                            </option>
                        ))}
                    </select>
                    <select
                        value={stockFilter}
                        onChange={(e) => handleFilterChange(e.target.value)}
                        className="input-field col-span-2 sm:col-span-1 lg:w-40"
                    >
                        <option value="">All Inventory</option>
                        <option value="lowStock">Low Stock</option>
                        <option value="expiring">Expiring Soon</option>
                        <option value="expired">Expired</option>
                    </select>
                    {(searchTerm || categoryFilter || supplierFilter || stockFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchTerm('')
                                setCategoryFilter('')
                                setSupplierFilter('')
                                handleFilterChange('')
                            }}
                            className="btn-secondary shrink-0"
                        >
                            Clear
                        </button>
                    )}
                    <span className="pill">{pagination.total} items</span>
                </div>

                {loading ? (
                    <TableSkeleton rows={6} cols={6} />
                ) : (
                    <>
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                        <th className="text-left py-2.5 px-3">Name</th>
                                        <th className="text-left py-2.5 px-3">Category</th>
                                        <th className="text-left py-2.5 px-3">Batch</th>
                                        <th className="text-right py-2.5 px-3">Price</th>
                                        <th className="text-right py-2.5 px-3">Qty</th>
                                        <th className="text-center py-2.5 px-3">GST %</th>
                                        <th className="text-left py-2.5 px-3">Barcode</th>
                                        <th className="text-left py-2.5 px-3">Expiry</th>
                                        <th className="text-center py-2.5 px-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {medicines.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="text-center py-8 text-sm text-slate-500">
                                                No medicines found.
                                            </td>
                                        </tr>
                                    ) : (
                                        medicines.map((med) => (
                                            <tr key={med._id} className="table-row border-b border-slate-100 last:border-b-0">
                                                <td className="py-2.5 px-3 text-sm font-semibold text-slate-800">
                                                    <div className="flex items-start gap-2.5">
                                                        {med.imageUrl ? (
                                                            <img
                                                                src={resolveMediaUrl(med.imageUrl)}
                                                                alt={med.name}
                                                                className="h-9 w-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0 mt-0.5"
                                                            />
                                                        ) : (
                                                            <span
                                                                className="h-9 w-9 rounded-lg border border-dashed border-slate-200 bg-slate-50 text-slate-300 flex items-center justify-center shrink-0 mt-0.5"
                                                                title="No photo uploaded (click Edit to upload)"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                                </svg>
                                                            </span>
                                                        )}
                                                        <div className="min-w-0">
                                                            <div>{med.name}</div>
                                                            {med.genericSalt && (
                                                                <div className="text-[11px] font-normal text-slate-500 truncate max-w-[220px]">
                                                                    {med.genericSalt}
                                                                </div>
                                                            )}
                                                            {(med.rackLocation || (med.scheduleType && med.scheduleType !== 'OTC')) && (
                                                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                                                    {med.rackLocation && (
                                                                        <span className="pill text-[10px]">Rack: {med.rackLocation}</span>
                                                                    )}
                                                                    {med.scheduleType && med.scheduleType !== 'OTC' && (
                                                                        <span className="badge badge-warning text-[10px]">
                                                                            Sch {med.scheduleType}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3 text-sm text-slate-600">{med.category}</td>
                                                <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">{med.batchNumber}</td>
                                                <td className="text-right py-2.5 px-3 font-mono tabular-nums text-sm whitespace-nowrap">
                                                    {formatCurrency(med.price)}
                                                </td>
                                                <td className="text-right py-2.5 px-3 whitespace-nowrap">
                                                    <span
                                                        className={`badge ${med.quantity <= med.reorderLevel ? 'badge-danger' : 'badge-success'
                                                            }`}
                                                    >
                                                        {med.quantity}
                                                    </span>
                                                </td>
                                                <td className="text-center py-2.5 px-3 font-mono text-sm whitespace-nowrap">
                                                    {med.gstRate ?? settings?.defaultGSTRate ?? 18}%
                                                </td>
                                                <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                                                    {med.barcode ? (
                                                        <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                                                            {med.barcode}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">-</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3 text-sm whitespace-nowrap">
                                                    <span className={isExpiredDate(med.expiryDate) ? 'text-rose-600 font-semibold' : 'text-slate-600'}>
                                                        {new Date(med.expiryDate).toLocaleDateString()}
                                                    </span>
                                                </td>
                                                <td className="text-center py-2.5 px-3 whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-3">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedMedicine(med)}
                                                            className="text-slate-600 hover:text-slate-900 text-xs font-semibold"
                                                        >
                                                            View
                                                        </button>
                                                        {isAdmin && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openAdjustModal(med)}
                                                                    className="text-amber-700 hover:text-amber-900 text-xs font-semibold"
                                                                >
                                                                    Adjust
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEditMedicine(med)}
                                                                    className="text-teal-700 hover:text-teal-900 text-xs font-semibold"
                                                                >
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(med._id)}
                                                                    className="text-rose-600 hover:text-rose-800 text-xs font-semibold"
                                                                >
                                                                    Delete
                                                                </button>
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

                        <div className="space-y-3 lg:hidden">
                            {medicines.length === 0 && (
                                <div className="text-center text-sm text-slate-500 py-8">No medicines found.</div>
                            )}
                            {medicines.map((med) => (
                                <div key={med._id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-semibold text-sm text-slate-900">{med.name}</p>
                                            <p className="font-mono text-xs text-slate-500">Batch {med.batchNumber}</p>
                                        </div>
                                        <span className="pill">{med.category}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2.5 text-sm text-slate-600">
                                        <div>
                                            <p className="text-xs text-slate-400">Price</p>
                                            <p className="font-mono font-semibold text-slate-800">{formatCurrency(med.price)}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-400">GST</p>
                                            <p className="font-mono">{med.gstRate ?? settings?.defaultGSTRate ?? 18}%</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-400">Quantity</p>
                                            <span
                                                className={`badge ${med.quantity <= med.reorderLevel ? 'badge-danger' : 'badge-success'}`}
                                            >
                                                {med.quantity}
                                            </span>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-400">Expiry</p>
                                            <p>{new Date(med.expiryDate).toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                        <span className="font-mono text-slate-500">{med.barcode || 'No barcode'}</span>
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedMedicine(med)}
                                                className="text-slate-600 hover:text-slate-900 font-semibold"
                                            >
                                                View
                                            </button>
                                            {isAdmin && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditMedicine(med)}
                                                        className="text-teal-700 hover:text-teal-900 font-semibold"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(med._id)}
                                                        className="text-rose-600 hover:text-rose-800 font-semibold"
                                                    >
                                                        Delete
                                                    </button>
                                                </>
                                            )}
                                        </div>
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
                    </>
                )}
            </div>

            {selectedMedicine && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="surface-card max-w-2xl w-full p-5 space-y-4 max-h-[92vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                                {selectedMedicine.imageUrl ? (
                                    <img
                                        src={resolveMediaUrl(selectedMedicine.imageUrl)}
                                        alt={selectedMedicine.name}
                                        className="h-14 w-14 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                                    />
                                ) : (
                                    <div className="h-14 w-14 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center font-display font-bold text-base shrink-0">
                                        Rx
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="field-label">Medicine Details</p>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                                selectedMedicine.scheduleType && selectedMedicine.scheduleType !== 'OTC'
                                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                            }`}
                                        >
                                            {selectedMedicine.scheduleType && selectedMedicine.scheduleType !== 'OTC'
                                                ? `Rx ${selectedMedicine.scheduleType}`
                                                : 'OTC'}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-semibold">
                                            {selectedMedicine.category}
                                        </span>
                                    </div>
                                    <h3 className="section-title text-xl text-slate-900 mt-0.5 truncate">
                                        {selectedMedicine.name}
                                    </h3>
                                    <p className="text-xs text-slate-500 truncate">
                                        {selectedMedicine.genericSalt || `Batch ${selectedMedicine.batchNumber}`}
                                        {selectedMedicine.supplier?.supplierName
                                            ? ` • ${selectedMedicine.supplier.supplierName}`
                                            : ''}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedMedicine(null)}
                                className="btn-secondary text-xs shrink-0"
                            >
                                Close
                            </button>
                        </div>

                        {(() => {
                            const purchasePrice = Number(selectedMedicine.purchasePrice || 0)
                            const sellingPrice = Number(selectedMedicine.price || 0)
                            const margin = sellingPrice - purchasePrice
                            const qty = Number(selectedMedicine.quantity || 0)
                            const reorder = Number(selectedMedicine.reorderLevel || 0)
                            const isLow = qty <= reorder
                            const isExp = new Date(selectedMedicine.expiryDate) < new Date()
                            return (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Selling Price</p>
                                        <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                                            {formatCurrency(sellingPrice)}
                                        </p>
                                        <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                                            MRP: {formatCurrency(selectedMedicine.mrp || sellingPrice)}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Purchase / Margin</p>
                                        <p className="font-mono text-base font-bold text-teal-700 mt-0.5">
                                            {formatCurrency(purchasePrice)}
                                        </p>
                                        <p className="text-[10px] font-mono text-emerald-700 mt-0.5">
                                            Margin: {margin >= 0 ? `+${formatCurrency(margin)}` : formatCurrency(margin)}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Current Stock</p>
                                        <p className={`font-mono text-base font-bold mt-0.5 ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                                            {qty} units
                                        </p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">
                                            Reorder at {reorder}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Expiry Date</p>
                                        <p className={`font-mono text-sm font-bold mt-0.5 ${isExp ? 'text-rose-700' : 'text-slate-900'}`}>
                                            {new Date(selectedMedicine.expiryDate).toLocaleDateString()}
                                        </p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">
                                            GST: {selectedMedicine.gstRate ?? settings?.defaultGSTRate ?? 18}%
                                        </p>
                                    </div>
                                </div>
                            )
                        })()}

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Batch Number</p>
                                <p className="font-mono font-semibold text-slate-800 mt-0.5">{selectedMedicine.batchNumber || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Rack Location</p>
                                <p className="font-semibold text-slate-800 mt-0.5">{selectedMedicine.rackLocation || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Manufacturer</p>
                                <p className="font-semibold text-slate-800 mt-0.5 truncate">{selectedMedicine.manufacturer || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">HSN Code</p>
                                <p className="font-mono font-semibold text-slate-800 mt-0.5">{selectedMedicine.hsnCode || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Barcode</p>
                                <p className="font-mono font-semibold text-slate-800 mt-0.5">{selectedMedicine.barcode || '-'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-slate-400">Stock Value</p>
                                <p className="font-mono font-semibold text-teal-700 mt-0.5">
                                    {formatCurrency(Number(selectedMedicine.quantity || 0) * Number(selectedMedicine.price || 0))}
                                </p>
                            </div>
                        </div>

                        {selectedMedicine.description && (
                            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
                                <span className="font-semibold text-slate-700">Note:</span> {selectedMedicine.description}
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => {
                                    setBarcodeMed(selectedMedicine)
                                    setLabelCount(12)
                                }}
                                className="btn-dark text-xs"
                            >
                                Print Barcodes
                            </button>
                            {isAdmin && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => openAdjustModal(selectedMedicine)}
                                        className="btn-warning text-xs"
                                    >
                                        Adjust Stock
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const med = selectedMedicine
                                            setSelectedMedicine(null)
                                            handleEdit(med)
                                        }}
                                        className="btn-primary text-xs ml-auto"
                                    >
                                        Edit Medicine
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Stock Adjustment & Audit Modal */}
            <Modal
                open={Boolean(adjustMed)}
                onClose={() => setAdjustMed(null)}
                maxWidth="max-w-xl"
                eyebrow="Inventory Audit"
                title={`Adjust Stock — ${adjustMed?.name || ''}`}
                subtitle={`Batch ${adjustMed?.batchNumber || '-'} • Current Stock: ${adjustMed?.quantity ?? 0}`}
            >
                {adjustMed && (
                    <div className="space-y-4">
                        <form onSubmit={handleAdjustSubmit} className="space-y-3 border border-slate-200 rounded-xl p-3.5 bg-slate-50/60">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="field-label mb-1">Adjustment Type</label>
                                    <select
                                        value={adjustForm.type}
                                        onChange={(e) => setAdjustForm((p) => ({ ...p, type: e.target.value }))}
                                        className="input-field"
                                    >
                                        <option value="damage">Damage / Breakage (-)</option>
                                        <option value="expired">Expired Write-off (-)</option>
                                        <option value="audit">Audit Shortfall (-)</option>
                                        <option value="restock">Manual Restock (+)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="field-label mb-1">Quantity *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={adjustForm.quantity}
                                        onChange={(e) => setAdjustForm((p) => ({ ...p, quantity: e.target.value }))}
                                        className="input-field"
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="field-label mb-1">Reason / Notes</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Broken blister pack during audit"
                                    value={adjustForm.reason}
                                    onChange={(e) => setAdjustForm((p) => ({ ...p, reason: e.target.value }))}
                                    className="input-field"
                                />
                            </div>
                            <div className="flex justify-end">
                                <button type="submit" disabled={submitting} className="btn-primary">
                                    {submitting ? 'Updating...' : 'Apply Adjustment'}
                                </button>
                            </div>
                        </form>

                        <div>
                            <p className="field-label mb-2">Recent Adjustment Log</p>
                            {loadingAdjustments ? (
                                <p className="text-xs text-slate-500 py-3">Loading history...</p>
                            ) : adjustments.length === 0 ? (
                                <p className="text-xs text-slate-500 py-3">No stock adjustments recorded yet.</p>
                            ) : (
                                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto custom-scrollbar">
                                    <table className="w-full text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                                            <tr>
                                                <th className="text-left py-2 px-2.5">Date</th>
                                                <th className="text-left py-2 px-2.5">Type</th>
                                                <th className="text-right py-2 px-2.5">Change</th>
                                                <th className="text-right py-2 px-2.5">Stock</th>
                                                <th className="text-left py-2 px-2.5">Reason</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {adjustments.map((adj) => (
                                                <tr key={adj._id} className="border-t border-slate-100">
                                                    <td className="py-2 px-2.5 text-slate-500 whitespace-nowrap">
                                                        {new Date(adj.createdAt).toLocaleDateString()}
                                                    </td>
                                                    <td className="py-2 px-2.5 capitalize font-medium text-slate-800">
                                                        {adj.type}
                                                    </td>
                                                    <td
                                                        className={`py-2 px-2.5 text-right font-mono font-semibold ${adj.delta >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                                            }`}
                                                    >
                                                        {adj.delta >= 0 ? `+${adj.delta}` : adj.delta}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                                                        {adj.previousQuantity} → {adj.newQuantity}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-slate-600">{adj.reason || '-'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

            {/* Print Barcode Labels Modal */}
            <Modal
                open={Boolean(barcodeMed)}
                onClose={() => setBarcodeMed(null)}
                maxWidth="max-w-sm"
                eyebrow="Barcode Labels"
                title={barcodeMed?.name || 'Print Barcodes'}
                subtitle={`Code: ${barcodeMed?.barcode || barcodeMed?.batchNumber || '-'}`}
            >
                {barcodeMed && (
                    <div className="space-y-4">
                        <div>
                            <label className="field-label mb-1.5">Number of Labels (1–60)</label>
                            <div className="flex flex-wrap gap-1.5 mb-2">
                                {[6, 12, 24, 30].map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setLabelCount(preset)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${Number(labelCount) === preset
                                                ? 'bg-teal-600 text-white border-teal-600'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                            }`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                            <input
                                type="number"
                                min="1"
                                max="60"
                                value={labelCount}
                                onChange={(e) => setLabelCount(Math.min(60, Math.max(1, Number(e.target.value || 1))))}
                                className="input-field font-mono"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button type="button" onClick={() => setBarcodeMed(null)} className="btn-secondary">
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    printBarcodeSheet(barcodeMed, labelCount, settings)
                                    setBarcodeMed(null)
                                }}
                                className="btn-dark"
                            >
                                Print Labels
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal
                open={showImportModal}
                onClose={() => setShowImportModal(false)}
                subtitle="Bulk Inventory Onboarding"
                title="Import Medicines from CSV"
                maxWidth="max-w-xl"
            >
                <div className="space-y-4">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <span>
                            Upload a CSV file (max 500 rows). Expiry Date should be <span className="font-mono font-semibold">YYYY-MM-DD</span>.
                        </span>
                        <button
                            type="button"
                            onClick={handleDownloadSampleCSV}
                            className="text-teal-700 hover:text-teal-900 font-semibold underline shrink-0 text-left"
                        >
                            Download Sample CSV
                        </button>
                    </div>

                    <div>
                        <label className="field-label mb-1.5">Default Supplier (used if CSV Supplier is blank)</label>
                        <select
                            value={importSupplierId}
                            onChange={(e) => setImportSupplierId(e.target.value)}
                            className="input-field"
                        >
                            <option value="">-- Match Supplier Name from CSV --</option>
                            {suppliers.map((s) => (
                                <option key={s._id} value={s._id}>
                                    {s.supplierName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="field-label mb-1.5">Select CSV File</label>
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleImportFileChange}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 border border-slate-200 rounded-xl p-1.5"
                        />
                        {importFileName && (
                            <p className="text-xs text-slate-600 mt-1.5">
                                Loaded <span className="font-semibold">{importFileName}</span> —{' '}
                                <span className="font-mono font-semibold text-teal-700">{importRows.length}</span> rows ready
                            </p>
                        )}
                    </div>

                    {importResult && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
                            <div className="flex items-center gap-4 font-semibold">
                                <span className="text-emerald-700">Imported: {importResult.importedCount}</span>
                                <span className="text-amber-700">Skipped: {importResult.skippedCount}</span>
                            </div>
                            {Array.isArray(importResult.errors) && importResult.errors.length > 0 && (
                                <div className="max-h-36 overflow-y-auto space-y-1 border-t border-slate-200 pt-2">
                                    {importResult.errors.map((errItem, idx) => (
                                        <div key={idx} className="text-rose-700">
                                            Row {errItem.row} ({errItem.name}): {errItem.message}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={() => setShowImportModal(false)} className="btn-secondary">
                            Close
                        </button>
                        <button
                            type="button"
                            disabled={importing || importRows.length === 0}
                            onClick={handleBulkImportSubmit}
                            className="btn-primary"
                        >
                            {importing ? 'Importing...' : `Import ${importRows.length || ''} Medicines`}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
