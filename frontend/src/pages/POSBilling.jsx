import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { customerAPI, medicineAPI, saleAPI, shiftAPI, resolveMediaUrl } from '../services/api'
import { formatCurrency } from '../utils/format'
import { printThermalReceipt } from '../utils/thermalPrint'
import { shareBillOnWhatsApp } from '../utils/whatsappShare'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import Modal from '../components/common/Modal'
import ImageUploadField from '../components/common/ImageUploadField'
import MedicinePackIcon from '../components/common/MedicinePackIcon'

const HELD_BILLS_KEY = 'pharmacy_pos_held_bills'

export default function POSBilling() {
    const navigate = useNavigate()
    const searchInputRef = useRef(null)
    const checkoutRef = useRef(null)
    const customerInputRef = useRef(null)
    const discountInputRef = useRef(null)
    const paymentSelectRef = useRef(null)
    const qtyInputRefs = useRef({})
    const { settings } = useSettings()
    const { toast, confirm } = useUI()
    const [medicines, setMedicines] = useState([])
    const [highlightedIdx, setHighlightedIdx] = useState(0)
    const [categories, setCategories] = useState([])
    const [categoryFilter, setCategoryFilter] = useState('')
    const [cart, setCart] = useState([])
    const [searchTerm, setSearchTerm] = useState('')
    const [loading, setLoading] = useState(false)
    const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
    const [notice, setNotice] = useState(null)
    const [paymentMethod, setPaymentMethod] = useState('cash')
    const [cashTendered, setCashTendered] = useState('')
    const [saleMode, setSaleMode] = useState('retail')
    const [activeShift, setActiveShift] = useState(null)
    const [showShiftModal, setShowShiftModal] = useState(false)
    const [shiftAmountInput, setShiftAmountInput] = useState('')
    const [shiftNotesInput, setShiftNotesInput] = useState('')
    const [shiftBusy, setShiftBusy] = useState(false)
    const [creditPaidNow, setCreditPaidNow] = useState('')
    const [splitPayments, setSplitPayments] = useState([
        { method: 'cash', amount: '' },
        { method: 'digital', amount: '' },
    ])
    const [discount, setDiscount] = useState(0)
    const [discountType, setDiscountType] = useState('percent')
    const [lastSale, setLastSale] = useState(null)
    const [showPDFOption, setShowPDFOption] = useState(false)
    const [customerQuery, setCustomerQuery] = useState('')
    const [customerResults, setCustomerResults] = useState([])
    const [recentCustomers, setRecentCustomers] = useState([])
    const [customerSearching, setCustomerSearching] = useState(false)
    const [selectedCustomer, setSelectedCustomer] = useState(null)
    const [showCustomerForm, setShowCustomerForm] = useState(false)
    const [customerName, setCustomerName] = useState('')
    const [customerEmail, setCustomerEmail] = useState('')
    const [customerPhone, setCustomerPhone] = useState('')
    const [doctorName, setDoctorName] = useState('')
    const [prescriptionNumber, setPrescriptionNumber] = useState('')
    const [prescriptionImageUrl, setPrescriptionImageUrl] = useState('')
    const [showRxDetails, setShowRxDetails] = useState(false)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(12)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [todayStats, setTodayStats] = useState({ totalRevenue: 0, totalSales: 0 })
    const [fefoSort, setFefoSort] = useState(true)
    const [itemTypeFilter, setItemTypeFilter] = useState('')
    const [substituteModal, setSubstituteModal] = useState(null)

    const loadActiveShift = async () => {
        try {
            const { data } = await shiftAPI.getCurrent()
            setActiveShift(data?.shift || null)
        } catch {
            // ignore
        }
    }

    useEffect(() => {
        loadActiveShift()
    }, [])

    const handleOpenShiftModal = async () => {
        await loadActiveShift()
        setShiftAmountInput('')
        setShiftNotesInput('')
        setShowShiftModal(true)
    }

    const handleSubmitShift = async (e) => {
        e.preventDefault()
        try {
            setShiftBusy(true)
            if (!activeShift) {
                const { data } = await shiftAPI.open({
                    openingCash: Number(shiftAmountInput || 0),
                    notes: shiftNotesInput,
                })
                setActiveShift(data?.shift || null)
                toast.success('Shift opened & opening cash recorded')
            } else {
                const { data } = await shiftAPI.close({
                    actualCash: Number(shiftAmountInput || 0),
                    notes: shiftNotesInput,
                })
                const diff = Number(data?.shift?.difference || 0)
                setActiveShift(null)
                toast.success(
                    diff === 0
                        ? 'Shift closed — Cash Drawer tallied perfectly!'
                        : `Shift closed — Difference: ${formatCurrency(diff)}`
                )
            }
            setShowShiftModal(false)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not update shift')
        } finally {
            setShiftBusy(false)
        }
    }
    const labTestsEnabled = Boolean(settings?.labTestsEnabled)
    const [showHeldModal, setShowHeldModal] = useState(false)
    const [heldBills, setHeldBills] = useState(() => {
        try {
            const raw = localStorage.getItem(HELD_BILLS_KEY)
            return raw ? JSON.parse(raw) : []
        } catch {
            return []
        }
    })

    useEffect(() => {
        try {
            localStorage.setItem(HELD_BILLS_KEY, JSON.stringify(heldBills))
        } catch {
            // Ignore storage quota errors
        }
    }, [heldBills])

    useEffect(() => {
        loadRecentCustomers()
        loadTodayStats()
        loadCategories()
    }, [])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchMedicines()
        }, 200)
        return () => clearTimeout(timer)
    }, [searchTerm, categoryFilter, itemTypeFilter, fefoSort, page, limit])

    useEffect(() => {
        const term = customerQuery.trim()
        if (term.length < 2) {
            setCustomerResults([])
            return
        }

        const handler = setTimeout(async () => {
            try {
                setCustomerSearching(true)
                const response = await customerAPI.search(term)
                setCustomerResults(response.data || [])
            } catch (err) {
                setCustomerResults([])
            } finally {
                setCustomerSearching(false)
            }
        }, 300)

        return () => clearTimeout(handler)
    }, [customerQuery])

    const showMessage = (type, text) => {
        setNotice({ type, text })
        if (type === 'error') toast.error(text)
        else toast.success(text)
        setTimeout(() => setNotice(null), 4000)
    }

    const loadRecentCustomers = async () => {
        try {
            const response = await customerAPI.getAll({ limit: 5 })
            setRecentCustomers(response.data || [])
        } catch (err) {
            setRecentCustomers([])
        }
    }

    const loadTodayStats = async () => {
        try {
            const response = await saleAPI.getTodaysSales()
            setTodayStats({
                totalRevenue: response.data?.totalRevenue || 0,
                totalSales: response.data?.totalSales || 0,
            })
        } catch (err) {
            // Keep existing today stats on transient error
        }
    }

    const loadCategories = async () => {
        try {
            const response = await medicineAPI.getCategories()
            setCategories(response.data || [])
        } catch (err) {
            setCategories([])
        }
    }

    const fetchMedicines = async () => {
        try {
            const params = {
                search: searchTerm,
                page,
                limit,
                inStock: 'true',
                excludeExpired: 'true',
                sort: fefoSort ? 'fefo' : 'newest',
            }
            if (categoryFilter) params.category = categoryFilter
            if (!labTestsEnabled) {
                params.itemType = 'medicine'
            } else if (itemTypeFilter) {
                params.itemType = itemTypeFilter
            }
            const response = await medicineAPI.getAll(params)
            setMedicines(response.data?.data || [])
            setHighlightedIdx(0)
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
        } catch (err) {
            console.error('Failed to load medicines')
        }
    }

    useEffect(() => {
        searchInputRef.current?.focus()
    }, [])

    const focusCartItemQty = (medicineId) => {
        setTimeout(() => {
            const el = qtyInputRefs.current[medicineId]
            if (el) {
                el.focus()
                el.select()
            }
        }, 35)
    }

    const handleSearchKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            if (medicines.length > 0) {
                e.preventDefault()
                setHighlightedIdx((prev) => Math.min(medicines.length - 1, prev + 1))
            }
            return
        }
        if (e.key === 'ArrowUp') {
            if (medicines.length > 0) {
                e.preventDefault()
                setHighlightedIdx((prev) => Math.max(0, prev - 1))
            }
            return
        }
        if (e.key === 'Enter' && (searchTerm.trim() || medicines.length > 0)) {
            const term = searchTerm.trim().toLowerCase()
            const exactBarcode = term
                ? medicines.find((m) => (m.barcode || '').toLowerCase() === term)
                : null
            const targetMed = exactBarcode || medicines[highlightedIdx] || medicines[0]
            if (targetMed) {
                e.preventDefault()
                addToCart(targetMed)
                setSearchTerm('')
                setHighlightedIdx(0)
                if (!exactBarcode) {
                    focusCartItemQty(targetMed._id)
                }
            }
        }
    }

    const getEffectivePackPrice = (medicine, mode = saleMode) => {
        const isService = medicine.itemType === 'service'
        if (!isService && mode === 'wholesale' && settings?.wholesaleEnabled && Number(medicine.wholesalePrice || 0) > 0) {
            return Number(medicine.wholesalePrice)
        }
        return Number(medicine.price || 0)
    }

    const buildCartItem = (medicine, saleUnit = 'pack', qty = 1, modeOverride = saleMode) => {
        const isService = medicine.itemType === 'service'
        const defaultGst = isService ? 0 : (settings?.defaultGSTRate ?? 18)
        const gstRate = medicine.gstRate !== undefined && medicine.gstRate !== null ? medicine.gstRate : defaultGst
        const unitsPerPack = isService ? 1 : Math.max(1, Number(medicine.unitsPerPack || 1))
        const allowLooseSale = !isService && Boolean(medicine.allowLooseSale) && unitsPerPack > 1
        const isLoose = saleUnit === 'loose' && allowLooseSale
        const packMax = isService ? 99999 : Number(medicine.quantity || 0)
        const maxQty = isLoose ? Math.floor(packMax * unitsPerPack) : packMax
        const effectivePackPrice = getEffectivePackPrice(medicine, modeOverride)
        const unitPrice = isLoose
            ? Number((effectivePackPrice / unitsPerPack).toFixed(2))
            : effectivePackPrice

        return {
            medicineId: medicine._id,
            medicineName: medicine.name,
            itemType: isService ? 'service' : 'medicine',
            sampleType: medicine.sampleType || '',
            price: unitPrice,
            packPrice: effectivePackPrice,
            retailPackPrice: Number(medicine.price || 0),
            wholesalePackPrice: Number(medicine.wholesalePrice || 0),
            quantity: Math.min(Math.max(1, qty), Math.max(1, maxQty)),
            freeQuantity: 0,
            gstRate,
            maxQuantity: maxQty,
            packMaxQuantity: packMax,
            packType: isService ? 'Test' : (medicine.packType || 'Strip'),
            unitsPerPack,
            allowLooseSale,
            saleUnit: isLoose ? 'loose' : 'pack',
            category: medicine.category,
            batchNumber: isService ? '' : (medicine.batchNumber || ''),
            imageUrl: medicine.imageUrl || '',
        }
    }

    const getSiblingFefoBatches = (medicineName, excludeId) => {
        const target = String(medicineName || '').trim().toLowerCase()
        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)
        return medicines
            .filter(
                (m) =>
                    m._id !== excludeId &&
                    String(m.name || '').trim().toLowerCase() === target &&
                    Number(m.quantity || 0) > 0 &&
                    !m.isExpired &&
                    new Date(m.expiryDate) >= todayStart
            )
            .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate))
    }

    const addToCart = (medicine) => {
        setCart((prev) => {
            const existingItem = prev.find((item) => item.medicineId === medicine._id)
            if (existingItem) {
                const limit = existingItem.maxQuantity ?? medicine.quantity
                if (existingItem.quantity < limit) {
                    return prev.map((item) =>
                        item.medicineId === medicine._id
                            ? { ...item, quantity: item.quantity + 1 }
                            : item
                    )
                }

                // Multi-Batch Auto-Split: try next available FEFO batch of same medicine
                const siblings = getSiblingFefoBatches(medicine.name, medicine._id)
                for (const sib of siblings) {
                    const sibInCart = prev.find((i) => i.medicineId === sib._id)
                    const sibMax = sibInCart ? sibInCart.maxQuantity : Number(sib.quantity || 0)
                    const sibQty = sibInCart ? sibInCart.quantity : 0
                    if (sibQty < sibMax) {
                        showMessage(
                            'success',
                            `Auto-switched to next FEFO batch (B:${sib.batchNumber || 'N/A'}) for ${medicine.name}`
                        )
                        if (sibInCart) {
                            return prev.map((i) =>
                                i.medicineId === sib._id ? { ...i, quantity: i.quantity + 1 } : i
                            )
                        }
                        return [...prev, buildCartItem(sib, 'pack', 1)]
                    }
                }

                showMessage('error', `Only ${limit} in stock for ${medicine.name}`)
                return prev
            }
            return [...prev, buildCartItem(medicine, 'pack', 1)]
        })
    }

    const openSubstitutesModal = async (med) => {
        setSubstituteModal({ source: med, substitutes: [], loading: true })
        try {
            const { data } = await medicineAPI.getSubstitutes(med._id)
            setSubstituteModal({
                source: data?.source || med,
                substitutes: Array.isArray(data?.substitutes) ? data.substitutes : [],
                loading: false,
            })
        } catch {
            setSubstituteModal({ source: med, substitutes: [], loading: false })
            showMessage('error', 'Failed to load same-salt substitutes')
        }
    }

    const toggleCartItemUnit = (medicineId, nextUnit) => {
        setCart((prev) =>
            prev.map((item) => {
                if (item.medicineId !== medicineId || !item.allowLooseSale || item.unitsPerPack <= 1) {
                    return item
                }
                const isLoose = nextUnit === 'loose'
                const nextPrice = isLoose
                    ? Number((item.packPrice / item.unitsPerPack).toFixed(2))
                    : item.packPrice
                const nextMax = isLoose
                    ? Math.floor(item.packMaxQuantity * item.unitsPerPack)
                    : Math.floor(item.packMaxQuantity)
                const safeQty = Math.min(Math.max(1, item.quantity), Math.max(1, nextMax))
                return {
                    ...item,
                    saleUnit: isLoose ? 'loose' : 'pack',
                    price: nextPrice,
                    maxQuantity: nextMax,
                    quantity: safeQty,
                }
            })
        )
    }

    const removeFromCart = (medicineId) => {
        setCart(cart.filter((item) => item.medicineId !== medicineId))
    }

    const updateQuantity = (medicineId, newQuantity) => {
        const parsed = Number.isNaN(newQuantity) ? 1 : newQuantity
        setCart((prev) => {
            const targetItem = prev.find((i) => i.medicineId === medicineId)
            if (!targetItem) return prev

            const maxQty = targetItem.maxQuantity || 0
            if (!maxQty || parsed <= maxQty) {
                const safeQty = Math.min(Math.max(1, parsed), maxQty || 1)
                return prev.map((item) =>
                    item.medicineId === medicineId ? { ...item, quantity: safeQty } : item
                )
            }

            // Multi-Batch Auto-Split across FEFO sibling batches
            let remaining = parsed - maxQty
            let nextCart = prev.map((item) =>
                item.medicineId === medicineId ? { ...item, quantity: maxQty } : item
            )

            const siblings = getSiblingFefoBatches(targetItem.medicineName, medicineId)
            const splitBatches = []

            for (const sib of siblings) {
                if (remaining <= 0) break
                const wantLoose = targetItem.saleUnit === 'loose'
                const sibUpp = Math.max(1, Number(sib.unitsPerPack || 1))
                const sibAllowsLoose = Boolean(sib.allowLooseSale) && sibUpp > 1
                if (wantLoose && !sibAllowsLoose) continue

                const existingSib = nextCart.find((i) => i.medicineId === sib._id)
                const sibUnit = existingSib ? existingSib.saleUnit : wantLoose ? 'loose' : 'pack'
                if (wantLoose && sibUnit !== 'loose') continue

                const sibMax = existingSib
                    ? existingSib.maxQuantity
                    : sibUnit === 'loose'
                        ? Math.floor(Number(sib.quantity || 0) * sibUpp)
                        : Number(sib.quantity || 0)
                const sibCur = existingSib ? existingSib.quantity : 0
                const room = Math.max(0, sibMax - sibCur)
                if (room <= 0) continue

                const take = Math.min(remaining, room)
                remaining -= take
                splitBatches.push(sib.batchNumber || 'Batch')

                if (existingSib) {
                    nextCart = nextCart.map((i) =>
                        i.medicineId === sib._id ? { ...i, quantity: i.quantity + take } : i
                    )
                } else {
                    nextCart = [...nextCart, buildCartItem(sib, sibUnit, take)]
                }
            }

            if (splitBatches.length > 0 && remaining === 0) {
                showMessage(
                    'success',
                    `Auto-split ${targetItem.medicineName} across FEFO batches (${[targetItem.batchNumber, ...splitBatches].filter(Boolean).join(' → ')})`
                )
            } else if (splitBatches.length > 0 && remaining > 0) {
                showMessage(
                    'error',
                    `Auto-split across batches, max ${parsed - remaining} available for ${targetItem.medicineName}`
                )
            } else {
                showMessage('error', `Only ${maxQty} in stock for ${targetItem.medicineName}`)
            }

            return nextCart
        })
    }

    const gstMode = settings?.gstMode === 'inclusive' ? 'inclusive' : 'exclusive'

    const calculateSubtotal = () => {
        return cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
    }

    const getDiscountAmount = (sub) => {
        const val = Math.max(0, Number(discount || 0))
        if (discountType === 'flat') {
            return Math.min(sub, val)
        }
        return (sub * Math.min(100, val)) / 100
    }

    const calculateGST = () => {
        const subtotal = calculateSubtotal()
        const discountAmount = getDiscountAmount(subtotal)
        const discountFactor =
            subtotal > 0 ? Math.max(0, (subtotal - discountAmount) / subtotal) : 1

        return cart.reduce((sum, item) => {
            const lineDiscounted = item.price * item.quantity * discountFactor
            const gstRate =
                item.gstRate !== undefined && item.gstRate !== null
                    ? Number(item.gstRate)
                    : Number(settings?.defaultGSTRate ?? 18)
            const itemGST =
                gstMode === 'inclusive'
                    ? gstRate > 0
                        ? lineDiscounted - lineDiscounted / (1 + gstRate / 100)
                        : 0
                    : (lineDiscounted * gstRate) / 100
            return sum + itemGST
        }, 0)
    }

    const calculateTotal = () => {
        const subtotal = calculateSubtotal()
        const discountAmount = getDiscountAmount(subtotal)
        if (gstMode === 'inclusive') {
            return Math.max(0, subtotal - discountAmount)
        }
        const gst = calculateGST()
        return Math.max(0, subtotal - discountAmount + gst)
    }

    const updateFreeQuantity = (medicineId, nextFreeRaw) => {
        const parsed = Math.max(0, Number.isNaN(Number(nextFreeRaw)) ? 0 : Math.floor(Number(nextFreeRaw)))
        setCart((prev) =>
            prev.map((item) => {
                if (item.medicineId !== medicineId || item.itemType === 'service') return item
                const maxFree = Math.max(0, Number(item.maxQuantity || 0) - Number(item.quantity || 0))
                if (parsed > maxFree) {
                    showMessage('error', `Only ${maxFree} extra free units available in stock for ${item.medicineName}`)
                    return { ...item, freeQuantity: maxFree }
                }
                return { ...item, freeQuantity: parsed }
            })
        )
    }

    const handleCheckout = async () => {
        if (cart.length === 0) {
            showMessage('error', 'Cart is empty')
            return
        }

        const payableTotal = calculateTotal()
        if (paymentMethod === 'credit') {
            if (!settings?.creditKhataEnabled) {
                showMessage('error', 'Credit / Udhaar billing is disabled in Settings')
                return
            }
            if (!selectedCustomer?._id) {
                showMessage('error', 'Please select a registered customer/party for Credit (Udhaar) billing')
                return
            }
            const paidVal = Number(creditPaidNow || 0)
            if (Number.isNaN(paidVal) || paidVal < 0 || paidVal > payableTotal + 0.01) {
                showMessage('error', 'Advance / Paid amount must be between 0 and Total Payable')
                return
            }
        }
        let normalizedSplitPayload
        if (paymentMethod === 'split') {
            normalizedSplitPayload = splitPayments
                .map((row) => ({
                    method: row.method,
                    amount: Number(Number(row.amount || 0).toFixed(2)),
                }))
                .filter((row) => row.amount > 0)

            if (normalizedSplitPayload.length < 2) {
                showMessage('error', 'Enter amounts for at least 2 payment methods in Split mode')
                return
            }
            const splitSum = normalizedSplitPayload.reduce((acc, row) => acc + row.amount, 0)
            if (splitSum < payableTotal - 0.05) {
                showMessage('error', `Split total (${formatCurrency(splitSum)}) is short of ${formatCurrency(payableTotal)}`)
                return
            }
        }

        try {
            setLoading(true)
            const saleData = {
                items: cart.map((item) => ({
                    medicineId: item.medicineId,
                    quantity: item.quantity,
                    freeQuantity: Number(item.freeQuantity || 0),
                    price: item.price,
                    saleUnit: item.saleUnit || 'pack',
                })),
                totalAmount: payableTotal,
                paymentMethod,
                ...(normalizedSplitPayload ? { paymentBreakdown: normalizedSplitPayload } : {}),
                ...(paymentMethod === 'credit' ? { amountPaid: Number(Number(creditPaidNow || 0).toFixed(2)) } : {}),
                saleMode: settings?.wholesaleEnabled ? saleMode : 'retail',
                customerGstin: selectedCustomer?.gstin || '',
                customerDlNumber: selectedCustomer?.drugLicenseNumber || '',
                discount: getDiscountAmount(calculateSubtotal()),
                customerId: selectedCustomer?._id,
                customerName,
                customerEmail,
                customerPhone,
                doctorName,
                prescriptionNumber,
                prescriptionImageUrl,
            }

            const response = await saleAPI.create(saleData)
            setLastSale(response.data)
            setShowPDFOption(true)
            toast.success(`Bill ${response.data.billNumber} completed!`)
            setCart([])
            setDiscount(0)
            setCustomerQuery('')
            setCustomerResults([])
            setSelectedCustomer(null)
            setShowCustomerForm(false)
            setDoctorName('')
            setPrescriptionNumber('')
            setPrescriptionImageUrl('')
            setCashTendered('')
            setCreditPaidNow('')
            setPaymentMethod('cash')
            setSaleMode('retail')
            setSplitPayments([
                { method: 'cash', amount: '' },
                { method: 'digital', amount: '' },
            ])
            fetchMedicines()
            loadTodayStats()
        } catch (err) {
            showMessage('error', err.response?.data?.message || 'Failed to complete sale')
        } finally {
            setLoading(false)
        }
    }

    const handleDownloadPDF = async () => {
        try {
            const response = await saleAPI.downloadPDF(lastSale._id)
            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `Invoice_${lastSale.billNumber}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.parentNode.removeChild(link)
        } catch (err) {
            showMessage('error', 'Failed to download PDF')
        }
    }

    const handleSendEmail = async () => {
        if (!customerEmail) {
            showMessage('error', 'Please enter customer email')
            return
        }

        try {
            await saleAPI.sendEmail(lastSale._id, customerEmail)
            showMessage('success', 'Invoice sent to email!')
            setShowPDFOption(false)
        } catch (err) {
            showMessage('error', err.response?.data?.message || 'Failed to send email')
        }
    }

    const switchSaleMode = (nextMode) => {
        setSaleMode(nextMode)
        setCart((prev) =>
            prev.map((item) => {
                if (item.itemType === 'service') return item
                const nextPackPrice =
                    nextMode === 'wholesale' && Number(item.wholesalePackPrice || 0) > 0
                        ? Number(item.wholesalePackPrice)
                        : Number(item.retailPackPrice ?? item.packPrice ?? item.price)
                const isLoose = item.saleUnit === 'loose' && item.allowLooseSale && item.unitsPerPack > 1
                const nextPrice = isLoose
                    ? Number((nextPackPrice / item.unitsPerPack).toFixed(2))
                    : nextPackPrice
                return { ...item, packPrice: nextPackPrice, price: nextPrice }
            })
        )
    }

    const handleSelectCustomer = (customer) => {
        setSelectedCustomer(customer)
        setCustomerName(customer.name || '')
        setCustomerEmail(customer.email || '')
        setCustomerPhone(customer.phone || '')
        setCustomerQuery(customer.name || '')
        setCustomerResults([])
        setShowCustomerForm(false)
        if (settings?.wholesaleEnabled && customer.customerType === 'wholesale') {
            switchSaleMode('wholesale')
        }
    }

    const handleClearCustomer = () => {
        setSelectedCustomer(null)
        setCustomerName('')
        setCustomerEmail('')
        setCustomerPhone('')
        setCustomerQuery('')
        setCustomerResults([])
        setShowCustomerForm(true)
    }

    const handleCustomerFieldChange = (setter) => (event) => {
        if (selectedCustomer) {
            setSelectedCustomer(null)
        }
        setter(event.target.value)
    }

    const handleSaveCustomer = async () => {
        const name = customerName.trim()
        if (!name) {
            showMessage('error', 'Please enter customer name')
            return
        }

        try {
            setCustomerSearching(true)
            const response = await customerAPI.create({
                name,
                email: customerEmail,
                phone: customerPhone,
            })
            const savedCustomer = response.data
            setSelectedCustomer(savedCustomer)
            setCustomerName(savedCustomer.name || name)
            setCustomerEmail(savedCustomer.email || customerEmail)
            setCustomerPhone(savedCustomer.phone || customerPhone)
            setCustomerQuery(savedCustomer.name || name)
            setShowCustomerForm(false)
            setCustomerResults([])
            loadRecentCustomers()
            showMessage('success', 'Customer saved!')
        } catch (err) {
            showMessage('error', err.response?.data?.message || 'Failed to save customer')
        } finally {
            setCustomerSearching(false)
        }
    }

    const subtotal = calculateSubtotal()
    const gst = calculateGST()
    const discountAmount = getDiscountAmount(subtotal)
    const total = calculateTotal()

    const showNoCustomerResults =
        customerQuery.trim().length >= 2 &&
        !customerSearching &&
        customerResults.length === 0 &&
        !selectedCustomer

    const handleHoldBill = () => {
        if (cart.length === 0) {
            toast.warning('Cart is empty')
            return
        }
        const parked = {
            id: `HOLD-${Date.now()}`,
            createdAt: new Date().toISOString(),
            cart,
            discount,
            discountType,
            paymentMethod,
            selectedCustomer,
            customerName,
            customerEmail,
            customerPhone,
            doctorName,
            prescriptionNumber,
            total,
        }
        setHeldBills((prev) => [parked, ...prev])
        setCart([])
        setDiscount(0)
        setSelectedCustomer(null)
        setCustomerQuery('')
        setCustomerName('')
        setCustomerEmail('')
        setCustomerPhone('')
        setDoctorName('')
        setPrescriptionNumber('')
        setCashTendered('')
        toast.info(`Bill parked (${parked.cart.length} items)`)
    }

    const handleResumeHeldBill = async (held) => {
        if (cart.length > 0) {
            const ok = await confirm({
                title: 'Replace Active Cart?',
                message: 'Your current cart has items. Resuming this held bill will replace the current cart.',
                confirmLabel: 'Replace Cart',
                tone: 'warning',
            })
            if (!ok) return
        }
        setCart(held.cart || [])
        setDiscount(held.discount || 0)
        setDiscountType(held.discountType || 'percent')
        setPaymentMethod(held.paymentMethod || 'cash')
        setSelectedCustomer(held.selectedCustomer || null)
        setCustomerQuery(held.selectedCustomer?.name || held.customerName || '')
        setCustomerName(held.customerName || '')
        setCustomerEmail(held.customerEmail || '')
        setCustomerPhone(held.customerPhone || '')
        setDoctorName(held.doctorName || '')
        setPrescriptionNumber(held.prescriptionNumber || '')
        setHeldBills((prev) => prev.filter((item) => item.id !== held.id))
        setShowHeldModal(false)
        toast.success('Held bill resumed into cart')
    }

    const handleDeleteHeldBill = (heldId) => {
        setHeldBills((prev) => prev.filter((item) => item.id !== heldId))
        toast.info('Held bill removed')
    }

    useEffect(() => {
        const handleShortcuts = (e) => {
            if (e.key === 'F2') {
                e.preventDefault()
                searchInputRef.current?.focus()
                searchInputRef.current?.select()
            } else if (e.key === 'F4') {
                if (cart.length > 0 && !showPDFOption && !showHeldModal) {
                    e.preventDefault()
                    handleHoldBill()
                }
            } else if (e.key === 'F8' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
                if (cart.length > 0 && !loading && !showPDFOption && !showHeldModal) {
                    e.preventDefault()
                    handleCheckout()
                }
            } else if (e.key === 'F9') {
                if (showPDFOption && lastSale) {
                    e.preventDefault()
                    printThermalReceipt(lastSale, settings)
                }
            } else if (e.key === 'Escape' && showPDFOption) {
                e.preventDefault()
                setShowPDFOption(false)
                setLastSale(null)
                setTimeout(() => searchInputRef.current?.focus(), 40)
            } else if (e.altKey && e.key.toLowerCase() === 'c') {
                e.preventDefault()
                customerInputRef.current?.focus()
                customerInputRef.current?.select()
            } else if (e.altKey && e.key.toLowerCase() === 'd') {
                e.preventDefault()
                discountInputRef.current?.focus()
                discountInputRef.current?.select()
            } else if (e.altKey && e.key.toLowerCase() === 'm') {
                e.preventDefault()
                paymentSelectRef.current?.focus()
            }
        }
        window.addEventListener('keydown', handleShortcuts)
        return () => window.removeEventListener('keydown', handleShortcuts)
    })

    useEffect(() => {
        const goOnline = () => setIsOnline(true)
        const goOffline = () => setIsOnline(false)
        window.addEventListener('online', goOnline)
        window.addEventListener('offline', goOffline)
        return () => {
            window.removeEventListener('online', goOnline)
            window.removeEventListener('offline', goOffline)
        }
    }, [])

    const fefoThresholdMs = (Number(settings?.expiryAlertDays || 60) || 60) * 24 * 60 * 60 * 1000
    const isNearExpiry = (dateStr) => {
        if (!dateStr) return false
        const diff = new Date(dateStr).getTime() - Date.now()
        return diff >= 0 && diff <= fefoThresholdMs
    }

    return (
        <div className="page-shell">
            {!isOnline && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-rose-800">
                    <div className="flex items-center gap-2 font-semibold">
                        <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse shrink-0" />
                        <span>Network Offline — Server unreachable. Please reconnect before completing checkout.</span>
                    </div>
                </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">POS Billing</h1>
                    {settings?.wholesaleEnabled && (
                        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                            <button
                                type="button"
                                onClick={() => switchSaleMode('retail')}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                                    saleMode !== 'wholesale'
                                        ? 'bg-white text-slate-900 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Retail
                            </button>
                            <button
                                type="button"
                                onClick={() => switchSaleMode('wholesale')}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                                    saleMode === 'wholesale'
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Supply (PTR)
                            </button>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate('/sales?today=true')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100/70 transition"
                        title="View today's bills"
                    >
                        <span>Today:</span>
                        <strong className="font-mono">{formatCurrency(todayStats.totalRevenue)}</strong>
                        <span className="text-teal-600">• {todayStats.totalSales} bills →</span>
                    </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className={`pill text-[10px] ${gstMode === 'inclusive' ? 'bg-teal-50 text-teal-800 border-teal-200' : ''}`}>
                        {gstMode === 'inclusive' ? 'GST: MRP Incl.' : 'GST: Excl.'}
                    </span>
                    <span className="hidden md:inline-flex pill text-[10px]" title="Keyboard Billing: F2 Search, Arrows Pick, Enter Add/Next, Ctrl+Enter or F8 Save, F9 Print, Alt+C/D/M">
                        F2 Search • ↑↓ Pick • Enter Qty • Ctrl+Enter/F8 Save • F9 Print
                    </span>
                    <button
                        type="button"
                        onClick={handleOpenShiftModal}
                        className={`btn-secondary py-1 px-2.5 text-xs ${
                            activeShift
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-700'
                        }`}
                        title="Open / Close Staff Cash Drawer Shift"
                    >
                        {activeShift
                            ? `Shift Open • Exp ${formatCurrency(activeShift.expectedCash || 0)}`
                            : 'Open Shift'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowHeldModal(true)}
                        className={`btn-secondary py-1 px-2.5 text-xs ${heldBills.length > 0 ? 'border-amber-300 bg-amber-50 text-amber-800' : ''}`}
                    >
                        Held Bills ({heldBills.length})
                    </button>
                </div>
            </div>

            {notice && (
                <div
                    className={`px-4 py-3 rounded-xl border text-sm font-medium ${notice.type === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                >
                    {notice.text}
                </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-1.5 items-start">
                <div className="surface-card p-2.5 flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <h2 className="section-title text-sm sm:text-base text-slate-900">Medicine Catalog</h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setFefoSort((prev) => !prev)
                                    setPage(1)
                                }}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${fefoSort
                                        ? 'bg-teal-50 text-teal-800 border-teal-300'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                title="First Expiry First Out: sort nearest expiry batches first"
                            >
                                {fefoSort ? 'FEFO: Nearest Expiry' : 'Sort: Newest'}
                            </button>
                            <span className="text-[11px] font-medium text-slate-500">
                                {pagination.total} active items
                            </span>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Search by medicine, salt, batch, category, or scan barcode (F2)"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value)
                                setPage(1)
                            }}
                            onKeyDown={handleSearchKeyDown}
                            className="input-field flex-1"
                        />
                        {labTestsEnabled && (
                            <select
                                value={itemTypeFilter}
                                onChange={(e) => {
                                    setItemTypeFilter(e.target.value)
                                    setPage(1)
                                }}
                                className="input-field sm:w-36"
                            >
                                <option value="">All Items</option>
                                <option value="medicine">Medicines</option>
                                <option value="service">Lab Tests</option>
                            </select>
                        )}
                        <select
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value)
                                setPage(1)
                            }}
                            className="input-field sm:w-44"
                        >
                            <option value="">All Categories</option>
                            {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>
                        {(searchTerm || categoryFilter) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchTerm('')
                                    setCategoryFilter('')
                                    setPage(1)
                                }}
                                className="btn-secondary shrink-0"
                            >
                                Clear
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 content-start mt-2">
                        {medicines.length === 0 ? (
                            <div className="col-span-full text-center py-6 text-xs text-slate-400">
                                No active, in-stock medicines match your search.
                            </div>
                        ) : (
                            medicines.map((med, idx) => {
                                const cartQty = cart.find((c) => c.medicineId === med._id)?.quantity || 0
                                const isHighlighted = idx === highlightedIdx && Boolean(searchTerm.trim())
                                return (
                                    <div
                                        key={med._id}
                                        className={`border rounded-xl p-2.5 flex flex-col justify-between gap-2 transition ${isHighlighted
                                                ? 'border-teal-500 ring-2 ring-teal-500/40 bg-teal-50/30'
                                                : cartQty > 0
                                                    ? 'border-teal-300 bg-teal-50/20'
                                                    : 'border-slate-200 bg-white hover:border-teal-300'
                                            }`}
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-start justify-between gap-1.5">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    {med.imageUrl ? (
                                                        <img
                                                            src={resolveMediaUrl(med.imageUrl)}
                                                            alt={med.name}
                                                            className="h-10 w-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                                                        />
                                                    ) : (
                                                        <span className="h-10 w-10 rounded-lg border border-slate-200/80 bg-slate-50/80 flex items-center justify-center shrink-0">
                                                            <MedicinePackIcon
                                                                name={med.name}
                                                                category={med.category}
                                                                packType={med.packType}
                                                                itemType={med.itemType}
                                                                className="h-7 w-7"
                                                            />
                                                        </span>
                                                    )}
                                                    <p className="font-semibold text-[13px] text-slate-900 leading-snug truncate" title={med.name}>
                                                        {med.name}
                                                    </p>
                                                </div>
                                                {med.itemType === 'service' ? (
                                                    <span className="badge bg-sky-50 text-sky-700 border border-sky-200 text-[10px] shrink-0">
                                                        Lab Test
                                                    </span>
                                                ) : (
                                                    med.scheduleType &&
                                                    med.scheduleType !== 'OTC' && (
                                                        <span className="badge badge-warning text-[10px] shrink-0">
                                                            Rx {med.scheduleType}
                                                        </span>
                                                    )
                                                )}
                                            </div>
                                            <p className="text-[10px] text-slate-500 truncate">
                                                {med.itemType === 'service'
                                                    ? [med.sampleType && `Sample: ${med.sampleType}`, med.turnaroundTime].filter(Boolean).join(' • ') || med.category || 'Diagnostic'
                                                    : med.genericSalt || med.category || 'General'}
                                            </p>
                                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                <div className="flex items-baseline gap-1 min-w-0 whitespace-nowrap">
                                                    <p className="font-mono tabular-nums text-sm font-bold text-teal-700 whitespace-nowrap">
                                                        {formatCurrency(getEffectivePackPrice(med))}
                                                    </p>
                                                    {med.itemType !== 'service' && (
                                                        <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">
                                                            / {med.packType || 'Strip'}
                                                            {Number(med.unitsPerPack || 1) > 1 ? ` (${med.unitsPerPack})` : ''}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1">
                                                    {med.itemType !== 'service' && med.allowLooseSale && Number(med.unitsPerPack || 1) > 1 && (
                                                        <span className="pill bg-teal-50 text-teal-700 text-[10px]" title={`1 ${med.packType || 'Strip'} = ${med.unitsPerPack} units`}>
                                                            {formatCurrency(Number(med.price) / Number(med.unitsPerPack))}/tab
                                                        </span>
                                                    )}
                                                    {med.rackLocation && (
                                                        <span className="pill text-[10px]">Rack {med.rackLocation}</span>
                                                    )}
                                                    {med.itemType !== 'service' && med.genericSalt && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openSubstitutesModal(med)}
                                                            className="pill bg-sky-50 text-sky-700 hover:bg-sky-100 text-[10px] font-semibold cursor-pointer transition"
                                                            title={`Find other brands with ${med.genericSalt}`}
                                                        >
                                                            Substitutes
                                                        </button>
                                                    )}
                                                    {med.itemType !== 'service' && fefoSort && isNearExpiry(med.expiryDate) && (
                                                        <span className="pill bg-amber-50 text-amber-700 text-[10px]">
                                                            Sell First
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {med.itemType === 'service' ? (
                                                <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
                                                    <span>Service • GST {med.gstRate ?? 0}%</span>
                                                    {med.normalRange && <span className="truncate max-w-[130px]" title={med.normalRange}>Ref: {med.normalRange}</span>}
                                                </div>
                                            ) : (
                                                <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
                                                    <span title={Number(med.unitsPerPack || 1) > 1 ? `1 ${med.packType || 'Strip'} = ${med.unitsPerPack} units` : undefined}>
                                                        Stock:{' '}
                                                        <strong className={med.reorderLevel !== undefined && med.quantity <= med.reorderLevel ? 'text-amber-600' : 'text-slate-700'}>
                                                            {med.quantity}
                                                        </strong>{' '}
                                                        <span className="text-[10px] text-slate-500">
                                                            {med.packType || 'Strip'}
                                                        </span>
                                                    </span>
                                                    {med.batchNumber && (
                                                        <span className="font-mono text-[10px] text-slate-600 truncate" title={`Batch ${med.batchNumber}`}>
                                                            B:{med.batchNumber}
                                                        </span>
                                                    )}
                                                    <span className="shrink-0">Exp: {new Date(med.expiryDate).toLocaleDateString()}</span>
                                                </div>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => addToCart(med)}
                                            className="btn-primary py-1.5 w-full"
                                        >
                                            {med.itemType === 'service'
                                                ? cartQty > 0 ? `+ Add Test (${cartQty} in cart)` : '+ Add Test'
                                                : cartQty > 0
                                                    ? `+ Add 1 ${med.packType || 'Strip'} (${cartQty} in cart)`
                                                    : `+ Add 1 ${med.packType || 'Strip'}${Number(med.unitsPerPack || 1) > 1 ? ` (${med.unitsPerPack} units)` : ''}`}
                                        </button>
                                    </div>
                                )
                            })
                        )}
                    </div>
                    <div className="mt-2">
                        <Pagination
                            page={page}
                            totalPages={pagination.totalPages}
                            total={pagination.total}
                            limit={limit}
                            limitOptions={[6, 9, 12, 18]}
                            onPageChange={setPage}
                            onLimitChange={(nextLimit) => {
                                setLimit(nextLimit)
                                setPage(1)
                            }}
                        />
                    </div>
                </div>

                <div className="surface-card p-2 flex flex-col gap-2 xl:sticky xl:top-14">
                    {/* Customer (compact) */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="section-title text-sm text-slate-900">Customer</h2>
                            {selectedCustomer ? (
                                <span className="badge-success">Selected</span>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setShowCustomerForm((prev) => !prev)}
                                    className="ghost-button text-[11px] py-0.5 px-2"
                                >
                                    {showCustomerForm ? 'Close' : '+ New'}
                                </button>
                            )}
                        </div>

                        <div className="relative">
                            <input
                                ref={customerInputRef}
                                type="text"
                                placeholder="Customer name, email, or phone (Alt+C)"
                                value={customerQuery}
                                onChange={(e) => setCustomerQuery(e.target.value)}
                                className="input-field"
                            />
                            {customerSearching && (
                                <span className="absolute right-2.5 top-2 text-[11px] text-slate-400">Searching...</span>
                            )}
                            {customerResults.length > 0 && (
                                <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg max-h-44 overflow-y-auto">
                                    {customerResults.map((customer) => (
                                        <button
                                            key={customer._id}
                                            type="button"
                                            onClick={() => handleSelectCustomer(customer)}
                                            className="w-full text-left px-3 py-2 hover:bg-teal-50/70 transition border-b border-slate-100 last:border-b-0"
                                        >
                                            <div className="text-xs font-semibold text-slate-900">{customer.name}</div>
                                            <div className="text-[11px] text-slate-500">
                                                {customer.email || customer.phone || 'No contact details'}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {showNoCustomerResults && (
                            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 flex items-center justify-between gap-2">
                                <span>No customer found.</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!customerName) setCustomerName(customerQuery)
                                        setShowCustomerForm(true)
                                    }}
                                    className="btn-secondary py-0.5 px-2 text-[11px]"
                                >
                                    Add customer
                                </button>
                            </div>
                        )}

                        {!selectedCustomer && customerQuery.trim().length === 0 && recentCustomers.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                                <span className="text-[11px] font-semibold text-slate-400 shrink-0">Recent:</span>
                                {recentCustomers.slice(0, 3).map((customer) => (
                                    <button
                                        key={customer._id}
                                        type="button"
                                        onClick={() => handleSelectCustomer(customer)}
                                        title={customer.email || customer.phone || customer.name}
                                        className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 text-[11px] font-medium text-slate-700 hover:text-teal-800 transition truncate max-w-[120px] shrink-0"
                                    >
                                        {customer.name}
                                    </button>
                                ))}
                            </div>
                        )}

                        {selectedCustomer && (
                            <div className="rounded-lg border border-teal-200 bg-teal-50/40 px-2.5 py-1.5 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="text-xs font-semibold text-slate-900 truncate">{selectedCustomer.name}</div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                        {selectedCustomer.email || selectedCustomer.phone || 'No contact'}
                                    </div>
                                </div>
                                <button type="button" onClick={handleClearCustomer} className="ghost-button text-[11px] py-0.5 px-2">
                                    Change
                                </button>
                            </div>
                        )}

                        {showCustomerForm && !selectedCustomer && (
                            <div className="grid grid-cols-1 gap-2 pt-1">
                                <input
                                    type="text"
                                    placeholder="Customer name"
                                    value={customerName}
                                    onChange={handleCustomerFieldChange(setCustomerName)}
                                    className="input-field"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="email"
                                        placeholder="Email (optional)"
                                        value={customerEmail}
                                        onChange={handleCustomerFieldChange(setCustomerEmail)}
                                        className="input-field"
                                    />
                                    <input
                                        type="tel"
                                        placeholder="Phone (optional)"
                                        value={customerPhone}
                                        onChange={handleCustomerFieldChange(setCustomerPhone)}
                                        className="input-field"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSaveCustomer}
                                    className="btn-secondary w-full py-1"
                                >
                                    Save Customer
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Doctor / Prescription (Collapsible Optional) */}
                    <div className="border-t border-slate-100 pt-2">
                        <button
                            type="button"
                            onClick={() => setShowRxDetails((prev) => !prev)}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 hover:bg-teal-50/50 hover:border-teal-300/70 text-xs transition"
                        >
                            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                                <span>{showRxDetails ? '−' : '+'}</span>
                                <span>Doctor &amp; Rx Photo</span>
                                <span className="text-[10px] font-normal text-slate-400">(Optional)</span>
                            </span>
                            <span className="text-[11px] font-medium text-teal-700">
                                {doctorName || prescriptionNumber || prescriptionImageUrl
                                    ? 'Added'
                                    : showRxDetails
                                        ? 'Hide'
                                        : 'Show'}
                            </span>
                        </button>

                        {showRxDetails && (
                            <div className="mt-2 space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="text"
                                        placeholder="Doctor name (optional)"
                                        value={doctorName}
                                        onChange={(e) => setDoctorName(e.target.value)}
                                        className="input-field"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Rx / Prescription #"
                                        value={prescriptionNumber}
                                        onChange={(e) => setPrescriptionNumber(e.target.value)}
                                        className="input-field"
                                    />
                                </div>
                                <ImageUploadField
                                    label="Prescription Photo (Optional)"
                                    hint="Attach doctor slip for Schedule H/H1/X bills (PNG/JPG/WEBP • max 3MB)"
                                    folder="prescriptions"
                                    compact
                                    value={prescriptionImageUrl}
                                    onChange={setPrescriptionImageUrl}
                                />
                            </div>
                        )}
                    </div>

                    {/* Shopping Cart */}
                    <div className="border-t border-slate-100 pt-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="section-title text-sm text-slate-900">Shopping Cart</h2>
                            <div className="flex items-center gap-1.5">
                                <span className="pill">{cart.length} items</span>
                                {cart.length > 0 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleHoldBill}
                                            className="ghost-button text-[11px] py-0.5 px-2 text-amber-700 border-amber-200 hover:bg-amber-50"
                                            title="Park bill for later (F4)"
                                        >
                                            Hold
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCart([])}
                                            className="ghost-button text-[11px] py-0.5 px-2"
                                        >
                                            Clear
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2 max-h-44 overflow-y-auto custom-scrollbar pr-1">
                            {cart.length === 0 ? (
                                <div className="text-center text-xs text-slate-400 py-4 border border-dashed border-slate-200 rounded-lg">
                                    Cart is empty
                                </div>
                            ) : (
                                cart.map((item) => (
                                    <div key={item.medicineId} className="border border-slate-200 rounded-lg p-2 bg-slate-50/50 animate-list-item transition-colors hover:border-teal-200">
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                {item.imageUrl && (
                                                    <img
                                                        src={resolveMediaUrl(item.imageUrl)}
                                                        alt={item.medicineName}
                                                        className="h-8 w-8 rounded-md object-cover border border-slate-200 bg-white shrink-0"
                                                    />
                                                )}
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-xs text-slate-900 truncate">
                                                        {item.medicineName}
                                                    </p>
                                                    <p className="font-mono text-[11px] text-slate-500 truncate">
                                                        {formatCurrency(item.price)} × {item.quantity}{' '}
                                                        {item.itemType === 'service'
                                                            ? 'Test'
                                                            : item.saleUnit === 'loose'
                                                                ? 'Tab'
                                                                : `${item.packType || 'Strip'}${item.unitsPerPack > 1 ? ` (${item.unitsPerPack})` : ''}`}
                                                        {Number(item.freeQuantity || 0) > 0 ? ` + ${item.freeQuantity} Free` : ''}{' '}
                                                        • GST {item.gstRate}%
                                                        {item.batchNumber ? ` • B:${item.batchNumber}` : ''}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeFromCart(item.medicineId)}
                                                className="text-rose-600 text-[11px] font-semibold hover:text-rose-800 shrink-0"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                        <div className="mt-1.5 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(item.medicineId, item.quantity - 1)}
                                                    className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 font-semibold text-xs"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    ref={(el) => {
                                                        if (el) qtyInputRefs.current[item.medicineId] = el
                                                        else delete qtyInputRefs.current[item.medicineId]
                                                    }}
                                                    type="number"
                                                    min="1"
                                                    value={item.quantity}
                                                    onFocus={(e) => e.target.select()}
                                                    onChange={(e) => updateQuantity(item.medicineId, parseInt(e.target.value, 10))}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault()
                                                            searchInputRef.current?.focus()
                                                            searchInputRef.current?.select()
                                                        } else if (e.key === 'Delete') {
                                                            e.preventDefault()
                                                            removeFromCart(item.medicineId)
                                                            searchInputRef.current?.focus()
                                                        }
                                                    }}
                                                    className="input-field w-12 text-center py-0.5 text-xs font-mono"
                                                    title="Type Qty & press Enter for next medicine"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(item.medicineId, item.quantity + 1)}
                                                    className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 font-semibold text-xs"
                                                >
                                                    +
                                                </button>
                                                {item.allowLooseSale && item.unitsPerPack > 1 ? (
                                                    <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 ml-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleCartItemUnit(item.medicineId, 'pack')}
                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                                                item.saleUnit !== 'loose'
                                                                    ? 'bg-teal-600 text-white'
                                                                    : 'text-slate-600 hover:text-slate-900'
                                                            }`}
                                                        >
                                                            {item.packType || 'Strip'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleCartItemUnit(item.medicineId, 'loose')}
                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                                                                item.saleUnit === 'loose'
                                                                    ? 'bg-teal-600 text-white'
                                                                    : 'text-slate-600 hover:text-slate-900'
                                                            }`}
                                                        >
                                                            Tab
                                                        </button>
                                                    </div>
                                                ) : (
                                                    item.itemType !== 'service' && (
                                                        <span className="pill text-[10px] ml-1">
                                                            {item.packType || 'Strip'}
                                                            {item.unitsPerPack > 1 ? ` (${item.unitsPerPack})` : ''}
                                                        </span>
                                                    )
                                                )}
                                                {(saleMode === 'wholesale' || settings?.purchaseSchemeEnabled) && item.itemType !== 'service' && (
                                                    <label className="inline-flex items-center gap-1 ml-1 text-[10px] font-semibold text-emerald-700" title="Scheme Free Qty (e.g. 10+1 Free)">
                                                        <span>+Free</span>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            value={item.freeQuantity || 0}
                                                            onFocus={(e) => e.target.select()}
                                                            onChange={(e) => updateFreeQuantity(item.medicineId, e.target.value)}
                                                            className="input-field w-11 text-center py-0.5 text-[11px] font-mono bg-emerald-50/40 border-emerald-200"
                                                        />
                                                    </label>
                                                )}
                                            </div>
                                            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                                                {formatCurrency(item.price * item.quantity)}
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Totals & Checkout */}
                    <div ref={checkoutRef} className="mt-auto border-t border-slate-100 pt-2.5 space-y-2.5">
                        <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between">
                                <span className="text-slate-500">
                                    {gstMode === 'inclusive' ? 'MRP Subtotal' : 'Subtotal'}
                                </span>
                                <span className="font-mono tabular-nums font-medium">{formatCurrency(subtotal)}</span>
                            </div>
                            {gstMode === 'inclusive' && gst > 0 && (
                                <div className="flex justify-between text-slate-500">
                                    <span>Taxable Value</span>
                                    <span className="font-mono tabular-nums font-medium">
                                        {formatCurrency(Math.max(0, total - gst))}
                                    </span>
                                </div>
                            )}
                            <div className="flex justify-between text-teal-700">
                                <span>{gstMode === 'inclusive' ? 'GST (Incl. CGST/SGST)' : 'GST (CGST + SGST)'}</span>
                                <span className="font-mono tabular-nums font-semibold">{formatCurrency(gst)}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 items-end pt-1">
                                <div>
                                    <div className="flex items-center justify-between gap-1 mb-1">
                                        <label className="field-label">
                                            Discount {discountType === 'percent' ? '%' : `(${settings?.currency || 'INR'})`}
                                        </label>
                                        <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (discountType !== 'percent') {
                                                        setDiscountType('percent')
                                                        setDiscount(0)
                                                    }
                                                }}
                                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition ${
                                                    discountType === 'percent'
                                                        ? 'bg-teal-600 text-white'
                                                        : 'text-slate-600 hover:text-slate-900'
                                                }`}
                                            >
                                                %
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (discountType !== 'flat') {
                                                        setDiscountType('flat')
                                                        setDiscount(0)
                                                    }
                                                }}
                                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition ${
                                                    discountType === 'flat'
                                                        ? 'bg-teal-600 text-white'
                                                        : 'text-slate-600 hover:text-slate-900'
                                                }`}
                                            >
                                                {settings?.currency || 'INR'}
                                            </button>
                                        </div>
                                    </div>
                                    <input
                                        ref={discountInputRef}
                                        type="number"
                                        min="0"
                                        max={discountType === 'percent' ? 100 : subtotal || undefined}
                                        step={discountType === 'percent' ? '1' : '0.01'}
                                        value={discount}
                                        onChange={(e) => {
                                            const raw = Math.max(0, parseFloat(e.target.value) || 0)
                                            if (discountType === 'percent') {
                                                setDiscount(Math.min(100, raw))
                                            } else {
                                                setDiscount(subtotal > 0 ? Math.min(subtotal, raw) : raw)
                                            }
                                        }}
                                        className="input-field font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Payment (Alt+M)</label>
                                    <select
                                        ref={paymentSelectRef}
                                        value={paymentMethod}
                                        onChange={(e) => {
                                            setPaymentMethod(e.target.value)
                                            if (e.target.value !== 'cash') setCashTendered('')
                                        }}
                                        className="input-field"
                                    >
                                        <option value="cash">Cash</option>
                                        <option value="card">Card</option>
                                        <option value="digital">Digital</option>
                                        <option value="cheque">Cheque</option>
                                        <option value="split">Split (Cash + UPI/Card)</option>
                                        {settings?.creditKhataEnabled && (
                                            <option value="credit">Credit / Udhaar</option>
                                        )}
                                    </select>
                                </div>
                            </div>
                            {paymentMethod === 'credit' && total > 0 && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 space-y-2">
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-bold uppercase tracking-wider text-amber-800">
                                            Credit / Udhaar Billing
                                        </span>
                                        {selectedCustomer?._id ? (
                                            <span className="font-semibold text-teal-700 truncate max-w-[150px]">
                                                {selectedCustomer.name}
                                            </span>
                                        ) : (
                                            <span className="font-semibold text-rose-600">
                                                Select customer above!
                                            </span>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 items-end">
                                        <div>
                                            <label className="field-label mb-1">Paid Now (Advance)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                max={total}
                                                step="0.01"
                                                placeholder="0.00"
                                                value={creditPaidNow}
                                                onChange={(e) => setCreditPaidNow(e.target.value)}
                                                className="input-field font-mono bg-white"
                                            />
                                        </div>
                                        <div className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-right">
                                            <p className="text-[10px] font-semibold uppercase text-slate-400">
                                                Udhaar Due
                                            </p>
                                            <p className="font-mono tabular-nums text-xs font-bold text-rose-600">
                                                {formatCurrency(Math.max(0, total - Number(creditPaidNow || 0)))}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {paymentMethod === 'split' && total > 0 && (
                                <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-2.5 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                            Split Payment Breakdown
                                        </span>
                                        {splitPayments.length < 4 && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSplitPayments((prev) => [
                                                        ...prev,
                                                        { method: 'card', amount: '' },
                                                    ])
                                                }
                                                className="text-[11px] font-semibold text-teal-700 hover:underline"
                                            >
                                                + Add Mode
                                            </button>
                                        )}
                                    </div>
                                    <div className="space-y-1.5">
                                        {splitPayments.map((row, idx) => {
                                            const otherSum = splitPayments.reduce(
                                                (sum, r, i) => (i === idx ? sum : sum + Number(r.amount || 0)),
                                                0
                                            )
                                            const remainingForRow = Math.max(0, Number((total - otherSum).toFixed(2)))
                                            return (
                                                <div key={idx} className="flex items-center gap-1.5">
                                                    <select
                                                        value={row.method}
                                                        onChange={(e) =>
                                                            setSplitPayments((prev) =>
                                                                prev.map((r, i) =>
                                                                    i === idx ? { ...r, method: e.target.value } : r
                                                                )
                                                            )
                                                        }
                                                        className="input-field py-1 text-xs w-28"
                                                    >
                                                        <option value="cash">Cash</option>
                                                        <option value="digital">Digital / UPI</option>
                                                        <option value="card">Card</option>
                                                        <option value="cheque">Cheque</option>
                                                    </select>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        placeholder="0.00"
                                                        value={row.amount}
                                                        onChange={(e) =>
                                                            setSplitPayments((prev) =>
                                                                prev.map((r, i) =>
                                                                    i === idx ? { ...r, amount: e.target.value } : r
                                                                )
                                                            )
                                                        }
                                                        className="input-field py-1 text-xs font-mono flex-1"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSplitPayments((prev) =>
                                                                prev.map((r, i) =>
                                                                    i === idx
                                                                        ? { ...r, amount: remainingForRow.toFixed(2) }
                                                                        : r
                                                                )
                                                            )
                                                        }
                                                        className="px-2 py-1 rounded border border-teal-200 bg-white text-[10px] font-semibold text-teal-700 hover:bg-teal-50"
                                                        title="Fill remaining balance"
                                                    >
                                                        Bal
                                                    </button>
                                                    {splitPayments.length > 2 && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setSplitPayments((prev) =>
                                                                    prev.filter((_, i) => i !== idx)
                                                                )
                                                            }
                                                            className="text-rose-500 text-xs font-bold px-1 hover:text-rose-700"
                                                            title="Remove"
                                                        >
                                                            ×
                                                        </button>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                    {(() => {
                                        const splitSum = splitPayments.reduce(
                                            (sum, r) => sum + Number(r.amount || 0),
                                            0
                                        )
                                        const diff = Number((splitSum - total).toFixed(2))
                                        return (
                                            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-teal-200/70">
                                                <span className="text-slate-600">
                                                    Split Total: <strong className="font-mono">{formatCurrency(splitSum)}</strong>
                                                </span>
                                                <span
                                                    className={`font-semibold font-mono ${
                                                        diff >= -0.05 ? 'text-emerald-700' : 'text-rose-600'
                                                    }`}
                                                >
                                                    {diff >= -0.05
                                                        ? diff > 0.05
                                                            ? `Change: ${formatCurrency(diff)}`
                                                            : 'Matched ✓'
                                                        : `Short: ${formatCurrency(Math.abs(diff))}`}
                                                </span>
                                            </div>
                                        )
                                    })()}
                                </div>
                            )}
                            {paymentMethod === 'cash' && total > 0 && (
                                <div className="grid grid-cols-2 gap-2 items-end pt-0.5">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="field-label">Cash Received</label>
                                            <button
                                                type="button"
                                                onClick={() => setCashTendered(total.toFixed(2))}
                                                className="text-[10px] font-semibold text-teal-700 hover:underline"
                                            >
                                                Exact
                                            </button>
                                        </div>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder={total.toFixed(2)}
                                            value={cashTendered}
                                            onChange={(e) => setCashTendered(e.target.value)}
                                            className="input-field font-mono"
                                        />
                                    </div>
                                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right">
                                        <p className="text-[10px] font-semibold uppercase text-slate-400">
                                            {cashTendered !== '' && Number(cashTendered) < total ? 'Short' : 'Change'}
                                        </p>
                                        <p
                                            className={`font-mono tabular-nums text-xs font-bold ${cashTendered === ''
                                                    ? 'text-slate-500'
                                                    : Number(cashTendered) >= total
                                                        ? 'text-emerald-700'
                                                        : 'text-rose-600'
                                                }`}
                                        >
                                            {cashTendered === ''
                                                ? formatCurrency(0)
                                                : formatCurrency(Math.abs(Number(cashTendered) - total))}
                                        </p>
                                    </div>
                                </div>
                            )}
                            {discountAmount > 0 && (
                                <div className="flex justify-between text-[11px] text-rose-600">
                                    <span>Discount Applied</span>
                                    <span className="font-mono tabular-nums">-{formatCurrency(discountAmount)}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-sm font-bold border-t border-slate-200 pt-2">
                                <span>Total Payable</span>
                                <span className="font-mono tabular-nums text-teal-700">{formatCurrency(total)}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={handleCheckout}
                            disabled={loading || cart.length === 0}
                            className="btn-primary w-full py-2"
                        >
                            {loading ? 'Processing...' : 'Complete Checkout'}
                        </button>
                    </div>
                </div>
            </div>

            {showPDFOption && lastSale && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="surface-card p-5 max-w-md w-full space-y-4">
                        <div>
                            <p className="field-label">Invoice Ready</p>
                            <h2 className="section-title text-xl text-slate-900 mt-1">Sale Completed</h2>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Bill Number</span>
                                <span className="font-mono font-semibold text-slate-900">{lastSale.billNumber}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Total Amount</span>
                                <span className="font-mono font-bold text-teal-700">{formatCurrency(lastSale.totalAmount)}</span>
                            </div>
                        </div>
                        <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => printThermalReceipt(lastSale, settings)}
                                    className="btn-dark w-full"
                                >
                                    Print Receipt (80mm) [F9]
                                </button>
                                <button type="button" onClick={handleDownloadPDF} className="btn-primary w-full">
                                    Download PDF Invoice
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => shareBillOnWhatsApp(lastSale, settings, customerPhone)}
                                className="btn-success w-full"
                            >
                                Share Bill on WhatsApp
                            </button>
                            {settings?.emailEnabled && (
                                <div className="space-y-1.5">
                                    <label className="field-label">Send to Email</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="email"
                                            placeholder="Enter email"
                                            value={customerEmail}
                                            onChange={(e) => setCustomerEmail(e.target.value)}
                                            className="input-field"
                                        />
                                        <button type="button" onClick={handleSendEmail} className="btn-success">
                                            Send
                                        </button>
                                    </div>
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setShowPDFOption(false)
                                    setLastSale(null)
                                    setCustomerName('')
                                    setCustomerEmail('')
                                    setCustomerPhone('')
                                    setSelectedCustomer(null)
                                    setShowCustomerForm(false)
                                }}
                                className="btn-secondary w-full"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Modal
                open={showHeldModal}
                onClose={() => setShowHeldModal(false)}
                maxWidth="max-w-lg"
                eyebrow="Counter Queue"
                title={`Held / Parked Bills (${heldBills.length})`}
                subtitle="Resume a parked bill into the active cart or remove it."
            >
                {heldBills.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 text-center">
                        No bills are currently on hold. Click Hold (or press F4) while items are in the cart.
                    </p>
                ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                        {heldBills.map((held) => (
                            <div
                                key={held.id}
                                className="border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                        {held.selectedCustomer?.name || held.customerName || 'Walk-in Customer'}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {held.cart?.length || 0} items •{' '}
                                        <span className="font-mono font-semibold text-teal-700">
                                            {formatCurrency(held.total)}
                                        </span>{' '}
                                        • {new Date(held.createdAt).toLocaleTimeString()}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => handleResumeHeldBill(held)}
                                        className="btn-primary py-1 px-2.5 text-xs"
                                    >
                                        Resume
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteHeldBill(held.id)}
                                        className="btn-secondary py-1 px-2.5 text-xs text-rose-600"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Modal>

            <Modal
                open={Boolean(substituteModal)}
                onClose={() => setSubstituteModal(null)}
                maxWidth="max-w-2xl"
                eyebrow="Generic Salt Match"
                title={`Same-Salt Substitutes — ${substituteModal?.source?.name || ''}`}
            >
                {substituteModal && (
                    <div className="space-y-3">
                        <div className="rounded-xl border border-sky-200 bg-sky-50/50 px-3 py-2 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                            <span>
                                Salt / Composition:{' '}
                                <strong className="text-sky-900">
                                    {substituteModal.source?.genericSalt || 'Not specified'}
                                </strong>
                            </span>
                            <span className="font-mono font-semibold text-slate-800">
                                Original: {formatCurrency(substituteModal.source?.price || 0)}
                            </span>
                        </div>

                        {substituteModal.loading ? (
                            <p className="text-xs text-slate-500 py-6 text-center">Searching in-stock alternatives...</p>
                        ) : substituteModal.substitutes.length === 0 ? (
                            <div className="text-center py-6 space-y-1">
                                <p className="text-sm font-semibold text-slate-700">No in-stock substitutes found</p>
                                <p className="text-xs text-slate-400">
                                    No other active, non-expired brands with matching generic salt are currently in stock.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-[52vh] overflow-y-auto pr-1">
                                {substituteModal.substitutes.map((sub) => {
                                    const diff = Number(sub.price || 0) - Number(substituteModal.source?.price || 0)
                                    const inCartQty = cart.find((c) => c.medicineId === sub._id)?.quantity || 0
                                    return (
                                        <div
                                            key={sub._id}
                                            className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 rounded-xl p-2.5 bg-white hover:border-teal-300 transition"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                {sub.imageUrl && (
                                                    <img
                                                        src={resolveMediaUrl(sub.imageUrl)}
                                                        alt={sub.name}
                                                        className="h-9 w-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                                                    />
                                                )}
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-900 truncate">{sub.name}</p>
                                                    <p className="text-[11px] text-slate-500">
                                                        Stock: <strong className="text-slate-700">{sub.quantity}</strong> •{' '}
                                                        {sub.rackLocation ? `Rack ${sub.rackLocation} • ` : ''}
                                                        B:{sub.batchNumber} • Exp:{' '}
                                                        {new Date(sub.expiryDate).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2.5 shrink-0">
                                                <div className="text-right">
                                                    <p className="font-mono font-bold text-sm text-teal-700">
                                                        {formatCurrency(sub.price)}
                                                    </p>
                                                    {diff < -0.01 ? (
                                                        <span className="text-[10px] font-semibold text-emerald-700">
                                                            Save {formatCurrency(Math.abs(diff))}
                                                        </span>
                                                    ) : diff > 0.01 ? (
                                                        <span className="text-[10px] text-slate-400">
                                                            +{formatCurrency(diff)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] text-slate-400">Same price</span>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        addToCart(sub)
                                                        setSubstituteModal(null)
                                                    }}
                                                    className="btn-primary py-1.5 px-3 text-xs"
                                                >
                                                    {inCartQty > 0 ? `+ Add (${inCartQty})` : '+ Add to Cart'}
                                                </button>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )}
            </Modal>

            <Modal
                open={showShiftModal}
                onClose={() => setShowShiftModal(false)}
                title={activeShift ? 'Close Shift & Cash Drawer Tally' : 'Start Staff Shift (Opening Cash)'}
                maxWidth="max-w-md"
            >
                <form onSubmit={handleSubmitShift} className="space-y-3 text-xs">
                    {activeShift ? (
                        <>
                            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                                <div>
                                    <p className="text-[10px] uppercase text-slate-400 font-bold">Opening Cash</p>
                                    <p className="font-mono font-bold text-slate-900">{formatCurrency(activeShift.openingCash)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase text-slate-400 font-bold">Cash Sales ({activeShift.totalBills || 0} bills)</p>
                                    <p className="font-mono font-bold text-emerald-700">+{formatCurrency(activeShift.cashSales || 0)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase text-slate-400 font-bold">UPI / Digital</p>
                                    <p className="font-mono font-semibold text-slate-700">{formatCurrency(activeShift.digitalSales || 0)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase text-slate-400 font-bold">Card Sales</p>
                                    <p className="font-mono font-semibold text-slate-700">{formatCurrency(activeShift.cardSales || 0)}</p>
                                </div>
                                <div className="col-span-2 pt-2 border-t border-slate-200 flex items-center justify-between">
                                    <span className="font-bold text-slate-700">Expected Cash in Drawer</span>
                                    <span className="font-mono text-sm font-extrabold text-teal-800">
                                        {formatCurrency(activeShift.expectedCash || 0)}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="field-label">Actual Physical Cash Counted *</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                    placeholder="Enter counted drawer cash"
                                    value={shiftAmountInput}
                                    onChange={(e) => setShiftAmountInput(e.target.value)}
                                    className="input-field font-mono"
                                    autoFocus
                                />
                                {shiftAmountInput !== '' && (
                                    <p
                                        className={`text-[11px] font-semibold ${
                                            Number(shiftAmountInput) - Number(activeShift.expectedCash || 0) === 0
                                                ? 'text-emerald-700'
                                                : 'text-amber-700'
                                        }`}
                                    >
                                        Difference:{' '}
                                        {formatCurrency(Number(shiftAmountInput) - Number(activeShift.expectedCash || 0))}
                                    </p>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="space-y-1">
                            <label className="field-label">Opening Cash in Drawer *</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                placeholder="e.g. 2000"
                                value={shiftAmountInput}
                                onChange={(e) => setShiftAmountInput(e.target.value)}
                                className="input-field font-mono"
                                autoFocus
                            />
                        </div>
                    )}

                    <div className="space-y-1">
                        <label className="field-label">Notes (Optional)</label>
                        <input
                            type="text"
                            placeholder="Shift handover note..."
                            value={shiftNotesInput}
                            onChange={(e) => setShiftNotesInput(e.target.value)}
                            className="input-field"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button type="button" onClick={() => setShowShiftModal(false)} className="btn-secondary">
                            Cancel
                        </button>
                        <button type="submit" disabled={shiftBusy} className="btn-primary">
                            {shiftBusy ? 'Saving...' : activeShift ? 'Close Shift & Save Tally' : 'Start Shift'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    )
}
