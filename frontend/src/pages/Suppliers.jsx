import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { medicineAPI, supplierAPI } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import { PageSkeleton } from '../components/common/Skeleton'
import { formatCurrency } from '../utils/format'
import { exportToCSV } from '../utils/csvExport'

export default function Suppliers() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const isAdmin = user?.role === 'admin'
    const { toast, confirm } = useUI()
    const [activeTab, setActiveTab] = useState('directory')
    const [suppliers, setSuppliers] = useState([])
    const [supplierReturns, setSupplierReturns] = useState([])
    const [loadingReturns, setLoadingReturns] = useState(false)
    const [showReturnModal, setShowReturnModal] = useState(false)
    const [returnForm, setReturnForm] = useState({
        supplierId: '',
        medicineId: '',
        quantity: '1',
        unitCost: '',
        reason: 'expired',
        notes: '',
    })
    const [supplierMedicines, setSupplierMedicines] = useState([])
    const [showImportModal, setShowImportModal] = useState(false)
    const [importRows, setImportRows] = useState([])
    const [importFileName, setImportFileName] = useState('')
    const [importing, setImporting] = useState(false)
    const [importResult, setImportResult] = useState(null)
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState(null)
    const [modalError, setModalError] = useState('')
    const [showForm, setShowForm] = useState(false)
    const [selectedSupplier, setSelectedSupplier] = useState(null)
    const [supplierDetail, setSupplierDetail] = useState(null)
    const [loadingDetail, setLoadingDetail] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const [statusFilter, setStatusFilter] = useState('')
    const [gstFilter, setGstFilter] = useState('')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [summary, setSummary] = useState({
        totalSuppliers: 0,
        activeSuppliers: 0,
        inactiveSuppliers: 0,
        gstRegistered: 0,
        totalPurchaseVolume: 0,
    })
    const [formData, setFormData] = useState({
        supplierName: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        gstNumber: '',
    })

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchSuppliers()
        }, 250)
        return () => clearTimeout(timer)
    }, [searchTerm, statusFilter, gstFilter, page, limit])

    const fetchSuppliers = async () => {
        try {
            setLoading(true)
            const params = { page, limit }
            if (searchTerm.trim()) params.search = searchTerm.trim()
            if (statusFilter) params.isActive = statusFilter
            if (gstFilter) params.hasGst = gstFilter
            const response = await supplierAPI.getAll(params)
            setSuppliers(response.data?.data || [])
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
            if (response.data?.summary) {
                setSummary(response.data.summary)
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load suppliers')
        } finally {
            setLoading(false)
        }
    }

    const fetchSupplierReturns = async () => {
        try {
            setLoadingReturns(true)
            const { data } = await supplierAPI.getReturns()
            setSupplierReturns(Array.isArray(data) ? data : [])
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load supplier returns')
        } finally {
            setLoadingReturns(false)
        }
    }

    useEffect(() => {
        if (activeTab === 'returns') {
            fetchSupplierReturns()
        }
    }, [activeTab])

    const handleOpenReturnModal = async () => {
        const defaultSupId = suppliers[0]?._id || ''
        setReturnForm({
            supplierId: defaultSupId,
            medicineId: '',
            quantity: '1',
            unitCost: '',
            reason: 'expired',
            notes: '',
        })
        setShowReturnModal(true)
        if (defaultSupId) {
            loadMedicinesForSupplier(defaultSupId)
        }
    }

    const loadMedicinesForSupplier = async (supplierId) => {
        if (!supplierId) {
            setSupplierMedicines([])
            return
        }
        try {
            const { data } = await medicineAPI.getAll({ supplier: supplierId })
            const list = (Array.isArray(data) ? data : data?.data || []).filter((m) => Number(m.quantity || 0) > 0)
            setSupplierMedicines(list)
        } catch {
            setSupplierMedicines([])
        }
    }

    const handleCreateReturn = async (e) => {
        e.preventDefault()
        if (!returnForm.supplierId || !returnForm.medicineId) {
            toast.error('Select a supplier and medicine to return')
            return
        }
        try {
            setSubmitting(true)
            await supplierAPI.createReturn({
                supplierId: returnForm.supplierId,
                reason: returnForm.reason,
                notes: returnForm.notes,
                items: [
                    {
                        medicineId: returnForm.medicineId,
                        quantity: Number(returnForm.quantity),
                        unitCost: returnForm.unitCost !== '' ? Number(returnForm.unitCost) : undefined,
                    },
                ],
            })
            toast.success('Debit Note created & stock deducted')
            setShowReturnModal(false)
            setActiveTab('returns')
            fetchSupplierReturns()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create debit note')
        } finally {
            setSubmitting(false)
        }
    }

    const handleViewSupplier = async (supplier) => {
        setSelectedSupplier(supplier)
        setSupplierDetail(null)
        try {
            setLoadingDetail(true)
            const { data } = await supplierAPI.getById(supplier._id)
            setSupplierDetail(data)
        } catch {
            setSupplierDetail(null)
        } finally {
            setLoadingDetail(false)
        }
    }

    const handleSettleReturn = async (ret) => {
        try {
            await supplierAPI.settleReturn(ret._id)
            toast.success(`${ret.debitNoteNumber} marked as settled`)
            fetchSupplierReturns()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to settle debit note')
        }
    }

    const handleDownloadReturnPDF = async (ret) => {
        try {
            const res = await supplierAPI.downloadReturnPDF(ret._id)
            const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
            const a = document.createElement('a')
            a.href = url
            a.download = `DebitNote-${ret.debitNoteNumber || ret._id}.pdf`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(url)
        } catch {
            toast.error('Failed to download Debit Note PDF')
        }
    }

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const resetForm = () => ({
        supplierName: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        gstNumber: '',
    })

    const closeForm = () => {
        setShowForm(false)
        setFormData(resetForm())
        setModalError('')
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

    const handleExportSuppliersCSV = async () => {
        try {
            const { data } = await supplierAPI.getAll({ limit: 1000 })
            const rows = Array.isArray(data) ? data : data?.data || []
            if (rows.length === 0) {
                toast.warning('No suppliers to export')
                return
            }
            exportToCSV(
                `suppliers-${new Date().toISOString().split('T')[0]}.csv`,
                ['Supplier Name', 'Phone', 'Email', 'Address', 'City', 'State', 'Pincode', 'GST Number', 'Contact Person', 'Status'],
                rows.map((s) => [
                    s.supplierName,
                    s.phone,
                    s.email || '',
                    s.address || '',
                    s.city || '',
                    s.state || '',
                    s.pincode || '',
                    s.gstNumber || '',
                    s.contactPerson || '',
                    s.isActive === false ? 'Inactive' : 'Active',
                ])
            )
            toast.success(`Exported ${rows.length} suppliers to CSV`)
        } catch {
            toast.error('Failed to export suppliers CSV')
        }
    }

    const handleDownloadSampleSupplierCSV = () => {
        exportToCSV(
            'suppliers-import-sample.csv',
            ['Supplier Name', 'Phone', 'Email', 'Address', 'City', 'State', 'Pincode', 'GST Number', 'Contact Person'],
            [
                ['MedLife Pharma Distributors', '9820112233', 'orders@medlifepharma.in', '14 Pharma Market, Andheri East', 'Mumbai', 'Maharashtra', '400069', '27AABCM1234K1Z5', 'Rajesh Sharma'],
                ['Apex MedTech Agencies', '9811223344', 'sales@apexmedtech.com', '22 Medical Plaza, Sector 18', 'Noida', 'Uttar Pradesh', '201301', '09AABCA5678L1Z2', 'Amit Verma'],
            ]
        )
    }

    const handleSupplierCSVChange = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        setImportResult(null)
        setImportFileName(file.name)
        try {
            const text = await file.text()
            const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
            if (lines.length < 2) {
                toast.error('CSV must include a header row and at least one supplier row')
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
                    supplierName: get('suppliername', 'name', 'partyname', 'company'),
                    phone: get('phone', 'mobile', 'contactno'),
                    email: get('email'),
                    address: get('address'),
                    city: get('city'),
                    state: get('state'),
                    pincode: get('pincode', 'pin', 'zip'),
                    gstNumber: get('gstnumber', 'gstin', 'gst'),
                    contactPerson: get('contactperson', 'contact'),
                }
            })
            setImportRows(mapped)
        } catch {
            toast.error('Could not read CSV file')
            setImportRows([])
        }
        e.target.value = ''
    }

    const handleSupplierBulkImport = async () => {
        if (importRows.length === 0) {
            toast.error('Please select a valid CSV file first')
            return
        }
        try {
            setImporting(true)
            const { data } = await supplierAPI.bulkImport({ items: importRows })
            setImportResult(data)
            if (data.importedCount > 0) {
                toast.success(`Imported ${data.importedCount} suppliers`)
                fetchSuppliers()
            } else {
                toast.warning('No suppliers imported; check row errors below')
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Supplier import failed')
        } finally {
            setImporting(false)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setModalError('')
        try {
            setSubmitting(true)
            const isEdit = Boolean(formData._id)
            if (isEdit) {
                await supplierAPI.update(formData._id, formData)
            } else {
                await supplierAPI.create(formData)
            }
            closeForm()
            toast.success(isEdit ? 'Supplier updated' : 'Supplier added')
            fetchSuppliers()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to save supplier'
            setModalError(msg)
            toast.error(msg)
        } finally {
            setSubmitting(false)
        }
    }

    const handleEditSupplier = (supplier) => {
        setModalError('')
        setFormData({
            _id: supplier._id,
            supplierName: supplier.supplierName || '',
            phone: supplier.phone || '',
            email: supplier.email || '',
            address: supplier.address || '',
            city: supplier.city || '',
            state: supplier.state || '',
            pincode: supplier.pincode || '',
            gstNumber: supplier.gstNumber || '',
        })
        setShowForm(true)
    }

    const handleDelete = async (id) => {
        const ok = await confirm({
            title: 'Deactivate Supplier',
            message: 'Are you sure you want to deactivate this supplier?',
            confirmLabel: 'Deactivate',
            tone: 'danger',
        })
        if (!ok) return
        try {
            await supplierAPI.delete(id)
            toast.success('Supplier deactivated')
            fetchSuppliers()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to delete supplier'
            setError(msg)
            toast.error(msg)
        }
    }

    if (loading && suppliers.length === 0) {
        return <PageSkeleton stats={4} rows={6} />
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">Suppliers</h1>
                    <p className="text-[11px] text-slate-500">
                        Maintain contact info, GST details, supply partners, and expiry debit notes.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => setActiveTab('directory')}
                            className={`px-3 py-1.5 rounded-lg transition ${
                                activeTab === 'directory'
                                    ? 'bg-white text-teal-800 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Suppliers
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('returns')}
                            className={`px-3 py-1.5 rounded-lg transition ${
                                activeTab === 'returns'
                                    ? 'bg-white text-teal-800 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Expiry Returns
                        </button>
                    </div>
                    <button type="button" onClick={handleExportSuppliersCSV} className="btn-secondary inline-flex items-center gap-1.5">
                        {ActionIcons.download}
                        <span>Export CSV</span>
                    </button>
                    {isAdmin && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setImportRows([])
                                    setImportFileName('')
                                    setImportResult(null)
                                    setShowImportModal(true)
                                }}
                                className="btn-secondary inline-flex items-center gap-1.5"
                            >
                                {ActionIcons.upload}
                                <span>Import CSV</span>
                            </button>
                            <button type="button" onClick={handleOpenReturnModal} className="btn-secondary inline-flex items-center gap-1.5">
                                {ActionIcons.return}
                                <span>Expiry Return</span>
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setFormData(resetForm())
                            setModalError('')
                            setShowForm(true)
                        }}
                        className="btn-primary shrink-0 inline-flex items-center gap-1.5"
                    >
                        {ActionIcons.plus}
                        <span>Add Supplier</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}

            {activeTab === 'directory' && (
                <>
            <ModuleStatsGrid
                items={[
                    {
                        label: 'Total Suppliers',
                        value: summary.totalSuppliers,
                        sub: `${summary.inactiveSuppliers} inactive`,
                        tone: 'slate',
                        icon: StatsIcons.truck,
                        active: !statusFilter && !gstFilter && !searchTerm,
                        actionLabel: 'All',
                        onClick: () => {
                            setStatusFilter('')
                            setGstFilter('')
                            setSearchTerm('')
                            setPage(1)
                        },
                    },
                    {
                        label: 'Active Partners',
                        value: summary.activeSuppliers,
                        sub: 'Available for purchase orders',
                        tone: 'teal',
                        icon: StatsIcons.check,
                        active: statusFilter === 'true',
                        onClick: () => {
                            setStatusFilter((prev) => (prev === 'true' ? '' : 'true'))
                            setPage(1)
                        },
                    },
                    {
                        label: 'GST Registered',
                        value: summary.gstRegistered,
                        sub: 'Verified GSTIN on file',
                        tone: 'sky',
                        icon: StatsIcons.receipt,
                        active: gstFilter === 'true',
                        onClick: () => {
                            setGstFilter((prev) => (prev === 'true' ? '' : 'true'))
                            setPage(1)
                        },
                    },
                    {
                        label: 'Purchase Volume',
                        value: formatCurrency(summary.totalPurchaseVolume),
                        sub: 'Total received stock spend',
                        tone: 'emerald',
                        icon: StatsIcons.currency,
                        actionLabel: 'View Report',
                        onClick: () => navigate('/reports?tab=suppliers'),
                    },
                ]}
            />

            <Modal
                open={showForm}
                onClose={closeForm}
                maxWidth="max-w-2xl"
                eyebrow="Supply Partners"
                title={formData._id ? 'Edit Supplier' : 'Add Supplier'}
            >
                {modalError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                        {modalError}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="field-label mb-1">Supplier Name *</label>
                            <input
                                type="text"
                                name="supplierName"
                                placeholder="e.g. MedLife Distributors"
                                value={formData.supplierName}
                                onChange={handleChange}
                                className="input-field"
                                required
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">Phone *</label>
                            <input
                                type="tel"
                                name="phone"
                                placeholder="e.g. 9876543210"
                                value={formData.phone}
                                onChange={handleChange}
                                className="input-field"
                                required
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">Email</label>
                            <input
                                type="email"
                                name="email"
                                placeholder="orders@supplier.com"
                                value={formData.email}
                                onChange={handleChange}
                                className="input-field"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">GST Number</label>
                            <input
                                type="text"
                                name="gstNumber"
                                placeholder="e.g. 27ABCDE1234F1Z5"
                                value={formData.gstNumber}
                                onChange={handleChange}
                                className="input-field"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="field-label mb-1">Address *</label>
                            <input
                                type="text"
                                name="address"
                                placeholder="Street / warehouse address"
                                value={formData.address}
                                onChange={handleChange}
                                className="input-field"
                                required
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">City</label>
                            <input
                                type="text"
                                name="city"
                                placeholder="City"
                                value={formData.city}
                                onChange={handleChange}
                                className="input-field"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="field-label mb-1">State</label>
                                <input
                                    type="text"
                                    name="state"
                                    placeholder="State"
                                    value={formData.state}
                                    onChange={handleChange}
                                    className="input-field"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Pincode</label>
                                <input
                                    type="text"
                                    name="pincode"
                                    placeholder="Pincode"
                                    value={formData.pincode}
                                    onChange={handleChange}
                                    className="input-field"
                                />
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={closeForm} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting ? 'Saving...' : formData._id ? 'Update Supplier' : 'Save Supplier'}
                        </button>
                    </div>
                </form>
            </Modal>

            <div className="surface-card p-2.5 space-y-2">
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
                    <input
                        type="text"
                        placeholder="Search name, phone, city, GST..."
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value)
                            setPage(1)
                        }}
                        className="input-field col-span-2 sm:flex-1 sm:min-w-[200px] sm:w-auto"
                    />
                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value)
                                setPage(1)
                            }}
                            className="input-field w-full sm:w-36 shrink-0"
                        >
                            <option value="">All Statuses</option>
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                        </select>
                        <select
                            value={gstFilter}
                            onChange={(e) => {
                                setGstFilter(e.target.value)
                                setPage(1)
                            }}
                            className="input-field w-full sm:w-36 shrink-0"
                        >
                            <option value="">All GST</option>
                            <option value="true">GST Registered</option>
                            <option value="false">No GST</option>
                        </select>
                        {(searchTerm || statusFilter || gstFilter) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchTerm('')
                                    setStatusFilter('')
                                    setGstFilter('')
                                    setPage(1)
                                }}
                                className="btn-secondary shrink-0"
                            >
                                Clear
                            </button>
                        )}
                </div>

                <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full">
                        <thead className="table-head-sticky">
                            <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <th className="text-left py-2.5 px-3">Name</th>
                                <th className="text-left py-2.5 px-3">Phone</th>
                                <th className="text-left py-2.5 px-3">Email</th>
                                <th className="text-left py-2.5 px-3">City</th>
                                <th className="text-left py-2.5 px-3">GST</th>
                                <th className="text-center py-2.5 px-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {suppliers.map((supplier) => (
                                <tr key={supplier._id} className="table-row border-b border-slate-100 last:border-b-0">
                                    <td className="py-2.5 px-3 text-sm font-semibold text-slate-800">
                                        {supplier.supplierName}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono text-sm whitespace-nowrap">{supplier.phone}</td>
                                    <td className="py-2.5 px-3 text-sm text-slate-600">{supplier.email || '-'}</td>
                                    <td className="py-2.5 px-3 text-sm text-slate-600">{supplier.city || '-'}</td>
                                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                                        {supplier.gstNumber || '-'}
                                    </td>
                                    <td className="text-center py-2.5 px-3 whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => handleViewSupplier(supplier)}
                                                title="View Supplier"
                                                aria-label="View Supplier"
                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                            >
                                                {ActionIcons.eye}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleEditSupplier(supplier)}
                                                title="Edit Supplier"
                                                aria-label="Edit Supplier"
                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                            >
                                                {ActionIcons.edit}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(supplier._id)}
                                                title="Delete Supplier"
                                                aria-label="Delete Supplier"
                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                                            >
                                                {ActionIcons.trash}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="space-y-3 lg:hidden">
                    {suppliers.length === 0 && (
                        <div className="text-center text-sm text-slate-500 py-8">No suppliers found.</div>
                    )}
                    {suppliers.map((supplier) => (
                        <div key={supplier._id} className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-semibold text-sm text-slate-900">{supplier.supplierName}</p>
                                    <p className="text-xs text-slate-500">{supplier.city || 'City not set'}</p>
                                </div>
                                <span className="pill font-mono">{supplier.gstNumber || 'GST N/A'}</span>
                            </div>
                            <div className="text-xs text-slate-600 space-y-1">
                                <p>Phone: <span className="font-mono">{supplier.phone}</span></p>
                                <p>Email: {supplier.email || '-'}</p>
                            </div>
                            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setSelectedSupplier(supplier)}
                                    title="View Supplier"
                                    className="p-1.5 rounded-md border border-slate-200 text-slate-700"
                                >
                                    {ActionIcons.eye}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleEditSupplier(supplier)}
                                    title="Edit Supplier"
                                    className="p-1.5 rounded-md border border-teal-200 text-teal-700"
                                >
                                    {ActionIcons.edit}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(supplier._id)}
                                    title="Delete Supplier"
                                    className="p-1.5 rounded-md border border-rose-200 text-rose-600"
                                >
                                    {ActionIcons.trash}
                                </button>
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
                </>
            )}

            {selectedSupplier && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                    <div className="surface-card max-w-2xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="field-label">Supplier Profile</p>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                            selectedSupplier.isActive !== false
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                        }`}
                                    >
                                        {selectedSupplier.isActive !== false ? 'Active' : 'Inactive'}
                                    </span>
                                    {selectedSupplier.gstNumber && (
                                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-mono text-[10px] font-semibold">
                                            GSTIN: {selectedSupplier.gstNumber}
                                        </span>
                                    )}
                                </div>
                                <h3 className="section-title text-xl text-slate-900 mt-1 truncate">
                                    {selectedSupplier.supplierName}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {[selectedSupplier.city, selectedSupplier.state, selectedSupplier.pincode]
                                        .filter(Boolean)
                                        .join(', ') || 'Location not set'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedSupplier(null)}
                                className="btn-secondary text-xs shrink-0"
                            >
                                Close
                            </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="text-[11px] text-slate-500">Total POs</p>
                                <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                                    {loadingDetail ? '—' : supplierDetail?.stats?.totalOrders ?? 0}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="text-[11px] text-slate-500">Received Spend</p>
                                <p className="font-mono text-base font-bold text-teal-700 mt-0.5">
                                    {loadingDetail ? '—' : formatCurrency(supplierDetail?.stats?.receivedSpend || 0)}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="text-[11px] text-slate-500">Pending Due</p>
                                <p
                                    className={`font-mono text-base font-bold mt-0.5 ${
                                        (supplierDetail?.stats?.pendingDue || 0) > 0
                                            ? 'text-rose-700'
                                            : 'text-emerald-700'
                                    }`}
                                >
                                    {loadingDetail ? '—' : formatCurrency(supplierDetail?.stats?.pendingDue || 0)}
                                </p>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                <p className="text-[11px] text-slate-500">Active SKUs</p>
                                <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                                    {loadingDetail ? '—' : supplierDetail?.stats?.medicinesCount ?? 0}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                            <div>
                                <p className="text-slate-400 uppercase tracking-wider text-[10px]">Phone</p>
                                <a
                                    href={`tel:${selectedSupplier.phone}`}
                                    className="font-mono font-semibold text-teal-700 hover:underline mt-0.5 inline-block"
                                >
                                    {selectedSupplier.phone || '-'}
                                </a>
                            </div>
                            <div>
                                <p className="text-slate-400 uppercase tracking-wider text-[10px]">Email</p>
                                {selectedSupplier.email ? (
                                    <a
                                        href={`mailto:${selectedSupplier.email}`}
                                        className="font-medium text-teal-700 hover:underline mt-0.5 inline-block break-all"
                                    >
                                        {selectedSupplier.email}
                                    </a>
                                ) : (
                                    <p className="font-medium text-slate-700 mt-0.5">-</p>
                                )}
                            </div>
                            <div className="sm:col-span-2">
                                <p className="text-slate-400 uppercase tracking-wider text-[10px]">Address</p>
                                <p className="font-medium text-slate-800 mt-0.5">
                                    {[selectedSupplier.address, selectedSupplier.city, selectedSupplier.state, selectedSupplier.pincode]
                                        .filter(Boolean)
                                        .join(', ') || '-'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="section-title text-sm text-slate-900">Recent Purchase Orders</h4>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedSupplier(null)
                                        navigate('/purchases')
                                    }}
                                    className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                                >
                                    View All POs →
                                </button>
                            </div>
                            <div className="border border-slate-200 rounded-xl overflow-hidden">
                                {loadingDetail ? (
                                    <p className="text-xs text-slate-400 text-center py-4">Loading purchase history...</p>
                                ) : (supplierDetail?.recentPurchases || []).length === 0 ? (
                                    <p className="text-xs text-slate-500 text-center py-4">
                                        No purchase orders recorded for this supplier yet.
                                    </p>
                                ) : (
                                    <table className="w-full text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            <tr>
                                                <th className="text-left py-2 px-3">PO #</th>
                                                <th className="text-left py-2 px-3">Date</th>
                                                <th className="text-left py-2 px-3">Status</th>
                                                <th className="text-left py-2 px-3">Payment</th>
                                                <th className="text-right py-2 px-3">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {supplierDetail.recentPurchases.map((po) => (
                                                <tr key={po._id} className="border-t border-slate-100">
                                                    <td className="py-2 px-3 font-mono font-semibold text-slate-800">
                                                        {po.purchaseNumber}
                                                    </td>
                                                    <td className="py-2 px-3 text-slate-500">
                                                        {new Date(po.createdAt).toLocaleDateString()}
                                                    </td>
                                                    <td className="py-2 px-3 capitalize text-slate-700">{po.status}</td>
                                                    <td className="py-2 px-3 capitalize">
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                                                                po.paymentStatus === 'paid'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                    : po.paymentStatus === 'partial'
                                                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                                            }`}
                                                        >
                                                            {po.paymentStatus || 'unpaid'}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                                                        {formatCurrency(po.totalCost)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>

                        {(supplierDetail?.recentReturns || []).length > 0 && (
                            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 space-y-1.5">
                                <p className="field-label text-amber-900">Recent Expiry Debit Notes</p>
                                {supplierDetail.recentReturns.map((ret) => (
                                    <div key={ret._id} className="flex items-center justify-between text-xs text-slate-700">
                                        <span>
                                            <span className="font-mono font-semibold">{ret.debitNoteNumber}</span> •{' '}
                                            <span className="capitalize">{String(ret.reason || '').replace('_', ' ')}</span> ({ret.status})
                                        </span>
                                        <span className="font-mono font-semibold text-amber-900">
                                            {formatCurrency(ret.totalAmount)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => {
                                    const sup = selectedSupplier
                                    setSelectedSupplier(null)
                                    handleEditSupplier(sup)
                                }}
                                className="btn-secondary text-xs"
                            >
                                Edit Supplier
                            </button>
                            {isAdmin && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const supId = selectedSupplier._id
                                        setSelectedSupplier(null)
                                        setReturnForm({
                                            supplierId: supId,
                                            medicineId: '',
                                            quantity: '1',
                                            unitCost: '',
                                            reason: 'expired',
                                            notes: '',
                                        })
                                        setShowReturnModal(true)
                                        loadMedicinesForSupplier(supId)
                                    }}
                                    className="btn-warning text-xs"
                                >
                                    + Expiry Return
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedSupplier(null)
                                    navigate('/purchases')
                                }}
                                className="btn-primary text-xs ml-auto"
                            >
                                New Purchase Order
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {activeTab === 'returns' && (
                <div className="surface-card overflow-hidden">
                    <div className="p-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                            <h2 className="section-title text-base text-slate-900">Supplier Expiry Returns (Debit Notes)</h2>
                            <p className="text-xs text-slate-500">
                                Track expired or damaged stock returned to wholesalers and credit settlements.
                            </p>
                        </div>
                        {isAdmin && (
                            <button type="button" onClick={handleOpenReturnModal} className="btn-primary text-xs shrink-0">
                                + Create Debit Note
                            </button>
                        )}
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="text-left py-2.5 px-3">Debit Note #</th>
                                    <th className="text-left py-2.5 px-3">Supplier</th>
                                    <th className="text-left py-2.5 px-3">Items</th>
                                    <th className="text-left py-2.5 px-3">Reason</th>
                                    <th className="text-right py-2.5 px-3">Value</th>
                                    <th className="text-left py-2.5 px-3">Status</th>
                                    <th className="text-left py-2.5 px-3">Date</th>
                                    <th className="text-center py-2.5 px-3">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loadingReturns ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-8 text-slate-500">
                                            Loading debit notes...
                                        </td>
                                    </tr>
                                ) : supplierReturns.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-8 text-slate-500">
                                            No supplier expiry returns recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    supplierReturns.map((ret) => (
                                        <tr key={ret._id} className="table-row border-b border-slate-100 last:border-b-0">
                                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                                                {ret.debitNoteNumber}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-700">
                                                {ret.supplier?.supplierName || 'N/A'}
                                            </td>
                                            <td className="py-2.5 px-3 text-xs text-slate-600">
                                                {(ret.items || [])
                                                    .map((it) => `${it.medicineName} (x${it.quantity})`)
                                                    .join(', ')}
                                            </td>
                                            <td className="py-2.5 px-3 capitalize text-xs text-slate-600">
                                                {String(ret.reason || '').replace('_', ' ')}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                                                {formatCurrency(ret.totalAmount)}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${
                                                        ret.status === 'settled'
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                                    }`}
                                                >
                                                    {ret.status}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                                                {new Date(ret.createdAt).toLocaleDateString()}
                                            </td>
                                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownloadReturnPDF(ret)}
                                                        title="Download Debit Note PDF"
                                                        aria-label="Download Debit Note PDF"
                                                        className="icon-btn border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                    >
                                                        {ActionIcons.pdf}
                                                    </button>
                                                    {isAdmin && ret.status !== 'settled' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSettleReturn(ret)}
                                                            title="Mark Settled"
                                                            aria-label="Mark Settled"
                                                            className="icon-btn border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100"
                                                        >
                                                            {ActionIcons.check}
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
                </div>
            )}

            <Modal
                open={showReturnModal}
                onClose={() => setShowReturnModal(false)}
                subtitle="Debit Note"
                title="Create Supplier Expiry Return"
                maxWidth="max-w-lg"
            >
                <form onSubmit={handleCreateReturn} className="space-y-3.5">
                    <div>
                        <label className="field-label mb-1">Supplier *</label>
                        <select
                            required
                            value={returnForm.supplierId}
                            onChange={(e) => {
                                const sid = e.target.value
                                setReturnForm((prev) => ({ ...prev, supplierId: sid, medicineId: '' }))
                                loadMedicinesForSupplier(sid)
                            }}
                            className="input-field"
                        >
                            <option value="">Select Supplier</option>
                            {suppliers.map((s) => (
                                <option key={s._id} value={s._id}>
                                    {s.supplierName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="field-label mb-1">Medicine (In Stock) *</label>
                        <select
                            required
                            value={returnForm.medicineId}
                            onChange={(e) => {
                                const med = supplierMedicines.find((m) => m._id === e.target.value)
                                setReturnForm((prev) => ({
                                    ...prev,
                                    medicineId: e.target.value,
                                    unitCost: med ? String(med.purchasePrice || med.price || 0) : '',
                                }))
                            }}
                            className="input-field"
                        >
                            <option value="">
                                {supplierMedicines.length === 0 ? 'No in-stock medicines for this supplier' : 'Select Medicine'}
                            </option>
                            {supplierMedicines.map((m) => (
                                <option key={m._id} value={m._id}>
                                    {m.name} (Batch: {m.batchNumber} • Qty: {m.quantity} • Exp: {new Date(m.expiryDate).toLocaleDateString()})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        <div>
                            <label className="field-label mb-1">Return Qty *</label>
                            <input
                                type="number"
                                min="1"
                                required
                                value={returnForm.quantity}
                                onChange={(e) => setReturnForm((prev) => ({ ...prev, quantity: e.target.value }))}
                                className="input-field font-mono"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">Unit Cost</label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={returnForm.unitCost}
                                onChange={(e) => setReturnForm((prev) => ({ ...prev, unitCost: e.target.value }))}
                                className="input-field font-mono"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1">Reason</label>
                            <select
                                value={returnForm.reason}
                                onChange={(e) => setReturnForm((prev) => ({ ...prev, reason: e.target.value }))}
                                className="input-field"
                            >
                                <option value="expired">Expired</option>
                                <option value="near_expiry">Near Expiry</option>
                                <option value="damaged">Damaged</option>
                                <option value="excess_stock">Excess Stock</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="field-label mb-1">Notes</label>
                        <input
                            type="text"
                            value={returnForm.notes}
                            onChange={(e) => setReturnForm((prev) => ({ ...prev, notes: e.target.value }))}
                            className="input-field"
                            placeholder="Optional challan / credit note reference"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={() => setShowReturnModal(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting ? 'Submitting...' : 'Create Debit Note'}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={showImportModal}
                onClose={() => setShowImportModal(false)}
                subtitle="Bulk Distributor Onboarding"
                title="Import Suppliers from CSV"
                maxWidth="max-w-lg"
            >
                <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                        <span className="text-slate-600">
                            Max 500 rows. Required: <span className="font-semibold">Supplier Name, Phone, Address</span>.
                        </span>
                        <button
                            type="button"
                            onClick={handleDownloadSampleSupplierCSV}
                            className="text-teal-700 font-semibold hover:underline shrink-0"
                        >
                            Download Sample CSV
                        </button>
                    </div>

                    <div>
                        <label className="field-label mb-1.5">Select CSV File</label>
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleSupplierCSVChange}
                            className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer"
                        />
                        {importFileName && (
                            <p className="text-xs text-slate-500 mt-1.5">
                                Loaded <span className="font-semibold">{importFileName}</span> —{' '}
                                <span className="font-mono font-semibold text-teal-700">{importRows.length}</span> rows ready
                            </p>
                        )}
                    </div>

                    {importResult && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1.5 text-xs">
                            <div className="flex items-center gap-4 font-semibold">
                                <span className="text-emerald-700">Imported: {importResult.importedCount}</span>
                                <span className="text-amber-700">Skipped: {importResult.skippedCount}</span>
                            </div>
                            {Array.isArray(importResult.errors) && importResult.errors.length > 0 && (
                                <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-rose-700 border-t border-slate-200 pt-1.5">
                                    {importResult.errors.map((errItem, idx) => (
                                        <p key={idx}>
                                            Row {errItem.row} ({errItem.name}): {errItem.message}
                                        </p>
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
                            onClick={handleSupplierBulkImport}
                            className="btn-primary"
                        >
                            {importing ? 'Importing...' : `Import ${importRows.length || ''} Suppliers`}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
