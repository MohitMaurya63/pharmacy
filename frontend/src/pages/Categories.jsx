import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { medicineAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import Modal from '../components/common/Modal'
import ActionIcons from '../components/common/ActionIcons'
import { PageSkeleton } from '../components/common/Skeleton'

const FALLBACK_CATEGORY = 'Uncategorized'

const normalizeCategory = (value) => {
    const normalized = (value || '').trim()
    return normalized.length > 0 ? normalized : FALLBACK_CATEGORY
}

const formatDate = (value) => {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '-'
    return date.toLocaleDateString()
}

export default function Categories() {
    const navigate = useNavigate()
    const { user } = useAuth()
    const { toast, confirm } = useUI()
    const isAdmin = user?.role === 'admin'
    const [viewModalCategory, setViewModalCategory] = useState(null)
    const [editModalData, setEditModalData] = useState(null)
    const [medicines, setMedicines] = useState([])
    const [loading, setLoading] = useState(true)
    const [processing, setProcessing] = useState(false)
    const [error, setError] = useState(null)
    const [message, setMessage] = useState('')
    const [searchTerm, setSearchTerm] = useState('')
    const [stockStatus, setStockStatus] = useState('')
    const [sortBy, setSortBy] = useState('alpha')
    const [activeCategory, setActiveCategory] = useState(null)
    const [showWorkshop, setShowWorkshop] = useState(true)
    const [newCategoryName, setNewCategoryName] = useState('')
    const [assignSearch, setAssignSearch] = useState('')
    const [selectedMedicineIds, setSelectedMedicineIds] = useState([])
    const [renameSource, setRenameSource] = useState('')
    const [renameValue, setRenameValue] = useState('')
    const [mergeSource, setMergeSource] = useState('')
    const [mergeTarget, setMergeTarget] = useState('')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)

    useEffect(() => {
        fetchMedicines()
    }, [])

    const fetchMedicines = async () => {
        try {
            setLoading(true)
            setError(null)
            const response = await medicineAPI.getAll()
            setMedicines(response.data)
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load categories')
        } finally {
            setLoading(false)
        }
    }

    const categoryStats = useMemo(() => {
        const stats = new Map()
        medicines.forEach((med) => {
            const categoryName = normalizeCategory(med.category)
            if (!stats.has(categoryName)) {
                stats.set(categoryName, {
                    name: categoryName,
                    medicines: [],
                    count: 0,
                    stock: 0,
                    lowStock: 0,
                    value: 0,
                    lastUpdated: null,
                })
            }
            const entry = stats.get(categoryName)
            entry.count += 1
            entry.stock += Number(med.quantity || 0)
            entry.value += Number(med.price || 0) * Number(med.quantity || 0)
            if (Number(med.quantity || 0) <= Number(med.reorderLevel || 0)) {
                entry.lowStock += 1
            }
            const updatedAt = med.updatedAt || med.createdAt
            const updatedDate = updatedAt ? new Date(updatedAt) : null
            if (updatedDate && (!entry.lastUpdated || updatedDate > entry.lastUpdated)) {
                entry.lastUpdated = updatedDate
            }
            entry.medicines.push(med)
        })
        return Array.from(stats.values())
    }, [medicines])

    const filteredCategories = useMemo(() => {
        const term = searchTerm.trim().toLowerCase()
        let data = categoryStats
        if (term) {
            data = data.filter((item) => item.name.toLowerCase().includes(term))
        }
        if (stockStatus === 'low') {
            data = data.filter((item) => item.lowStock > 0)
        } else if (stockStatus === 'healthy') {
            data = data.filter((item) => item.lowStock === 0)
        }
        const sorted = [...data]
        switch (sortBy) {
            case 'items':
                sorted.sort((a, b) => b.count - a.count)
                break
            case 'stock':
                sorted.sort((a, b) => b.stock - a.stock)
                break
            case 'value':
                sorted.sort((a, b) => b.value - a.value)
                break
            case 'recent':
                sorted.sort(
                    (a, b) => (b.lastUpdated?.getTime() || 0) - (a.lastUpdated?.getTime() || 0)
                )
                break
            default:
                sorted.sort((a, b) => a.name.localeCompare(b.name))
        }
        return sorted
    }, [categoryStats, searchTerm, stockStatus, sortBy])

    const totalCategoryPages = Math.max(1, Math.ceil(filteredCategories.length / limit))
    const paginatedCategories = useMemo(() => {
        const start = (page - 1) * limit
        return filteredCategories.slice(start, start + limit)
    }, [filteredCategories, page, limit])

    useEffect(() => {
        if (page > totalCategoryPages) {
            setPage(1)
        }
    }, [page, totalCategoryPages])

    useEffect(() => {
        if (categoryStats.length === 0) {
            setActiveCategory(null)
            return
        }
        const exists = categoryStats.some((item) => item.name === activeCategory)
        if (!activeCategory || !exists) {
            setActiveCategory(categoryStats[0].name)
        }
    }, [categoryStats, activeCategory])

    useEffect(() => {
        if (!renameSource && categoryStats.length > 0) {
            setRenameSource(categoryStats[0].name)
        }
        if (!mergeSource && categoryStats.length > 0) {
            setMergeSource(categoryStats[0].name)
        }
        if (!mergeTarget && categoryStats.length > 1) {
            setMergeTarget(categoryStats[1].name)
        }
    }, [categoryStats, renameSource, mergeSource, mergeTarget])

    const assignableMedicines = useMemo(() => {
        const term = assignSearch.trim().toLowerCase()
        return medicines.filter((med) => {
            if (!term) return true
            return (
                med.name?.toLowerCase().includes(term) ||
                med.batchNumber?.toLowerCase().includes(term) ||
                med.category?.toLowerCase().includes(term)
            )
        })
    }, [medicines, assignSearch])

    const selectedCount = selectedMedicineIds.length

    const resetMessages = () => {
        setError(null)
        setMessage('')
    }

    const bulkUpdateCategory = async (medicineIds, categoryName) => {
        await medicineAPI.bulkUpdateCategory({ medicineIds, category: categoryName })
    }

    const handleCreateCategory = async (event) => {
        event.preventDefault()
        resetMessages()
        const trimmedName = newCategoryName.trim()
        if (!trimmedName) {
            setError('Please enter a category name.')
            return
        }
        if (selectedMedicineIds.length === 0) {
            setError('Select at least one medicine to create the category.')
            return
        }
        try {
            setProcessing(true)
            await bulkUpdateCategory(selectedMedicineIds, trimmedName)
            setMessage(`Created "${trimmedName}" and updated ${selectedMedicineIds.length} medicines.`)
            setNewCategoryName('')
            setSelectedMedicineIds([])
            setAssignSearch('')
            await fetchMedicines()
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create category')
        } finally {
            setProcessing(false)
        }
    }

    const handleRenameCategory = async (event) => {
        event.preventDefault()
        resetMessages()
        const trimmedName = renameValue.trim()
        if (!renameSource) {
            setError('Select a category to rename.')
            return
        }
        if (!trimmedName) {
            setError('Enter the new category name.')
            return
        }
        if (trimmedName === renameSource) {
            setError('New name matches the current category.')
            return
        }
        const medicineIds = medicines
            .filter((med) => normalizeCategory(med.category) === renameSource)
            .map((med) => med._id)
        if (medicineIds.length === 0) {
            setError('No medicines found in the selected category.')
            return
        }
        try {
            setProcessing(true)
            await bulkUpdateCategory(medicineIds, trimmedName)
            setMessage(`Renamed "${renameSource}" to "${trimmedName}".`)
            setRenameValue('')
            await fetchMedicines()
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to rename category')
        } finally {
            setProcessing(false)
        }
    }

    const handleMergeCategory = async (event) => {
        event.preventDefault()
        resetMessages()
        if (!mergeSource || !mergeTarget) {
            setError('Select both a source and target category.')
            return
        }
        if (mergeSource === mergeTarget) {
            setError('Source and target categories must be different.')
            return
        }
        const medicineIds = medicines
            .filter((med) => normalizeCategory(med.category) === mergeSource)
            .map((med) => med._id)
        if (medicineIds.length === 0) {
            setError('No medicines found in the selected source category.')
            return
        }
        const ok = await confirm({
            title: 'Merge Categories',
            message: `Merge "${mergeSource}" into "${mergeTarget}"?`,
            confirmLabel: 'Merge',
            tone: 'warning',
        })
        if (!ok) {
            return
        }
        try {
            setProcessing(true)
            await bulkUpdateCategory(medicineIds, mergeTarget)
            const msg = `Merged "${mergeSource}" into "${mergeTarget}".`
            setMessage(msg)
            toast.success(msg)
            await fetchMedicines()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to merge category'
            setError(msg)
            toast.error(msg)
        } finally {
            setProcessing(false)
        }
    }

    const handleArchiveCategory = async (categoryName) => {
        resetMessages()
        const medicineIds = medicines
            .filter((med) => normalizeCategory(med.category) === categoryName)
            .map((med) => med._id)
        if (medicineIds.length === 0) {
            setError('No medicines found in the selected category.')
            return
        }
        const ok = await confirm({
            title: 'Archive Category',
            message: `Move "${categoryName}" to "${FALLBACK_CATEGORY}"?`,
            confirmLabel: 'Move',
            tone: 'warning',
        })
        if (!ok) {
            return
        }
        try {
            setProcessing(true)
            await bulkUpdateCategory(medicineIds, FALLBACK_CATEGORY)
            const msg = `Moved "${categoryName}" to "${FALLBACK_CATEGORY}".`
            setMessage(msg)
            toast.success(msg)
            await fetchMedicines()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to archive category'
            setError(msg)
            toast.error(msg)
        } finally {
            setProcessing(false)
        }
    }

    const toggleMedicineSelection = (id) => {
        setSelectedMedicineIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        )
    }

    const toggleSelectAllFiltered = () => {
        const filteredIds = assignableMedicines.map((med) => med._id)
        const allSelected = filteredIds.every((id) => selectedMedicineIds.includes(id))
        if (allSelected) {
            setSelectedMedicineIds((prev) => prev.filter((id) => !filteredIds.includes(id)))
            return
        }
        setSelectedMedicineIds((prev) => Array.from(new Set([...prev, ...filteredIds])))
    }

    const activeCategoryData = categoryStats.find((item) => item.name === activeCategory) || null
    const spotlightMedicines = activeCategoryData
        ? [...activeCategoryData.medicines].sort((a, b) => a.quantity - b.quantity).slice(0, 6)
        : []

    const handleViewCategory = (categoryName) => {
        setActiveCategory(categoryName)
        setViewModalCategory(categoryName)
    }

    const handleEditCategory = (categoryName) => {
        setRenameSource(categoryName)
        setRenameValue(categoryName)
        setEditModalData({ oldName: categoryName, newName: categoryName })
    }

    const handleEditModalSubmit = async (e) => {
        e.preventDefault()
        if (!editModalData) return
        const nextName = String(editModalData.newName || '').trim()
        if (!nextName || nextName === editModalData.oldName) {
            setEditModalData(null)
            return
        }
        const medicineIds = medicines
            .filter((med) => normalizeCategory(med.category) === editModalData.oldName)
            .map((med) => med._id)
        if (medicineIds.length === 0) {
            toast.error('No medicines found in this category')
            return
        }
        try {
            setProcessing(true)
            await bulkUpdateCategory(medicineIds, nextName)
            toast.success(`Renamed "${editModalData.oldName}" to "${nextName}"`)
            setEditModalData(null)
            await fetchMedicines()
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to rename category')
        } finally {
            setProcessing(false)
        }
    }

    if (loading) {
        return <PageSkeleton stats={4} rows={6} />
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">
                        Category Management
                    </h1>
                    <p className="text-[11px] text-slate-500">
                        Group medicines, consolidate overlapping categories, and monitor stock signals.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => setShowWorkshop((prev) => !prev)}
                            className="btn-secondary"
                        >
                            {showWorkshop ? 'Hide Workshop' : 'Show Workshop'}
                        </button>
                    )}
                    <button type="button" onClick={fetchMedicines} className="btn-primary">
                        Refresh
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}
            {message && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm">
                    {message}
                </div>
            )}

            <ModuleStatsGrid
                items={[
                    {
                        label: 'Total Categories',
                        value: categoryStats.length,
                        sub: `${medicines.filter((med) => !med.category || !med.category.trim()).length} uncategorized`,
                        tone: 'teal',
                        icon: StatsIcons.grid,
                        active: !searchTerm && !stockStatus && sortBy === 'alpha',
                        actionLabel: 'All',
                        onClick: () => {
                            setSearchTerm('')
                            setStockStatus('')
                            setSortBy('alpha')
                            setPage(1)
                        },
                    },
                    {
                        label: 'Medicines Tracked',
                        value: medicines.length,
                        sub: 'Across all batches',
                        tone: 'sky',
                        icon: StatsIcons.box,
                        active: sortBy === 'items',
                        actionLabel: sortBy === 'items' ? 'Sorted' : 'Sort',
                        onClick: () => {
                            setSortBy((prev) => (prev === 'items' ? 'alpha' : 'items'))
                            setPage(1)
                        },
                    },
                    {
                        label: 'Inventory Value',
                        value: formatCurrency(
                            medicines.reduce((sum, med) => sum + Number(med.price || 0) * Number(med.quantity || 0), 0),
                            { minimumFractionDigits: 0, maximumFractionDigits: 0 }
                        ),
                        sub: 'Total categorized stock',
                        tone: 'emerald',
                        icon: StatsIcons.currency,
                        active: sortBy === 'value',
                        actionLabel: sortBy === 'value' ? 'Sorted' : 'Sort',
                        onClick: () => {
                            setSortBy((prev) => (prev === 'value' ? 'alpha' : 'value'))
                            setPage(1)
                        },
                    },
                    {
                        label: 'Low Stock Alerts',
                        value: medicines.filter((med) => med.quantity <= med.reorderLevel).length,
                        sub: 'At or below reorder level',
                        tone: 'amber',
                        icon: StatsIcons.alert,
                        active: stockStatus === 'low',
                        onClick: () => {
                            setStockStatus((prev) => (prev === 'low' ? '' : 'low'))
                            setPage(1)
                        },
                    },
                ]}
            />

            <div
                className={`grid grid-cols-1 ${showWorkshop && isAdmin ? 'xl:grid-cols-[minmax(0,1fr)_360px]' : ''
                    } gap-1.5 items-start`}
            >
                <div className="space-y-1.5">
                    <div className="surface-card p-2.5 space-y-2">
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                            <input
                                type="text"
                                placeholder="Search categories..."
                                value={searchTerm}
                                onChange={(event) => {
                                    setSearchTerm(event.target.value)
                                    setPage(1)
                                }}
                                className="input-field col-span-2 sm:flex-1"
                            />
                            <select
                                value={stockStatus}
                                onChange={(event) => {
                                    setStockStatus(event.target.value)
                                    setPage(1)
                                }}
                                className="input-field w-full sm:w-40"
                            >
                                <option value="">All Health</option>
                                <option value="low">Has Low Stock</option>
                                <option value="healthy">Healthy Stock</option>
                            </select>
                            <select
                                value={sortBy}
                                onChange={(event) => {
                                    setSortBy(event.target.value)
                                    setPage(1)
                                }}
                                className="input-field w-full sm:w-44"
                            >
                                <option value="alpha">Sort: A to Z</option>
                                <option value="items">Sort: Most items</option>
                                <option value="stock">Sort: Stock volume</option>
                                <option value="value">Sort: Inventory value</option>
                                <option value="recent">Sort: Recently updated</option>
                            </select>
                            {(searchTerm || stockStatus || sortBy !== 'alpha') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm('')
                                        setStockStatus('')
                                        setSortBy('alpha')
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
                                        <th className="text-left py-2.5 px-3">Category</th>
                                        <th className="text-right py-2.5 px-3">Items</th>
                                        <th className="text-right py-2.5 px-3">Stock</th>
                                        <th className="text-right py-2.5 px-3">Low Stock</th>
                                        <th className="text-right py-2.5 px-3">Value</th>
                                        <th className="text-left py-2.5 px-3">Updated</th>
                                        <th className="text-center py-2.5 px-3">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedCategories.map((category) => (
                                        <tr
                                            key={category.name}
                                            className={`table-row border-b border-slate-100 last:border-b-0 cursor-pointer ${activeCategory === category.name ? 'bg-teal-50/70' : ''
                                                }`}
                                            onClick={() => setActiveCategory(category.name)}
                                        >
                                            <td className="py-2.5 px-3 text-sm font-semibold text-slate-800">
                                                {category.name}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono text-sm whitespace-nowrap">
                                                {category.count}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono text-sm whitespace-nowrap">
                                                {category.stock}
                                            </td>
                                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                                <span
                                                    className={`badge ${category.lowStock > 0 ? 'badge-warning' : 'badge-info'
                                                        }`}
                                                >
                                                    {category.lowStock}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sm whitespace-nowrap">
                                                {formatCurrency(category.value, {
                                                    minimumFractionDigits: 0,
                                                    maximumFractionDigits: 0,
                                                })}
                                            </td>
                                            <td className="py-2.5 px-3 text-sm text-slate-500 whitespace-nowrap">
                                                {formatDate(category.lastUpdated)}
                                            </td>
                                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={(event) => {
                                                            event.stopPropagation()
                                                            handleViewCategory(category.name)
                                                        }}
                                                        title="View Category"
                                                        aria-label="View Category"
                                                        className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                    >
                                                        {ActionIcons.eye}
                                                    </button>
                                                    {isAdmin && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={(event) => {
                                                                    event.stopPropagation()
                                                                    handleEditCategory(category.name)
                                                                }}
                                                                title="Edit Category"
                                                                aria-label="Edit Category"
                                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                            >
                                                                {ActionIcons.edit}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(event) => {
                                                                    event.stopPropagation()
                                                                    handleArchiveCategory(category.name)
                                                                }}
                                                                title="Archive Category"
                                                                aria-label="Archive Category"
                                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                                                            >
                                                                {ActionIcons.trash}
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredCategories.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="py-6 text-center text-sm text-slate-500">
                                                No categories found.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="space-y-2.5 lg:hidden">
                            {paginatedCategories.map((category) => (
                                <div
                                    key={category.name}
                                    onClick={() => setActiveCategory(category.name)}
                                    className={`border rounded-xl p-3 bg-white space-y-2 cursor-pointer ${
                                        activeCategory === category.name ? 'border-teal-400 bg-teal-50/40' : 'border-slate-200'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-semibold text-sm text-slate-900">{category.name}</p>
                                            <p className="text-[11px] text-slate-500">
                                                {category.count} items • {category.stock} units
                                            </p>
                                        </div>
                                        <span className="font-mono font-bold text-sm text-teal-700">
                                            {formatCurrency(category.value, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                        <span className={`badge ${category.lowStock > 0 ? 'badge-warning' : 'badge-info'}`}>
                                            Low Stock: {category.lowStock}
                                        </span>
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    handleViewCategory(category.name)
                                                }}
                                                className="text-slate-700 font-semibold"
                                            >
                                                View
                                            </button>
                                            {isAdmin && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleEditCategory(category.name)
                                                        }}
                                                        className="text-teal-700 font-semibold"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleArchiveCategory(category.name)
                                                        }}
                                                        className="text-rose-600 font-semibold"
                                                    >
                                                        Archive
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {filteredCategories.length === 0 && (
                                <div className="py-6 text-center text-sm text-slate-500">No categories found.</div>
                            )}
                        </div>
                        <Pagination
                            page={page}
                            totalPages={totalCategoryPages}
                            total={filteredCategories.length}
                            limit={limit}
                            onPageChange={setPage}
                            onLimitChange={(nextLimit) => {
                                setLimit(nextLimit)
                                setPage(1)
                            }}
                        />
                    </div>

                    {activeCategoryData && (
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <p className="field-label text-teal-700">Category Spotlight</p>
                                    <h2 className="section-title text-lg text-slate-900 mt-0.5">
                                        {activeCategoryData.name}
                                    </h2>
                                </div>
                                <div className="text-right text-xs text-slate-500">
                                    <div>{activeCategoryData.count} medicines</div>
                                    <div>{activeCategoryData.lowStock} low stock alerts</div>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5">
                                    <p className="field-label text-teal-700">Stock Units</p>
                                    <p className="font-mono text-xl font-bold text-slate-900 mt-1">
                                        {activeCategoryData.stock}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                                    <p className="field-label">Inventory Value</p>
                                    <p className="font-mono text-xl font-bold text-slate-900 mt-1">
                                        {formatCurrency(activeCategoryData.value, {
                                            minimumFractionDigits: 0,
                                            maximumFractionDigits: 0,
                                        })}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5">
                                    <p className="field-label text-amber-700">Last Updated</p>
                                    <p className="font-mono text-xl font-bold text-slate-900 mt-1">
                                        {formatDate(activeCategoryData.lastUpdated)}
                                    </p>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-700 mb-2">Stock Watchlist</h3>
                                <div className="space-y-2">
                                    {spotlightMedicines.map((med) => (
                                        <div
                                            key={med._id}
                                            className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-2"
                                        >
                                            <div>
                                                <div className="text-sm font-medium text-slate-800">{med.name}</div>
                                                <div className="font-mono text-xs text-slate-500">
                                                    Batch {med.batchNumber}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`badge ${med.quantity <= med.reorderLevel
                                                        ? 'badge-danger'
                                                        : 'badge-success'
                                                        }`}
                                                >
                                                    {med.quantity}
                                                </span>
                                                <span className="text-xs text-slate-500">units</span>
                                            </div>
                                        </div>
                                    ))}
                                    {spotlightMedicines.length === 0 && (
                                        <div className="text-sm text-slate-500">
                                            No medicines available in this category yet.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {showWorkshop && isAdmin && (
                    <div className="space-y-2">
                        <div className="surface-card p-2.5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="field-label text-teal-700">Category Workshop</p>
                                    <h2 className="section-title text-base sm:text-lg text-slate-900 mt-0.5">
                                        Create New Category
                                    </h2>
                                </div>
                                <span className="pill">{selectedCount} selected</span>
                            </div>

                            <form onSubmit={handleCreateCategory} className="mt-3 space-y-3">
                                <input
                                    type="text"
                                    placeholder="Category name"
                                    value={newCategoryName}
                                    onChange={(event) => setNewCategoryName(event.target.value)}
                                    className="input-field"
                                />
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder="Filter medicines..."
                                            value={assignSearch}
                                            onChange={(event) => setAssignSearch(event.target.value)}
                                            className="input-field flex-1"
                                        />
                                        <button
                                            type="button"
                                            onClick={toggleSelectAllFiltered}
                                            className="btn-secondary text-xs px-2.5"
                                        >
                                            All
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedMedicineIds([])}
                                            className="btn-secondary text-xs px-2.5"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                    <div className="max-h-48 overflow-y-auto custom-scrollbar rounded-xl border border-slate-200">
                                        {assignableMedicines.length === 0 && (
                                            <div className="p-3 text-sm text-slate-500">
                                                No medicines match your filter.
                                            </div>
                                        )}
                                        {assignableMedicines.map((med) => (
                                            <label
                                                key={med._id}
                                                className="flex items-center gap-3 px-3 py-2 border-b last:border-b-0 text-sm cursor-pointer hover:bg-slate-50"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selectedMedicineIds.includes(med._id)}
                                                    onChange={() => toggleMedicineSelection(med._id)}
                                                    className="h-4 w-4 accent-teal-600"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-slate-800 font-medium truncate">{med.name}</div>
                                                    <div className="text-xs text-slate-500 truncate">
                                                        {normalizeCategory(med.category)} • {med.batchNumber}
                                                    </div>
                                                </div>
                                                <span className="font-mono text-xs text-slate-500 shrink-0">
                                                    {med.quantity}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <button type="submit" className="btn-primary w-full" disabled={processing}>
                                    {processing ? 'Updating...' : 'Create and Assign'}
                                </button>
                            </form>
                        </div>

                        <div className="surface-card p-2.5">
                            <h3 className="section-title text-base text-slate-900">Rename Category</h3>
                            <form onSubmit={handleRenameCategory} className="mt-3 space-y-2.5">
                                <select
                                    value={renameSource}
                                    onChange={(event) => setRenameSource(event.target.value)}
                                    className="input-field"
                                >
                                    {categoryStats.map((category) => (
                                        <option key={category.name} value={category.name}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    placeholder="New category name"
                                    value={renameValue}
                                    onChange={(event) => setRenameValue(event.target.value)}
                                    className="input-field"
                                />
                                <button type="submit" className="btn-secondary w-full" disabled={processing}>
                                    {processing ? 'Updating...' : 'Rename Category'}
                                </button>
                            </form>
                        </div>

                        <div className="surface-card p-2.5">
                            <h3 className="section-title text-base text-slate-900">Merge Categories</h3>
                            <form onSubmit={handleMergeCategory} className="mt-3 space-y-2.5">
                                <select
                                    value={mergeSource}
                                    onChange={(event) => setMergeSource(event.target.value)}
                                    className="input-field"
                                >
                                    {categoryStats.map((category) => (
                                        <option key={category.name} value={category.name}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={mergeTarget}
                                    onChange={(event) => setMergeTarget(event.target.value)}
                                    className="input-field"
                                >
                                    {categoryStats.map((category) => (
                                        <option key={category.name} value={category.name}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                                <button type="submit" className="btn-warning w-full" disabled={processing}>
                                    {processing ? 'Updating...' : 'Merge Categories'}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>

            {(() => {
                const modalCat = viewModalCategory
                    ? categoryStats.find((c) => c.name === viewModalCategory) || null
                    : null
                return (
                    <Modal
                        open={Boolean(modalCat)}
                        onClose={() => setViewModalCategory(null)}
                        subtitle="Category Breakdown"
                        title={modalCat?.name || ''}
                        maxWidth="max-w-2xl"
                    >
                        {modalCat && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Medicines</p>
                                        <p className="font-mono text-base font-bold text-slate-900 mt-0.5">{modalCat.count}</p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Total Stock</p>
                                        <p className="font-mono text-base font-bold text-slate-900 mt-0.5">{modalCat.stock} units</p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Low Stock</p>
                                        <p className={`font-mono text-base font-bold mt-0.5 ${modalCat.lowStock > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                                            {modalCat.lowStock}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                        <p className="text-[11px] text-slate-500">Stock Value</p>
                                        <p className="font-mono text-base font-bold text-teal-700 mt-0.5">
                                            {formatCurrency(modalCat.value)}
                                        </p>
                                    </div>
                                </div>

                                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                                    <table className="w-full text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            <tr>
                                                <th className="text-left py-2 px-3">Medicine</th>
                                                <th className="text-left py-2 px-3">Batch</th>
                                                <th className="text-right py-2 px-3">Qty</th>
                                                <th className="text-right py-2 px-3">Price</th>
                                                <th className="text-right py-2 px-3">Expiry</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {modalCat.medicines.map((m) => (
                                                <tr key={m._id} className="border-t border-slate-100">
                                                    <td className="py-2 px-3 font-medium text-slate-800">{m.name}</td>
                                                    <td className="py-2 px-3 font-mono text-slate-500">{m.batchNumber}</td>
                                                    <td className="py-2 px-3 text-right font-mono font-semibold">{m.quantity}</td>
                                                    <td className="py-2 px-3 text-right font-mono">{formatCurrency(m.price)}</td>
                                                    <td className="py-2 px-3 text-right text-slate-500">{formatDate(m.expiryDate)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                    {isAdmin && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const catName = modalCat.name
                                                setViewModalCategory(null)
                                                handleEditCategory(catName)
                                            }}
                                            className="btn-secondary text-xs"
                                        >
                                            Rename Category
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setViewModalCategory(null)
                                            navigate('/medicines')
                                        }}
                                        className="btn-primary text-xs"
                                    >
                                        Open Medicines Inventory
                                    </button>
                                </div>
                            </div>
                        )}
                    </Modal>
                )
            })()}

            <Modal
                open={Boolean(editModalData)}
                onClose={() => setEditModalData(null)}
                subtitle="Bulk Category Rename"
                title={`Rename "${editModalData?.oldName || ''}"`}
                maxWidth="max-w-md"
            >
                {editModalData && (
                    <form onSubmit={handleEditModalSubmit} className="space-y-3.5">
                        <div>
                            <label className="field-label mb-1">New Category Name *</label>
                            <input
                                type="text"
                                required
                                value={editModalData.newName}
                                onChange={(e) =>
                                    setEditModalData((prev) => ({ ...prev, newName: e.target.value }))
                                }
                                className="input-field"
                                placeholder="Enter new category name"
                            />
                            <p className="text-[11px] text-slate-500 mt-1">
                                All medicines in "{editModalData.oldName}" will be updated automatically.
                            </p>
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setEditModalData(null)}
                                className="btn-secondary text-xs"
                            >
                                Cancel
                            </button>
                            <button type="submit" disabled={processing} className="btn-primary text-xs">
                                {processing ? 'Updating...' : 'Save Name'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    )
}
