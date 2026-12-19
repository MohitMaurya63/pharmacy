import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { medicineAPI, settingsAPI, reportAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import ImageUploadField from '../components/common/ImageUploadField'
import { TableSkeleton } from '../components/common/Skeleton'
import LabTestsTab from '../components/reports/LabTestsTab'

export default function LabTests() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { settings, updateLocalSettings } = useSettings()
    const { toast, confirm } = useUI()
    const isAdmin = user?.role === 'admin'
    const labTestsEnabled = Boolean(settings?.labTestsEnabled)

    const [activeTab, setActiveTab] = useState('catalog')
    const [tests, setTests] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('')
    const [sampleFilter, setSampleFilter] = useState('')

    // Add / Edit Modal
    const initialForm = {
        name: '',
        category: 'Lab & Checkup',
        sampleType: 'Blood',
        turnaroundTime: 'Same Day',
        normalRange: '',
        price: '',
        purchasePrice: '',
        gstRate: '0',
        description: '',
        isCombo: false,
        validFrom: '',
        validTo: '',
        imageUrl: '',
    }
    const [showForm, setShowForm] = useState(false)
    const [formData, setFormData] = useState(initialForm)
    const [submitting, setSubmitting] = useState(false)
    const [modalError, setModalError] = useState('')

    // Quick Lab Presets Modal
    const [showLabPresets, setShowLabPresets] = useState(false)
    const [presetRows, setPresetRows] = useState([])
    const [addingPresets, setAddingPresets] = useState(false)
    const [showNewPresetForm, setShowNewPresetForm] = useState(false)
    const [newPreset, setNewPreset] = useState({
        name: '',
        category: 'Health Packages',
        sampleType: 'Blood + Urine',
        turnaroundTime: 'Same Day',
        normalRange: '',
        description: '',
        price: '',
        isCombo: true,
        validFrom: '',
        validTo: '',
        includedNames: [],
    })

    // Patient Readings & Reports Tab
    const [labReportData, setLabReportData] = useState(null)
    const [loadingReport, setLoadingReport] = useState(false)
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')

    const fetchTests = async () => {
        try {
            setLoading(true)
            const res = await medicineAPI.getAll({ itemType: 'service', limit: 200 })
            const list = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : []
            setTests(list)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load lab tests')
        } finally {
            setLoading(false)
        }
    }

    const fetchLabReport = async () => {
        try {
            setLoadingReport(true)
            const params = {}
            if (startDate) params.startDate = startDate
            if (endDate) params.endDate = endDate
            const res = await reportAPI.getLabTests(params)
            setLabReportData(res.data)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load lab readings')
        } finally {
            setLoadingReport(false)
        }
    }

    useEffect(() => {
        if (!labTestsEnabled) {
            setLoading(false)
            return
        }
        fetchTests()
    }, [labTestsEnabled])

    useEffect(() => {
        if (labTestsEnabled && activeTab === 'readings') {
            fetchLabReport()
        }
    }, [labTestsEnabled, activeTab, startDate, endDate])

    const categories = useMemo(() => {
        return [...new Set(tests.map((t) => t.category).filter(Boolean))].sort()
    }, [tests])

    const filteredTests = useMemo(() => {
        const q = search.trim().toLowerCase()
        return tests.filter((t) => {
            if (categoryFilter && t.category !== categoryFilter) return false
            if (sampleFilter && t.sampleType !== sampleFilter) return false
            if (!q) return true
            return (
                String(t.name || '').toLowerCase().includes(q) ||
                String(t.category || '').toLowerCase().includes(q) ||
                String(t.normalRange || '').toLowerCase().includes(q)
            )
        })
    }, [tests, search, categoryFilter, sampleFilter])

    const stats = useMemo(() => {
        const instantCount = tests.filter((t) => t.turnaroundTime === 'Instant').length
        const comboCount = tests.filter((t) => String(t.category || '').toLowerCase().includes('package') || String(t.name || '').toLowerCase().includes('combo')).length
        const sampleCount = Math.max(0, tests.length - instantCount)
        return { total: tests.length, instantCount, sampleCount, comboCount }
    }, [tests])

    const closeForm = () => {
        setShowForm(false)
        setFormData(initialForm)
        setModalError('')
    }

    const formatDateInput = (val) => {
        if (!val) return ''
        const d = new Date(val)
        return Number.isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0]
    }

    const isOfferExpired = (validTo) => {
        if (!validTo) return false
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        return new Date(validTo) < today
    }

    const handleEditTest = (test) => {
        setModalError('')
        setFormData({
            _id: test._id,
            name: test.name || '',
            category: test.category || 'Lab & Checkup',
            sampleType: test.sampleType || 'Blood',
            turnaroundTime: test.turnaroundTime || 'Same Day',
            normalRange: test.normalRange || '',
            price: test.price !== undefined ? String(test.price) : '',
            purchasePrice: test.purchasePrice !== undefined ? String(test.purchasePrice) : '',
            gstRate: test.gstRate !== undefined ? String(test.gstRate) : '0',
            description: test.description || '',
            isCombo: Boolean(test.isCombo),
            validFrom: formatDateInput(test.validFrom),
            validTo: formatDateInput(test.validTo),
            imageUrl: test.imageUrl || '',
        })
        setShowForm(true)
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setModalError('')
        try {
            setSubmitting(true)
            const payload = {
                ...formData,
                itemType: 'service',
            }
            if (formData._id) {
                await medicineAPI.update(formData._id, payload)
                toast.success('Lab test updated')
            } else {
                await medicineAPI.create(payload)
                toast.success('Lab test added')
            }
            closeForm()
            fetchTests()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to save lab test'
            setModalError(msg)
            toast.error(msg)
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (test) => {
        const ok = await confirm({
            title: 'Delete Lab Test',
            message: `Remove "${test.name}" from Lab & Checkups catalog?`,
            confirmLabel: 'Delete',
            tone: 'danger',
        })
        if (!ok) return
        try {
            await medicineAPI.delete(test._id)
            toast.success('Lab test removed')
            fetchTests()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete lab test')
        }
    }

    const openLabPresetsModal = async () => {
        try {
            const settingsRes =
                Array.isArray(settings?.labTestPresets) && settings.labTestPresets.length > 0
                    ? { data: settings }
                    : await settingsAPI.getSettings()
            const existingNames = new Set(tests.map((m) => String(m.name || '').trim().toLowerCase()))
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

    const handleSaveNewPresetTemplate = async (e, alsoAddToCatalog = false) => {
        if (e) e.preventDefault()
        if (!newPreset.name.trim()) return
        try {
            const baseList = Array.isArray(settings?.labTestPresets)
                ? settings.labTestPresets
                : presetRows.map(({ fee, selected, alreadyAdded, ...rest }) => rest)
            const templateObj = {
                name: newPreset.name.trim(),
                category: newPreset.category.trim() || 'Lab & Checkup',
                sampleType: newPreset.sampleType,
                turnaroundTime: newPreset.turnaroundTime,
                normalRange: newPreset.normalRange.trim(),
                description: newPreset.description.trim(),
                price: Number(newPreset.price || 0),
                isCombo: Boolean(newPreset.isCombo),
                validFrom: newPreset.validFrom || undefined,
                validTo: newPreset.validTo || undefined,
            }
            const nextList = [...baseList, templateObj]
            const { data: updated } = await settingsAPI.updateSettings({ labTestPresets: nextList })
            updateLocalSettings(updated)
            const savedPresets = Array.isArray(updated?.labTestPresets) ? updated.labTestPresets : nextList

            if (alsoAddToCatalog) {
                await medicineAPI.create({
                    itemType: 'service',
                    ...templateObj,
                    gstRate: 0,
                })
                await fetchTests()
            }

            const addedSet = new Set(presetRows.filter((r) => r.alreadyAdded).map((r) => r.name.toLowerCase()))
            if (alsoAddToCatalog) addedSet.add(templateObj.name.toLowerCase())

            setPresetRows(
                savedPresets.map((p) => {
                    const alreadyAdded = addedSet.has(String(p.name || '').trim().toLowerCase())
                    return { ...p, fee: String(p.price ?? 0), selected: !alreadyAdded, alreadyAdded }
                })
            )
            setNewPreset({
                name: '',
                category: 'Health Packages',
                sampleType: 'Blood + Urine',
                turnaroundTime: 'Same Day',
                normalRange: '',
                description: '',
                price: '',
                isCombo: true,
                validFrom: '',
                validTo: '',
                includedNames: [],
            })
            setShowNewPresetForm(false)
            toast.success(alsoAddToCatalog ? 'Combo/Preset saved & added to catalog!' : 'Preset saved to store templates')
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save preset template')
        }
    }

    const handleDeletePresetTemplate = async (presetName) => {
        try {
            const nextList = presetRows
                .filter((r) => r.name !== presetName)
                .map(({ fee, selected, alreadyAdded, ...rest }) => rest)
            const { data: updated } = await settingsAPI.updateSettings({ labTestPresets: nextList })
            updateLocalSettings(updated)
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
                    isCombo: Boolean(row.isCombo),
                    validFrom: row.validFrom || undefined,
                    validTo: row.validTo || undefined,
                    price: Number(row.fee || row.price || 0),
                    gstRate: 0,
                })
                created += 1
            }
            toast.success(`Added ${created} lab test${created > 1 ? 's' : ''} to catalog`)
            setShowLabPresets(false)
            fetchTests()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to add lab test presets')
        } finally {
            setAddingPresets(false)
        }
    }

    if (!labTestsEnabled) {
        return (
            <div className="page-shell">
                <div className="surface-card p-8 text-center max-w-lg mx-auto space-y-3">
                    <h1 className="text-lg font-bold text-slate-900">Lab Tests &amp; Checkups Disabled</h1>
                    <p className="text-sm text-slate-500">
                        Enable <strong>Lab Tests &amp; Checkups</strong> in Store Settings → Features to manage diagnostic tests, combo packages, and patient readings.
                    </p>
                    {isAdmin && (
                        <button type="button" onClick={() => navigate('/settings')} className="btn-primary">
                            Open Store Settings
                        </button>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div className="page-shell">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Lab &amp; Checkups</h1>
                    <p className="page-subtitle">
                        Manage BP, Sugar, Thyroid, Blood &amp; Urine tests, combo packages, and patient report readings.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('catalog')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                                activeTab === 'catalog' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                            }`}
                        >
                            Tests &amp; Packages ({tests.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('readings')}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                                activeTab === 'readings' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                            }`}
                        >
                            Patient Readings &amp; Reports
                        </button>
                    </div>
                    {isAdmin && activeTab === 'catalog' && (
                        <>
                            <button
                                type="button"
                                onClick={openLabPresetsModal}
                                className="btn-secondary text-sky-700 border-sky-200 hover:bg-sky-50"
                            >
                                Quick Lab Presets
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
                                + Add Lab Test
                            </button>
                        </>
                    )}
                </div>
            </div>

            {activeTab === 'catalog' ? (
                <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="surface-card p-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Tests</p>
                            <p className="text-2xl font-bold text-slate-900 mt-1 font-mono">{stats.total}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Available on POS billing</p>
                        </div>
                        <div className="surface-card p-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Instant Checkups</p>
                            <p className="text-2xl font-bold text-teal-700 mt-1 font-mono">{stats.instantCount}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">BP, Sugar, SpO2, Nebulization</p>
                        </div>
                        <div className="surface-card p-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Lab / Sample Tests</p>
                            <p className="text-2xl font-bold text-sky-700 mt-1 font-mono">{stats.sampleCount}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Same Day / 24h turnaround</p>
                        </div>
                        <div className="surface-card p-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Combo Packages</p>
                            <p className="text-2xl font-bold text-emerald-700 mt-1 font-mono">{stats.comboCount}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Bundled health panels</p>
                        </div>
                    </div>

                    <div className="surface-card p-3 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <input
                                type="text"
                                placeholder="Search test name, category, normal range..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="input-field flex-1 min-w-[200px]"
                            />
                            <select
                                value={categoryFilter}
                                onChange={(e) => setCategoryFilter(e.target.value)}
                                className="input-field w-full sm:w-44"
                            >
                                <option value="">All Categories</option>
                                {categories.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                            <select
                                value={sampleFilter}
                                onChange={(e) => setSampleFilter(e.target.value)}
                                className="input-field w-full sm:w-40"
                            >
                                <option value="">All Samples</option>
                                <option value="Blood">Blood</option>
                                <option value="Urine">Urine</option>
                                <option value="Blood + Urine">Blood + Urine</option>
                                <option value="Blood + Vitals">Blood + Vitals</option>
                                <option value="Multi-Sample (Combo)">Multi-Sample (Combo)</option>
                                <option value="Vitals">Vitals</option>
                                <option value="Swab">Swab</option>
                                <option value="Other">Other</option>
                            </select>
                            {(search || categoryFilter || sampleFilter) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('')
                                        setCategoryFilter('')
                                        setSampleFilter('')
                                    }}
                                    className="btn-secondary"
                                >
                                    Clear
                                </button>
                            )}
                            <span className="pill">{filteredTests.length} tests</span>
                        </div>

                        {loading ? (
                            <TableSkeleton rows={5} cols={6} />
                        ) : (
                            <>
                            <div className="lg:hidden space-y-2.5">
                                {filteredTests.length === 0 ? (
                                    <div className="text-center py-8 text-xs text-slate-500">
                                        No lab tests or checkups added yet. Click <strong>Quick Lab Presets</strong> or <strong>+ Add Lab Test</strong> to start.
                                    </div>
                                ) : (
                                    filteredTests.map((t) => (
                                        <div key={t._id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-start gap-2.5 min-w-0">
                                                    {t.imageUrl && (
                                                        <img
                                                            src={resolveMediaUrl(t.imageUrl)}
                                                            alt={t.name}
                                                            className="h-9 w-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                                                        />
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-bold text-slate-900 truncate">{t.name}</p>
                                                        <p className="text-[11px] text-slate-500">{t.category}</p>
                                                    </div>
                                                </div>
                                                <span className="font-mono text-sm font-bold text-teal-700 shrink-0">
                                                    {formatCurrency(t.price)}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                                <span className="pill bg-sky-50 text-sky-700">{t.sampleType || 'Checkup'}</span>
                                                <span className="pill bg-slate-100 text-slate-600">{t.turnaroundTime || 'Same Day'}</span>
                                                <span className="pill bg-slate-100 text-slate-600">GST {t.gstRate ?? 0}%</span>
                                                {t.isCombo && (
                                                    <span className="pill bg-emerald-50 text-emerald-700">Combo</span>
                                                )}
                                            </div>
                                            {t.normalRange && (
                                                <p className="text-[11px] text-slate-500 truncate">Ref: {t.normalRange}</p>
                                            )}
                                            {isAdmin && (
                                                <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditTest(t)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 text-xs font-semibold"
                                                    >
                                                        {ActionIcons.edit}
                                                        <span>Edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(t)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50/70 text-rose-600 text-xs font-semibold"
                                                    >
                                                        {ActionIcons.trash}
                                                        <span>Delete</span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="table-head-sticky">
                                        <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                            <th className="text-left py-2.5 px-3">Test / Checkup Name</th>
                                            <th className="text-left py-2.5 px-3">Category</th>
                                            <th className="text-left py-2.5 px-3">Sample</th>
                                            <th className="text-left py-2.5 px-3">Report Time</th>
                                            <th className="text-left py-2.5 px-3">Normal Range</th>
                                            <th className="text-right py-2.5 px-3">Fee</th>
                                            <th className="text-center py-2.5 px-3">GST %</th>
                                            {isAdmin && <th className="text-center py-2.5 px-3">Actions</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredTests.length === 0 ? (
                                            <tr>
                                                <td colSpan={isAdmin ? 8 : 7} className="text-center py-8 text-xs text-slate-500">
                                                    No lab tests or checkups added yet. Click <strong>Quick Lab Presets</strong> or <strong>+ Add Lab Test</strong> to start.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredTests.map((t) => (
                                                <tr key={t._id} className="table-row border-b border-slate-100 last:border-b-0">
                                                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                                                        <div className="flex items-start gap-2.5">
                                                            {t.imageUrl && (
                                                                <img
                                                                    src={resolveMediaUrl(t.imageUrl)}
                                                                    alt={t.name}
                                                                    className="h-9 w-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0 mt-0.5"
                                                                />
                                                            )}
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span>{t.name}</span>
                                                            {t.isCombo && (
                                                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                    Combo
                                                                </span>
                                                            )}
                                                            {isOfferExpired(t.validTo) && (
                                                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                                                    Expired Offer
                                                                </span>
                                                            )}
                                                        </div>
                                                        {t.description && (
                                                            <div className="text-[11px] font-normal text-slate-500 truncate max-w-[260px]">
                                                                {t.description}
                                                            </div>
                                                        )}
                                                        {(t.validFrom || t.validTo) && (
                                                            <div className="text-[10px] font-normal text-slate-400">
                                                                Valid: {t.validFrom ? new Date(t.validFrom).toLocaleDateString() : 'Any'} – {t.validTo ? new Date(t.validTo).toLocaleDateString() : 'Ongoing'}
                                                            </div>
                                                        )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-xs text-slate-600">{t.category}</td>
                                                    <td className="py-2.5 px-3">
                                                        <span className="pill bg-sky-50 text-sky-700 text-[11px]">
                                                            {t.sampleType || 'Checkup'}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                                                        {t.turnaroundTime || 'Same Day'}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-xs text-slate-600 max-w-[220px] truncate" title={t.normalRange}>
                                                        {t.normalRange || '-'}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-teal-700 whitespace-nowrap">
                                                        {formatCurrency(t.price)}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center font-mono text-xs whitespace-nowrap">
                                                        {t.gstRate ?? 0}%
                                                    </td>
                                                    {isAdmin && (
                                                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEditTest(t)}
                                                                    title="Edit Lab Test"
                                                                    aria-label="Edit Lab Test"
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                                >
                                                                    {ActionIcons.edit}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(t)}
                                                                    title="Delete Lab Test"
                                                                    aria-label="Delete Lab Test"
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                                                                >
                                                                    {ActionIcons.trash}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            </>
                        )}
                    </div>
                </>
            ) : loadingReport && !labReportData ? (
                <TableSkeleton rows={6} cols={6} />
            ) : (
                <LabTestsTab
                    data={labReportData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    onRefresh={fetchLabReport}
                    settings={settings}
                    toast={toast}
                />
            )}

            {/* Add / Edit Lab Test Modal */}
            <Modal
                open={showForm && isAdmin}
                onClose={closeForm}
                maxWidth="max-w-4xl"
                eyebrow="Diagnostics & Checkup"
                title={formData._id ? 'Edit Lab Test / Checkup' : 'Add Lab Test / Checkup'}
            >
                {modalError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                        {modalError}
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-3">
                    <div className="rounded-xl border border-sky-200 bg-sky-50/30 p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <p className="field-label text-sky-800">Diagnostic Test / Checkup Details</p>
                            {Number(formData.price || 0) > 0 && Number(formData.purchasePrice || 0) > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Margin: {formatCurrency(Number(formData.price) - Number(formData.purchasePrice))} (
                                    {(((Number(formData.price) - Number(formData.purchasePrice)) / Number(formData.price)) * 100).toFixed(1)}%)
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <div className="sm:col-span-2 lg:col-span-4">
                                <ImageUploadField
                                    label="Test / Checkup Photo (Optional)"
                                    hint="Shown in Lab Tests & POS cards (PNG, JPG, WEBP • max 3MB)"
                                    folder="medicines"
                                    compact
                                    value={formData.imageUrl}
                                    onChange={(url) => setFormData((p) => ({ ...p, imageUrl: url }))}
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="field-label mb-1">Test / Checkup Name *</label>
                                <input
                                    type="text"
                                    placeholder="e.g. BP Checkup, Thyroid Profile, Urine Routine"
                                    value={formData.name}
                                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Category *</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Lab & Checkup"
                                    value={formData.category}
                                    onChange={(e) => setFormData((p) => ({ ...p, category: e.target.value }))}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Sample / Checkup Type</label>
                                <select
                                    value={formData.sampleType}
                                    onChange={(e) => setFormData((p) => ({ ...p, sampleType: e.target.value }))}
                                    className="input-field"
                                >
                                    <option value="Blood">Blood Sample</option>
                                    <option value="Urine">Urine Sample</option>
                                    <option value="Blood + Urine">Blood + Urine (Combo)</option>
                                    <option value="Blood + Vitals">Blood + Vitals (Combo)</option>
                                    <option value="Multi-Sample (Combo)">Multi-Sample (Combo)</option>
                                    <option value="Vitals">BP / Vitals Check</option>
                                    <option value="Swab">Swab / Culture</option>
                                    <option value="Other">Other Service</option>
                                </select>
                            </div>
                            <div>
                                <label className="field-label mb-1">Test Fee (Selling Price) *</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={formData.price}
                                    onChange={(e) => setFormData((p) => ({ ...p, price: e.target.value }))}
                                    className="input-field font-mono"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Lab Partner Cost (Optional)</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={formData.purchasePrice}
                                    onChange={(e) => setFormData((p) => ({ ...p, purchasePrice: e.target.value }))}
                                    className="input-field font-mono"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">GST Rate % (Default 0%)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={formData.gstRate}
                                    onChange={(e) => setFormData((p) => ({ ...p, gstRate: e.target.value }))}
                                    className="input-field font-mono"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Report Time</label>
                                <select
                                    value={formData.turnaroundTime}
                                    onChange={(e) => setFormData((p) => ({ ...p, turnaroundTime: e.target.value }))}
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
                                    placeholder="e.g. 120/80 mmHg or TSH: 0.4–4.0 mIU/L"
                                    value={formData.normalRange}
                                    onChange={(e) => setFormData((p) => ({ ...p, normalRange: e.target.value }))}
                                    className="input-field"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="field-label mb-1">Preparation / Notes</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Fasting 8–10 hrs required"
                                    value={formData.description}
                                    onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                                    className="input-field"
                                />
                            </div>
                            <div className="sm:col-span-2 flex items-center gap-4 pt-1">
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formData.isCombo}
                                        onChange={(e) => setFormData((p) => ({ ...p, isCombo: e.target.checked }))}
                                        className="accent-teal-600"
                                    />
                                    Combo Health Package / Camp Offer
                                </label>
                            </div>
                            {formData.isCombo && (
                                <>
                                    <div>
                                        <label className="field-label mb-1">Offer Valid From (Optional)</label>
                                        <input
                                            type="date"
                                            value={formData.validFrom}
                                            onChange={(e) => setFormData((p) => ({ ...p, validFrom: e.target.value }))}
                                            className="input-field font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="field-label mb-1">Offer Valid To (Optional)</label>
                                        <input
                                            type="date"
                                            value={formData.validTo}
                                            onChange={(e) => setFormData((p) => ({ ...p, validTo: e.target.value }))}
                                            className="input-field font-mono"
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={closeForm} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={submitting} className="btn-primary">
                            {submitting ? 'Saving...' : formData._id ? 'Update Lab Test' : 'Save Lab Test'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Quick Lab Presets Modal */}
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
                                    <option value="Blood + Urine">Blood + Urine (Combo)</option>
                                    <option value="Blood + Vitals">Blood + Vitals (Combo)</option>
                                    <option value="Multi-Sample (Combo)">Multi-Sample (Combo)</option>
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
                            {newPreset.isCombo && (
                                <div className="space-y-2 pt-1 border-t border-teal-200/70">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-[11px] font-semibold text-teal-800">
                                            Quick Pick Included Tests (auto-calculates savings):
                                        </span>
                                        {(() => {
                                            const individualSum = presetRows
                                                .filter((r) => newPreset.includedNames.includes(r.name))
                                                .reduce((s, r) => s + Number(r.fee || r.price || 0), 0)
                                            const comboFee = Number(newPreset.price || 0)
                                            if (individualSum <= 0) return null
                                            const savePct = comboFee > 0 && individualSum > comboFee
                                                ? Math.round(((individualSum - comboFee) / individualSum) * 100)
                                                : 0
                                            return (
                                                <span className="pill bg-emerald-50 text-emerald-700 text-[10px]">
                                                    Individual: {formatCurrency(individualSum)}
                                                    {savePct > 0 ? ` → Save ${savePct}%` : ''}
                                                </span>
                                            )
                                        })()}
                                    </div>
                                    <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                                        {presetRows
                                            .filter((r) => !r.isCombo)
                                            .map((r) => {
                                                const picked = newPreset.includedNames.includes(r.name)
                                                return (
                                                    <button
                                                        key={r.name}
                                                        type="button"
                                                        onClick={() => {
                                                            const next = picked
                                                                ? newPreset.includedNames.filter((n) => n !== r.name)
                                                                : [...newPreset.includedNames, r.name]
                                                            setNewPreset((p) => ({
                                                                ...p,
                                                                includedNames: next,
                                                                normalRange: next.join(' + '),
                                                                description: next.length ? `Includes: ${next.join(', ')}` : '',
                                                            }))
                                                        }}
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition ${
                                                            picked
                                                                ? 'bg-teal-600 text-white border-teal-600'
                                                                : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                                                        }`}
                                                    >
                                                        {picked ? '✓ ' : '+ '}
                                                        {r.name}
                                                    </button>
                                                )
                                            })}
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">Offer Valid From (Optional)</label>
                                            <input
                                                type="date"
                                                value={newPreset.validFrom}
                                                onChange={(e) => setNewPreset((p) => ({ ...p, validFrom: e.target.value }))}
                                                className="input-field py-1 text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">Offer Valid To (Optional)</label>
                                            <input
                                                type="date"
                                                value={newPreset.validTo}
                                                onChange={(e) => setNewPreset((p) => ({ ...p, validTo: e.target.value }))}
                                                className="input-field py-1 text-xs font-mono"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <label className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                                    <input
                                        type="checkbox"
                                        checked={newPreset.isCombo}
                                        onChange={(e) => setNewPreset((p) => ({ ...p, isCombo: e.target.checked }))}
                                        className="accent-teal-600"
                                    />
                                    Mark as Combo Health Package
                                </label>
                                <div className="flex gap-2">
                                    <button type="submit" className="btn-secondary py-1 px-3 text-xs">
                                        Save Template Only
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleSaveNewPresetTemplate(null, true)}
                                        className="btn-primary py-1 px-3 text-xs"
                                    >
                                        Save &amp; Add to Catalog
                                    </button>
                                </div>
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
        </div>
    )
}
