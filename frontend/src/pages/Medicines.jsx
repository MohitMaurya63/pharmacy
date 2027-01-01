import React, { useState, useEffect } from 'react'
import * as XLSX from 'xlsx'
import { useSearchParams } from 'react-router-dom'
import { medicineAPI, supplierAPI, settingsAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { exportToCSV } from '../utils/csvExport'
import { printBarcodeSheet } from '../utils/barcodePrint'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import ImageUploadField from '../components/common/ImageUploadField'
import MedicinePackIcon from '../components/common/MedicinePackIcon'
import { TableSkeleton } from '../components/common/Skeleton'

export default function Medicines() {
    const { user } = useAuth()
    const { settings, updateSettings } = useSettings()
    const { toast, confirm } = useUI()
    const [searchParams, setSearchParams] = useSearchParams()
    const isAdmin = user?.role === 'admin'
    const labTestsEnabled = Boolean(settings?.labTestsEnabled)

    const initialForm = {
        itemType: 'medicine',
        sampleType: 'Blood',
        normalRange: '',
        turnaroundTime: 'Same Day',
        name: '',
        category: '',
        batchNumber: '',
        price: '',
        purchasePrice: '',
        wholesalePrice: '',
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
        compositions: [{ saltName: '', strength: '' }],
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
    const [importMode, setImportMode] = useState('add')
    const [importing, setImporting] = useState(false)
    const [importResult, setImportResult] = useState(null)
    const [showLabPresets, setShowLabPresets] = useState(false)
    const [presetRows, setPresetRows] = useState([])
    const [addingPresets, setAddingPresets] = useState(false)
    const [showNewPresetForm, setShowNewPresetForm] = useState(false)
    const [newPreset, setNewPreset] = useState({
        name: '',
        category: 'Health Packages',
        sampleType: 'Blood',
        turnaroundTime: 'Same Day',
        normalRange: '',
        description: '',
        price: '',
        isCombo: true,
    })
    const [formData, setFormData] = useState(initialForm)
    const [showBulkImagesModal, setShowBulkImagesModal] = useState(false)
    const [bulkImagesText, setBulkImagesText] = useState('')
    const [bulkImagesLoading, setBulkImagesLoading] = useState(false)
    const [bulkImagesResult, setBulkImagesResult] = useState(null)
    const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '')
    const [itemTypeFilter, setItemTypeFilter] = useState('')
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
    }, [searchTerm, itemTypeFilter, categoryFilter, supplierFilter, stockFilter, page, limit])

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
            const params = { page, limit, itemType: 'medicine' }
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
    const urlSearch = searchParams.get('search') || ''
    useEffect(() => {
        if (urlFilter !== stockFilter) {
            setStockFilter(urlFilter)
            setPage(1)
        }
    }, [urlFilter])
    useEffect(() => {
        if (urlSearch !== searchTerm) {
            setSearchTerm(urlSearch)
            setPage(1)
        }
    }, [urlSearch])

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

    const openLabPresetsModal = async () => {
        try {
            const [medRes, settingsRes] = await Promise.all([
                medicineAPI.getAll({ itemType: 'service', limit: 200 }),
                Array.isArray(settings?.labTestPresets) && settings.labTestPresets.length > 0
                    ? Promise.resolve({ data: settings })
                    : settingsAPI.getSettings(),
            ])
            const existingList = Array.isArray(medRes.data?.data) ? medRes.data.data : Array.isArray(medRes.data) ? medRes.data : []
            const existingNames = new Set(existingList.map((m) => String(m.name || '').trim().toLowerCase()))
            const dbPresets = Array.isArray(settingsRes.data?.labTestPresets) ? settingsRes.data.labTestPresets : []
            setPresetRows(
                dbPresets.map((p) => {
                    const alreadyAdded = existingNames.has(String(p.name || '').trim().toLowerCase())
                    return { ...p, fee: String(p.price ?? 0), selected: !alreadyAdded, alreadyAdded }
                })
            )
            setShowNewPresetForm(false)
            setShowLabPresets(true)
        } catch {
            toast.error('Failed to load lab test presets')
        }
    }

    const handleSaveNewPresetTemplate = async (e) => {
        e.preventDefault()
        if (!newPreset.name.trim()) return
        try {
            const nextList = [
                ...(Array.isArray(settings?.labTestPresets) ? settings.labTestPresets : presetRows.map(({ fee, selected, alreadyAdded, ...rest }) => rest)),
                {
                    name: newPreset.name.trim(),
                    category: newPreset.category.trim() || 'Lab & Checkup',
                    sampleType: newPreset.sampleType,
                    turnaroundTime: newPreset.turnaroundTime,
                    normalRange: newPreset.normalRange.trim(),
                    description: newPreset.description.trim(),
                    price: Number(newPreset.price || 0),
                    isCombo: Boolean(newPreset.isCombo),
                },
            ]
            const updated = await updateSettings({ labTestPresets: nextList })
            const savedPresets = Array.isArray(updated?.labTestPresets) ? updated.labTestPresets : nextList
            const addedSet = new Set(presetRows.filter((r) => r.alreadyAdded).map((r) => r.name.toLowerCase()))
            setPresetRows(
                savedPresets.map((p) => {
                    const alreadyAdded = addedSet.has(String(p.name || '').trim().toLowerCase())
                    return { ...p, fee: String(p.price ?? 0), selected: !alreadyAdded, alreadyAdded }
                })
            )
            setNewPreset({
                name: '',
                category: 'Health Packages',
                sampleType: 'Blood',
                turnaroundTime: 'Same Day',
                normalRange: '',
                description: '',
                price: '',
                isCombo: true,
            })
            setShowNewPresetForm(false)
            toast.success('Preset saved to store templates')
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save preset template')
        }
    }

    const handleDeletePresetTemplate = async (presetName) => {
        try {
            const nextList = presetRows
                .filter((r) => r.name !== presetName)
                .map(({ fee, selected, alreadyAdded, ...rest }) => rest)
            await updateSettings({ labTestPresets: nextList })
            setPresetRows((prev) => prev.filter((r) => r.name !== presetName))
            toast.success('Preset template removed')
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to remove preset')
        }
    }

    const handleAddLabPresets = async () => {
        const toCreate = presetRows.filter((r) => r.selected && !r.alreadyAdded)
        if (toCreate.length === 0) {
            toast.error('Select at least one new test to add')
            return
        }
        try {
            setAddingPresets(true)
            let created = 0
            for (const row of toCreate) {
                await medicineAPI.create({
                    itemType: 'service',
                    name: row.name,
                    category: row.category,
                    sampleType: row.sampleType,
                    turnaroundTime: row.turnaroundTime,
                    normalRange: row.normalRange,
                    description: row.description || '',
                    price: Number(row.fee || row.price || 0),
                    gstRate: 0,
                })
                created += 1
            }
            toast.success(`Added ${created} lab test${created > 1 ? 's' : ''} to catalog`)
            setShowLabPresets(false)
            fetchMedicines()
            fetchCategories()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add lab test presets')
        } finally {
            setAddingPresets(false)
        }
    }

    const [showNewRackInput, setShowNewRackInput] = useState(false)
    const [newRackName, setNewRackName] = useState('')
    const [showNewSaltInput, setShowNewSaltInput] = useState(false)
    const [newSaltName, setNewSaltName] = useState('')

    const rackOptions = React.useMemo(() => {
        const base = Array.isArray(settings?.rackLocations) ? settings.rackLocations : []
        const fromMeds = medicines.map((m) => String(m.rackLocation || '').trim()).filter(Boolean)
        return Array.from(new Set([...base, ...fromMeds])).sort()
    }, [settings?.rackLocations, medicines])

    const saltOptions = React.useMemo(() => {
        const base = Array.isArray(settings?.saltCatalog) ? settings.saltCatalog : []
        const fromMeds = medicines.flatMap((m) =>
            Array.isArray(m.compositions) && m.compositions.length > 0
                ? m.compositions.map((c) => String(c.saltName || '').trim())
                : []
        ).filter(Boolean)
        return Array.from(new Set([...base, ...fromMeds])).sort()
    }, [settings?.saltCatalog, medicines])

    const parseSaltToCompositions = (med) => {
        if (Array.isArray(med?.compositions) && med.compositions.length > 0) {
            return med.compositions.map((c) => ({
                saltName: c.saltName || '',
                strength: c.strength || '',
            }))
        }
        const raw = String(med?.genericSalt || '').trim()
        if (!raw) return [{ saltName: '', strength: '' }]
        return raw.split('+').map((part) => {
            const p = part.trim()
            const match = p.match(/^(.+?)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%|w\/w|w\/v).*)$/i)
            if (match) {
                return { saltName: match[1].trim(), strength: match[2].trim() }
            }
            return { saltName: p, strength: '' }
        })
    }

    const handleAddRackMaster = async () => {
        const trimmed = newRackName.trim()
        if (!trimmed) return
        const nextList = Array.from(new Set([...rackOptions, trimmed]))
        try {
            await updateSettings({ rackLocations: nextList })
            setFormData((prev) => ({ ...prev, rackLocation: trimmed }))
            setNewRackName('')
            setShowNewRackInput(false)
            toast.success(`Rack "${trimmed}" added to master`)
        } catch {
            toast.error('Failed to add rack to master')
        }
    }

    const handleAddSaltMaster = async () => {
        const trimmed = newSaltName.trim()
        if (!trimmed) return
        const nextList = Array.from(new Set([...saltOptions, trimmed]))
        try {
            await updateSettings({ saltCatalog: nextList })
            setNewSaltName('')
            setShowNewSaltInput(false)
            toast.success(`Salt "${trimmed}" added to master`)
        } catch {
            toast.error('Failed to add salt to master')
        }
    }

    const handleEditMedicine = (med) => {
        setModalError('')
        setFormData({
            _id: med._id,
            itemType: med.itemType || 'medicine',
            sampleType: med.sampleType || 'Blood',
            normalRange: med.normalRange || '',
            turnaroundTime: med.turnaroundTime || 'Same Day',
            name: med.name || '',
            category: med.category || '',
            batchNumber: med.batchNumber || '',
            price: med.price !== undefined ? String(med.price) : '',
            purchasePrice: med.purchasePrice !== undefined ? String(med.purchasePrice) : '',
            wholesalePrice: med.wholesalePrice !== undefined ? String(med.wholesalePrice) : '',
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
            compositions: parseSaltToCompositions(med),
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
            let parsedRows = []
            if (/\.(xlsx|xls)$/i.test(file.name)) {
                const buf = await file.arrayBuffer()
                const wb = XLSX.read(buf, { type: 'array' })
                const firstSheet = wb.SheetNames[0]
                if (firstSheet) {
                    const sheetRows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, raw: false })
                    parsedRows = sheetRows
                        .map((row) => (Array.isArray(row) ? row.map((c) => String(c ?? '').trim()) : []))
                        .filter((row) => row.some((c) => c.length > 0))
                }
            } else {
                const text = await file.text()
                const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
                parsedRows = lines.map((line) => parseCSVLine(line))
            }
            if (parsedRows.length < 2) {
                toast.error('File must include a header row and at least one medicine row')
                setImportRows([])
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
            const headers = parsedRows[0].map((h) => String(h || '').toLowerCase().replace(/[^a-z0-9]/g, ''))
            const mapped = parsedRows.slice(1).map((cols) => {
                const get = (...keys) => {
                    for (const key of keys) {
                        const idx = headers.indexOf(key)
                        if (idx !== -1 && cols[idx] !== undefined) return cols[idx]
                    }
                    return ''
                }
                return {
                    name: get('name', 'medicinename', 'itemname', 'productname', 'product', 'particulars', 'item'),
                    genericSalt: get('genericsalt', 'salt', 'composition', 'generic'),
                    category: get('category', 'group', 'itemgroup') || 'General',
                    batchNumber: get('batchnumber', 'batch', 'batchno'),
                    supplier: get('supplier', 'suppliername', 'party', 'partyname'),
                    manufacturer: get('manufacturer', 'mfg', 'company', 'comp', 'mfgname'),
                    scheduleType: get('schedule', 'scheduletype') || 'OTC',
                    hsnCode: get('hsncode', 'hsn'),
                    rackLocation: get('rack', 'racklocation', 'rackno', 'shelf', 'location'),
                    purchasePrice: get('purchaseprice', 'purchaserate', 'prate', 'purrate', 'netrate', 'cost'),
                    price: get('sellingprice', 'srate', 'salerate', 'price', 'rate'),
                    mrp: get('mrp'),
                    quantity: get('quantity', 'qty', 'stock', 'clstock', 'closingstock', 'balqty', 'balance'),
                    reorderLevel: get('reorderlevel', 'reorder', 'minqty'),
                    gstRate: get('gst', 'gstrate', 'gstpercent', 'igst', 'tax', 'taxpercent'),
                    expiryDate: normalizeExpiry(get('expirydate', 'expdate', 'expirydt', 'expiry', 'exp')),
                    barcode: get('barcode', 'bar', 'ean'),
                    description: get('description', 'notes', 'pack', 'packing'),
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
                mode: importMode,
            })
            setImportResult(data)
            if (data.importedCount > 0) {
                toast.success(
                    importMode === 'sync'
                        ? `Synced stock for ${data.importedCount} medicines`
                        : `Imported ${data.importedCount} medicines`
                )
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
                                    setBulkImagesText('')
                                    setBulkImagesResult(null)
                                    setShowBulkImagesModal(true)
                                }}
                                className="btn-secondary inline-flex items-center gap-1.5"
                                title="Bulk update medicine images via CSV"
                            >
                                {ActionIcons.upload}
                                <span>Bulk Images</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setImportRows([])
                                    setImportFileName('')
                                    setImportResult(null)
                                    setImportSupplierId(suppliers[0]?._id || '')
                                    setShowImportModal(true)
                                }}
                                className="btn-secondary inline-flex items-center gap-1.5"
                            >
                                {ActionIcons.upload}
                                <span>Import CSV</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setFormData(initialForm)
                                    setModalError('')
                                    setShowForm(true)
                                }}
                                className="btn-primary inline-flex items-center gap-1.5"
                            >
                                {ActionIcons.plus}
                                <span>Add Medicine</span>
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
                eyebrow={formData.itemType === 'service' ? 'Diagnostics & Checkup' : 'Inventory'}
                title={
                    formData._id
                        ? formData.itemType === 'service'
                            ? 'Edit Lab Test / Checkup'
                            : 'Edit Medicine'
                        : formData.itemType === 'service'
                          ? 'Add Lab Test / Checkup'
                          : 'Add Medicine'
                }
            >
                {modalError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                        {modalError}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-2.5">
                    {labTestsEnabled && (
                        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1">
                            <button
                                type="button"
                                onClick={() =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        itemType: 'medicine',
                                        gstRate: prev._id ? prev.gstRate : String(settings?.defaultGSTRate ?? 18),
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                    formData.itemType !== 'service'
                                        ? 'bg-white text-teal-800 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Medicine (Stocked Batch)
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        itemType: 'service',
                                        category: prev.category || 'Lab & Checkup',
                                        gstRate: prev._id ? prev.gstRate : '0',
                                    }))
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                    formData.itemType === 'service'
                                        ? 'bg-white text-sky-800 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Lab Test / Checkup (No Stock / No Expiry)
                            </button>
                        </div>
                    )}
                    <datalist id="medicine-category-options">
                        {categories.map((cat) => (
                            <option key={cat} value={cat} />
                        ))}
                    </datalist>

                    {formData.itemType === 'service' ? (
                        <div className="rounded-xl border border-sky-200 bg-sky-50/30 p-3 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <p className="field-label text-sky-800">Diagnostic Test / Checkup Details</p>
                                <span className="text-[11px] text-slate-500">No batch, expiry or stock required</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                <div className="sm:col-span-2">
                                    <label className="field-label mb-1">Test / Checkup Name *</label>
                                    <input
                                        type="text"
                                        name="name"
                                        placeholder="e.g. BP Checkup, Thyroid Profile (T3/T4/TSH), Urine Routine"
                                        value={formData.name}
                                        onChange={handleChange}
                                        className="input-field"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Category *</label>
                                    <input
                                        type="text"
                                        name="category"
                                        list="medicine-category-options"
                                        placeholder="e.g. Lab & Checkup"
                                        value={formData.category}
                                        onChange={handleChange}
                                        className="input-field"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Sample / Checkup Type</label>
                                    <select
                                        name="sampleType"
                                        value={formData.sampleType}
                                        onChange={handleChange}
                                        className="input-field"
                                    >
                                        <option value="Blood">Blood Sample</option>
                                        <option value="Urine">Urine Sample</option>
                                        <option value="Vitals">BP / Vitals Check</option>
                                        <option value="Swab">Swab / Culture</option>
                                        <option value="Other">Other Service</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="field-label mb-1">Test Fee (Selling Price) *</label>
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
                                    <label className="field-label mb-1">Lab Partner Cost (Optional)</label>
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
                                    <label className="field-label mb-1">GST Rate % (Default 0%)</label>
                                    <input
                                        type="number"
                                        name="gstRate"
                                        placeholder="0"
                                        value={formData.gstRate}
                                        onChange={handleChange}
                                        className="input-field font-mono"
                                        min="0"
                                        max="100"
                                        step="0.01"
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Report Time</label>
                                    <select
                                        name="turnaroundTime"
                                        value={formData.turnaroundTime}
                                        onChange={handleChange}
                                        className="input-field"
                                    >
                                        <option value="Instant">Instant (2–5 mins)</option>
                                        <option value="Same Day">Same Day</option>
                                        <option value="24 Hours">24 Hours</option>
                                        <option value="48 Hours">48 Hours</option>
                                    </select>
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="field-label mb-1">Normal Reference Range</label>
                                    <input
                                        type="text"
                                        name="normalRange"
                                        placeholder="e.g. 120/80 mmHg or TSH: 0.4–4.0 mIU/L"
                                        value={formData.normalRange}
                                        onChange={handleChange}
                                        className="input-field"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="field-label mb-1">Preparation / Notes</label>
                                    <input
                                        type="text"
                                        name="description"
                                        placeholder="e.g. Fasting 8–10 hrs required"
                                        value={formData.description}
                                        onChange={handleChange}
                                        className="input-field"
                                    />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>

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
                                    hint="Upload or paste image URL"
                                    folder="medicines"
                                    compact
                                    enableUrlFetch
                                    searchQuery={formData.name}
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
                            <div className="sm:col-span-2 lg:col-span-6 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="field-label">Generic Salt / Composition (Multi-line)</label>
                                    <div className="flex items-center gap-2">
                                        {showNewSaltInput ? (
                                            <div className="flex items-center gap-1">
                                                <input
                                                    type="text"
                                                    placeholder="New salt name"
                                                    value={newSaltName}
                                                    onChange={(e) => setNewSaltName(e.target.value)}
                                                    className="input-field py-0.5 text-xs w-32"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={handleAddSaltMaster}
                                                    className="text-[11px] font-semibold text-teal-700 hover:underline"
                                                >
                                                    Save
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowNewSaltInput(false)}
                                                    className="text-[11px] text-slate-400 hover:text-slate-600"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setShowNewSaltInput(true)}
                                                className="text-[11px] font-semibold text-slate-600 hover:text-teal-700"
                                            >
                                                + New Salt Master
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    compositions: [...(prev.compositions || []), { saltName: '', strength: '' }],
                                                }))
                                            }
                                            className="text-[11px] font-semibold text-teal-700 hover:underline"
                                        >
                                            + Add Line
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    {(formData.compositions || [{ saltName: '', strength: '' }]).map((comp, idx) => (
                                        <div key={idx} className="flex items-center gap-1.5">
                                            <select
                                                value={comp.saltName}
                                                onChange={(e) => {
                                                    const val = e.target.value
                                                    setFormData((prev) => {
                                                        const next = (prev.compositions || []).map((c, i) =>
                                                            i === idx ? { ...c, saltName: val } : c
                                                        )
                                                        return {
                                                            ...prev,
                                                            compositions: next,
                                                            genericSalt: next
                                                                .filter((c) => c.saltName)
                                                                .map((c) => (c.strength ? `${c.saltName} ${c.strength}` : c.saltName))
                                                                .join(' + '),
                                                        }
                                                    })
                                                }}
                                                className="input-field flex-1"
                                            >
                                                <option value="">Select Composition / Salt</option>
                                                {comp.saltName && !saltOptions.includes(comp.saltName) && (
                                                    <option value={comp.saltName}>{comp.saltName}</option>
                                                )}
                                                {saltOptions.map((s) => (
                                                    <option key={s} value={s}>
                                                        {s}
                                                    </option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                placeholder="Strength (e.g. 500mg)"
                                                value={comp.strength}
                                                onChange={(e) => {
                                                    const val = e.target.value
                                                    setFormData((prev) => {
                                                        const next = (prev.compositions || []).map((c, i) =>
                                                            i === idx ? { ...c, strength: val } : c
                                                        )
                                                        return {
                                                            ...prev,
                                                            compositions: next,
                                                            genericSalt: next
                                                                .filter((c) => c.saltName)
                                                                .map((c) => (c.strength ? `${c.saltName} ${c.strength}` : c.saltName))
                                                                .join(' + '),
                                                        }
                                                    })
                                                }}
                                                className="input-field w-36 font-mono"
                                            />
                                            {(formData.compositions || []).length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setFormData((prev) => {
                                                            const next = (prev.compositions || []).filter((_, i) => i !== idx)
                                                            return {
                                                                ...prev,
                                                                compositions: next,
                                                                genericSalt: next
                                                                    .filter((c) => c.saltName)
                                                                    .map((c) => (c.strength ? `${c.saltName} ${c.strength}` : c.saltName))
                                                                    .join(' + '),
                                                            }
                                                        })
                                                    }
                                                    className="text-rose-500 hover:text-rose-700 font-bold text-xs px-1"
                                                    title="Remove line"
                                                >
                                                    ×
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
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
                                <label className="field-label mb-1">
                                    Batch Number {Number(formData.quantity || 0) > 0 ? '*' : '(Optional if Qty 0)'}
                                </label>
                                <input
                                    type="text"
                                    name="batchNumber"
                                    placeholder="e.g. B-1042"
                                    value={formData.batchNumber}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    required={Number(formData.quantity || 0) > 0}
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">
                                    Expiry Date {Number(formData.quantity || 0) > 0 ? '*' : '(Optional if Qty 0)'}
                                </label>
                                <input
                                    type="date"
                                    name="expiryDate"
                                    value={formData.expiryDate}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                    required={Number(formData.quantity || 0) > 0}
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
                            {settings?.wholesaleEnabled && (
                                <div>
                                    <label className="field-label mb-1">Supply / PTR Rate</label>
                                    <input
                                        type="number"
                                        name="wholesalePrice"
                                        placeholder="0.00"
                                        value={formData.wholesalePrice}
                                        onChange={handleChange}
                                        className="input-field font-mono"
                                        min="0"
                                        step="0.01"
                                    />
                                </div>
                            )}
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
                                <div className="flex items-center justify-between mb-1">
                                    <label className="field-label">Rack / Shelf</label>
                                    {!showNewRackInput ? (
                                        <button
                                            type="button"
                                            onClick={() => setShowNewRackInput(true)}
                                            className="text-[10px] font-semibold text-teal-700 hover:underline"
                                        >
                                            + Add Rack
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setShowNewRackInput(false)}
                                            className="text-[10px] text-slate-400 hover:text-slate-600"
                                        >
                                            Cancel
                                        </button>
                                    )}
                                </div>
                                {showNewRackInput ? (
                                    <div className="flex items-center gap-1">
                                        <input
                                            type="text"
                                            placeholder="e.g. A-12"
                                            value={newRackName}
                                            onChange={(e) => setNewRackName(e.target.value)}
                                            className="input-field flex-1"
                                        />
                                        <button
                                            type="button"
                                            onClick={handleAddRackMaster}
                                            className="btn-primary py-1 px-2.5 text-xs"
                                        >
                                            Save
                                        </button>
                                    </div>
                                ) : (
                                    <select
                                        name="rackLocation"
                                        value={formData.rackLocation}
                                        onChange={handleChange}
                                        className="input-field"
                                    >
                                        <option value="">-- Select Rack / Shelf --</option>
                                        {formData.rackLocation && !rackOptions.includes(formData.rackLocation) && (
                                            <option value={formData.rackLocation}>{formData.rackLocation}</option>
                                        )}
                                        {rackOptions.map((rack) => (
                                            <option key={rack} value={rack}>
                                                {rack}
                                            </option>
                                        ))}
                                    </select>
                                )}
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
                        </>
                    )}

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={closeForm} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting
                                ? 'Saving...'
                                : formData._id
                                  ? formData.itemType === 'service'
                                      ? 'Update Lab Test'
                                      : 'Update Medicine'
                                  : formData.itemType === 'service'
                                    ? 'Save Lab Test'
                                    : 'Save Medicine'}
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
                    {(searchTerm || itemTypeFilter || categoryFilter || supplierFilter || stockFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchTerm('')
                                setItemTypeFilter('')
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
                        <div className="hidden lg:block overflow-x-auto max-h-[68vh]">
                            <table className="w-full">
                                <thead className="table-head-sticky">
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
                                                                className="h-9 w-9 rounded-lg border border-slate-200 bg-slate-50/80 flex items-center justify-center shrink-0 mt-0.5"
                                                                title={med.packType || med.category}
                                                            >
                                                                <MedicinePackIcon
                                                                    name={med.name}
                                                                    category={med.category}
                                                                    packType={med.packType}
                                                                    itemType={med.itemType}
                                                                    className="h-6 w-6"
                                                                />
                                                            </span>
                                                        )}
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span>{med.name}</span>
                                                                {med.itemType === 'service' && (
                                                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                                                        Lab Test
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {med.itemType === 'service' && (med.sampleType || med.turnaroundTime) && (
                                                                <div className="text-[11px] font-normal text-slate-500">
                                                                    {[med.sampleType && `Sample: ${med.sampleType}`, med.turnaroundTime]
                                                                        .filter(Boolean)
                                                                        .join(' • ')}
                                                                </div>
                                                            )}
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
                                                <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                                                    {med.itemType === 'service' ? 'Service' : med.batchNumber}
                                                </td>
                                                <td className="text-right py-2.5 px-3 font-mono tabular-nums text-sm whitespace-nowrap">
                                                    {formatCurrency(med.price)}
                                                </td>
                                                <td className="text-right py-2.5 px-3 whitespace-nowrap">
                                                    {med.itemType === 'service' ? (
                                                        <span
                                                            className="badge bg-sky-50 text-sky-700 border border-sky-200"
                                                            title="Service item — always available for POS billing"
                                                        >
                                                            Unlimited
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={`badge ${med.quantity <= med.reorderLevel ? 'badge-danger' : 'badge-success'
                                                                }`}
                                                        >
                                                            {med.quantity}
                                                        </span>
                                                    )}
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
                                                    {med.itemType === 'service' ? (
                                                        <span className="text-slate-400 text-xs">No Expiry</span>
                                                    ) : (
                                                        <span className={isExpiredDate(med.expiryDate) ? 'text-rose-600 font-semibold' : 'text-slate-600'}>
                                                            {new Date(med.expiryDate).toLocaleDateString()}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="text-center py-2.5 px-3 whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedMedicine(med)}
                                                            title="View Details"
                                                            aria-label="View Details"
                                                            className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                        >
                                                            {ActionIcons.eye}
                                                        </button>
                                                        {isAdmin && (
                                                            <>
                                                                {med.itemType !== 'service' && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openAdjustModal(med)}
                                                                        title="Adjust Stock"
                                                                        aria-label="Adjust Stock"
                                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-amber-200 bg-amber-50/70 text-amber-700 hover:bg-amber-100"
                                                                    >
                                                                        {ActionIcons.adjust}
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEditMedicine(med)}
                                                                    title="Edit Medicine"
                                                                    aria-label="Edit Medicine"
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                                >
                                                                    {ActionIcons.edit}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(med._id)}
                                                                    title="Delete Medicine"
                                                                    aria-label="Delete Medicine"
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                                                                >
                                                                    {ActionIcons.trash}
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
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedMedicine(med)}
                                                title="View Details"
                                                className="p-1.5 rounded-md border border-slate-200 text-slate-700"
                                            >
                                                {ActionIcons.eye}
                                            </button>
                                            {isAdmin && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditMedicine(med)}
                                                        title="Edit Medicine"
                                                        className="p-1.5 rounded-md border border-teal-200 text-teal-700"
                                                    >
                                                        {ActionIcons.edit}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(med._id)}
                                                        title="Delete Medicine"
                                                        className="p-1.5 rounded-md border border-rose-200 text-rose-600"
                                                    >
                                                        {ActionIcons.trash}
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
                                    <div className="h-14 w-14 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                                        <MedicinePackIcon
                                            name={selectedMedicine.name}
                                            category={selectedMedicine.category}
                                            packType={selectedMedicine.packType}
                                            itemType={selectedMedicine.itemType}
                                            className="h-9 w-9"
                                        />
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
                            Upload a CSV file (max 500 rows) — <strong>Marg ERP exported CSVs supported</strong>. Expiry Date accepts{' '}
                            <span className="font-mono font-semibold">YYYY-MM-DD</span>,{' '}
                            <span className="font-mono font-semibold">MM/YYYY</span>, or{' '}
                            <span className="font-mono font-semibold">MM/YY</span>.
                        </span>
                        <button
                            type="button"
                            onClick={handleDownloadSampleCSV}
                            className="text-teal-700 hover:text-teal-900 font-semibold underline shrink-0 text-left"
                        >
                            Download Sample CSV
                        </button>
                    </div>

                    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 cursor-pointer hover:border-teal-300 transition">
                        <input
                            type="checkbox"
                            checked={importMode === 'sync'}
                            onChange={(e) => {
                                setImportMode(e.target.checked ? 'sync' : 'add')
                                setImportResult(null)
                            }}
                            className="mt-0.5 accent-teal-600"
                        />
                        <span className="text-xs">
                            <span className="font-bold text-slate-800 block">
                                Quick Stock Sync Mode (Update Existing Qty &amp; MRP Only)
                            </span>
                            <span className="text-[11px] text-slate-500">
                                {importMode === 'sync'
                                    ? 'Active: Existing medicines ki quantity, MRP & price update hongi (by Name or Barcode) aur Stock Ledger mein log hongi. Naye duplicate items nahi banenge.'
                                    : 'Optional: Marg / Tally / Excel se sirf daily closing stock & MRP update karne ke liye isko ON karein (default OFF).'}
                            </span>
                        </span>
                    </label>

                    {importMode !== 'sync' && (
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
                    )}

                    <div>
                        <label className="field-label mb-1.5">Select CSV or Excel (.xlsx / .xls) File</label>
                        <input
                            type="file"
                            accept=".csv,text/csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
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

            <Modal
                open={showLabPresets && isAdmin}
                onClose={() => setShowLabPresets(false)}
                maxWidth="max-w-4xl"
                eyebrow="Diagnostics & Checkups"
                title="Quick Add Common Lab Tests & Checkups"
            >
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-sky-50/60 border border-sky-200 rounded-xl px-3 py-2">
                        <span>Dynamic store templates (stored in database). Select tests or create a new preset/combo.</span>
                        <div className="flex items-center gap-3 shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowNewPresetForm((prev) => !prev)}
                                className="text-teal-700 font-semibold hover:underline"
                            >
                                {showNewPresetForm ? 'Hide Form' : '+ New Preset / Combo'}
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setPresetRows((prev) =>
                                        prev.map((r) => (r.alreadyAdded ? r : { ...r, selected: true }))
                                    )
                                }
                                className="text-sky-700 font-semibold hover:underline"
                            >
                                Select All
                            </button>
                            <button
                                type="button"
                                onClick={() => setPresetRows((prev) => prev.map((r) => ({ ...r, selected: false })))}
                                className="text-slate-600 font-semibold hover:underline"
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    {showNewPresetForm && (
                        <form onSubmit={handleSaveNewPresetTemplate} className="border border-teal-200 bg-teal-50/30 rounded-xl p-3 space-y-2 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                <input
                                    type="text"
                                    placeholder="Test / Combo Name *"
                                    value={newPreset.name}
                                    onChange={(e) => setNewPreset((p) => ({ ...p, name: e.target.value }))}
                                    className="input-field sm:col-span-2"
                                    required
                                />
                                <input
                                    type="text"
                                    placeholder="Category (e.g. Health Packages)"
                                    value={newPreset.category}
                                    onChange={(e) => setNewPreset((p) => ({ ...p, category: e.target.value }))}
                                    className="input-field"
                                />
                                <input
                                    type="number"
                                    min="0"
                                    placeholder="Fee (INR) *"
                                    value={newPreset.price}
                                    onChange={(e) => setNewPreset((p) => ({ ...p, price: e.target.value }))}
                                    className="input-field font-mono"
                                    required
                                />
                                <select
                                    value={newPreset.sampleType}
                                    onChange={(e) => setNewPreset((p) => ({ ...p, sampleType: e.target.value }))}
                                    className="input-field"
                                >
                                    <option value="Blood">Blood Sample</option>
                                    <option value="Urine">Urine Sample</option>
                                    <option value="Vitals">BP / Vitals Check</option>
                                    <option value="Other">Other</option>
                                </select>
                                <select
                                    value={newPreset.turnaroundTime}
                                    onChange={(e) => setNewPreset((p) => ({ ...p, turnaroundTime: e.target.value }))}
                                    className="input-field"
                                >
                                    <option value="Instant">Instant</option>
                                    <option value="Same Day">Same Day</option>
                                    <option value="24 Hours">24 Hours</option>
                                </select>
                                <input
                                    type="text"
                                    placeholder="Included tests / Normal range"
                                    value={newPreset.normalRange}
                                    onChange={(e) => setNewPreset((p) => ({ ...p, normalRange: e.target.value }))}
                                    className="input-field sm:col-span-2"
                                />
                            </div>
                            <div className="flex items-center justify-between">
                                <label className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                                    <input
                                        type="checkbox"
                                        checked={newPreset.isCombo}
                                        onChange={(e) => setNewPreset((p) => ({ ...p, isCombo: e.target.checked }))}
                                        className="accent-teal-600"
                                    />
                                    Mark as Combo Health Package
                                </label>
                                <button type="submit" className="btn-primary py-1 px-3 text-xs">
                                    Save Template
                                </button>
                            </div>
                        </form>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[55vh] overflow-y-auto pr-1">
                        {presetRows.map((row, idx) => (
                            <label
                                key={row.name}
                                className={`flex items-center justify-between gap-2 border rounded-xl p-2.5 text-xs transition ${
                                    row.alreadyAdded
                                        ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                                        : row.selected
                                          ? 'bg-sky-50/40 border-sky-300 cursor-pointer'
                                          : 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
                                }`}
                            >
                                <div className="flex items-start gap-2 min-w-0">
                                    <input
                                        type="checkbox"
                                        disabled={row.alreadyAdded}
                                        checked={row.selected}
                                        onChange={(e) => {
                                            const checked = e.target.checked
                                            setPresetRows((prev) =>
                                                prev.map((item, i) => (i === idx ? { ...item, selected: checked } : item))
                                            )
                                        }}
                                        className="mt-0.5 accent-sky-600"
                                    />
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-900 truncate">{row.name}</p>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            {row.sampleType} • {row.turnaroundTime}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {row.alreadyAdded ? (
                                        <span className="pill bg-slate-200 text-slate-600 text-[10px]">Added</span>
                                    ) : (
                                        <input
                                            type="number"
                                            min="0"
                                            value={row.fee}
                                            onClick={(e) => e.stopPropagation()}
                                            onChange={(e) => {
                                                const val = e.target.value
                                                setPresetRows((prev) =>
                                                    prev.map((item, i) => (i === idx ? { ...item, fee: val } : item))
                                                )
                                            }}
                                            className="input-field w-20 py-1 px-2 text-right font-mono text-xs"
                                        />
                                    )}
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault()
                                            e.stopPropagation()
                                            handleDeletePresetTemplate(row.name)
                                        }}
                                        title="Remove template"
                                        className="text-slate-400 hover:text-rose-600 px-1 text-xs font-bold"
                                    >
                                        ×
                                    </button>
                                </div>
                            </label>
                        ))}
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={() => setShowLabPresets(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={addingPresets || presetRows.filter((r) => r.selected && !r.alreadyAdded).length === 0}
                            onClick={handleAddLabPresets}
                            className="btn-primary"
                        >
                            {addingPresets
                                ? 'Adding...'
                                : `Add ${presetRows.filter((r) => r.selected && !r.alreadyAdded).length} Selected Tests`}
                        </button>
                    </div>
                </div>
            </Modal>

            <Modal
                open={showBulkImagesModal}
                onClose={() => setShowBulkImagesModal(false)}
                title="Bulk Update Medicine Images (CSV)"
                size="lg"
            >
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600">
                            Paste lines or upload a CSV in <code className="font-mono bg-slate-100 px-1 rounded">Medicine Name, Image URL</code> format.
                        </p>
                        <button
                            type="button"
                            onClick={async () => {
                                try {
                                    const { data } = await medicineAPI.getAll({ limit: 500 })
                                    const raw = Array.isArray(data) ? data : data?.data || data?.medicines || []
                                    const list = raw
                                        .filter((m) => m.itemType !== 'service')
                                        .sort((a, b) => Number(Boolean(a.imageUrl)) - Number(Boolean(b.imageUrl)))
                                    const lines = [
                                        'Medicine Name,Image URL',
                                        ...list.map((m) => `"${String(m.name || '').replace(/"/g, '""')}","${m.imageUrl || ''}"`),
                                    ]
                                    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
                                    const url = URL.createObjectURL(blob)
                                    const a = document.createElement('a')
                                    a.href = url
                                    a.download = 'medicine-images-template.csv'
                                    document.body.appendChild(a)
                                    a.click()
                                    a.remove()
                                    URL.revokeObjectURL(url)
                                    toast.success(`Downloaded template with ${list.length} exact medicine names!`)
                                } catch {
                                    toast.error('Failed to export medicine template')
                                }
                            }}
                            className="btn-secondary py-1 px-2.5 text-[11px] text-teal-800 border-teal-200"
                        >
                            Download Template CSV
                        </button>
                    </div>
                    <input
                        type="file"
                        accept=".csv,text/csv,text/plain"
                        onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const reader = new FileReader()
                            reader.onload = () => setBulkImagesText(String(reader.result || ''))
                            reader.readAsText(file)
                            e.target.value = ''
                        }}
                        className="text-xs text-slate-600"
                    />
                    <textarea
                        rows={7}
                        placeholder={'Dolo 650 Tablet, https://example.com/dolo650.jpg\nPan-D Capsule, https://example.com/pand.jpg'}
                        value={bulkImagesText}
                        onChange={(e) => setBulkImagesText(e.target.value)}
                        className="input-field font-mono text-xs"
                    />
                    {bulkImagesResult && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                            Updated <strong>{bulkImagesResult.updated}</strong> medicines.
                            {bulkImagesResult.notFound?.length > 0 && (
                                <span className="text-amber-700 ml-1">
                                    ({bulkImagesResult.notFound.length} not matched: {bulkImagesResult.notFound.slice(0, 4).join(', ')})
                                </span>
                            )}
                        </div>
                    )}
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            disabled={bulkImagesLoading || !bulkImagesText.trim()}
                            onClick={async () => {
                                const lines = bulkImagesText
                                    .split(/\r?\n/)
                                    .map((l) => l.trim())
                                    .filter(Boolean)
                                const rows = lines
                                    .map((line) => {
                                        const idx = line.indexOf(',')
                                        if (idx === -1) return null
                                        return {
                                            name: line.slice(0, idx).replace(/^["']|["']$/g, '').trim(),
                                            imageUrl: line.slice(idx + 1).replace(/^["']|["']$/g, '').trim(),
                                        }
                                    })
                                    .filter((r) => r && r.name && r.imageUrl && !/^name$/i.test(r.name))
                                try {
                                    setBulkImagesLoading(true)
                                    const { data } = await medicineAPI.bulkUpdateImages(rows)
                                    setBulkImagesResult(data)
                                    toast.success(`Updated ${data.updated} medicine images!`)
                                    fetchMedicines()
                                } catch (err) {
                                    toast.error(err.response?.data?.message || 'Bulk image update failed')
                                } finally {
                                    setBulkImagesLoading(false)
                                }
                            }}
                            className="btn-primary"
                        >
                            {bulkImagesLoading ? 'Updating...' : 'Update Images'}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
