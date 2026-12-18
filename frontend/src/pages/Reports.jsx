import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { reportAPI, expenseAPI } from '../services/api'
import { formatCurrency } from '../utils/format'
import { exportToCSV } from '../utils/csvExport'
import { printScheduleRegister } from '../utils/scheduleRegisterPrint'
import { printReportDocument } from '../utils/reportPrint'
import {
    DatePresetBar,
    InventoryValuationTab,
    StaffPerformanceTab,
    ReturnsAuditTab,
} from '../components/reports/ExtraReportTabs'
import ReportsOverviewTab from '../components/reports/ReportsOverviewTab'
import {
    ReportKpiCard,
    InteractiveAreaChart,
    InteractiveDonutChart,
    InteractiveColumnChart,
} from '../components/reports/ReportCharts'
import { useSettings } from '../context/SettingsContext'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import Pagination from '../components/common/Pagination'
import { TableSkeleton } from '../components/common/Skeleton'
import LabTestsTab from '../components/reports/LabTestsTab'
import CustomersReportTab from '../components/reports/CustomersReportTab'
import ExpensesTab from '../components/reports/ExpensesTab'
import DoctorsTab from '../components/reports/DoctorsTab'
import BatchLedgerTab from '../components/reports/BatchLedgerTab'

const VALID_TABS = [
    'dashboard',
    'daily',
    'monthly',
    'medicines',
    'inventory',
    'profit',
    'expenses',
    'suppliers',
    'customers',
    'doctors',
    'gst',
    'schedule',
    'staff',
    'returns',
    'lab',
    'batches',
    'movements',
]

export default function Reports() {
    const now = new Date()
    const { user } = useAuth()
    const isAdmin = user?.role === 'admin'
    const { settings } = useSettings()
    const labTestsEnabled = Boolean(settings?.labTestsEnabled)
    const allowedTabs = VALID_TABS.filter((t) => {
        if ((t === 'profit' || t === 'expenses') && !isAdmin) return false
        if (t === 'lab' && !labTestsEnabled) return false
        return true
    })
    const { toast, confirm } = useUI()
    const [searchParams, setSearchParams] = useSearchParams()
    const urlTab = searchParams.get('tab')
    const [activeTab, setActiveTabState] = useState(
        allowedTabs.includes(urlTab) ? urlTab : 'dashboard'
    )

    useEffect(() => {
        if (urlTab && allowedTabs.includes(urlTab) && urlTab !== activeTab) {
            setActiveTabState(urlTab)
        } else if ((urlTab === 'profit' && !isAdmin) || (urlTab === 'lab' && !labTestsEnabled)) {
            setActiveTabState('dashboard')
            setSearchParams({}, { replace: true })
        }
    }, [urlTab, isAdmin, labTestsEnabled])

    const setActiveTab = (tab) => {
        setActiveTabState(tab)
        setSearchParams(tab === 'dashboard' ? {} : { tab }, { replace: true })
    }
    const [dashboardData, setDashboardData] = useState(null)
    const [dailyData, setDailyData] = useState(null)
    const [monthlyData, setMonthlyData] = useState(null)
    const [medicineData, setMedicineData] = useState(null)
    const [profitData, setProfitData] = useState(null)
    const [supplierData, setSupplierData] = useState(null)
    const [gstData, setGstData] = useState(null)
    const [scheduleData, setScheduleData] = useState(null)
    const [inventoryData, setInventoryData] = useState(null)
    const [staffData, setStaffData] = useState(null)
    const [returnsData, setReturnsData] = useState(null)
    const [labData, setLabData] = useState(null)
    const [customersReportData, setCustomersReportData] = useState(null)
    const [expensesData, setExpensesData] = useState(null)
    const [doctorsData, setDoctorsData] = useState(null)
    const [scheduleFilter, setScheduleFilter] = useState('h1x')
    const [scheduleSearch, setScheduleSearch] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const [dailyDate, setDailyDate] = useState(now.toISOString().split('T')[0])
    const [trendDays, setTrendDays] = useState(7)
    const [month, setMonth] = useState(now.getMonth())
    const [year, setYear] = useState(now.getFullYear())
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')
    const [medSearch, setMedSearch] = useState('')
    const [medSort, setMedSort] = useState('qty')
    const [hoveredMedReportIdx, setHoveredMedReportIdx] = useState(null)
    const [supSearch, setSupSearch] = useState('')
    const [supSort, setSupSort] = useState('purchases')
    const [hoveredSupIdx, setHoveredSupIdx] = useState(null)
    const [gstSearch, setGstSearch] = useState('')
    const [monthlyChartMode, setMonthlyChartMode] = useState('bars')
    const [hoveredMonthlyIdx, setHoveredMonthlyIdx] = useState(null)
    const [selectedCalendarDate, setSelectedCalendarDate] = useState(null)
    const [profitView, setProfitView] = useState('bridge')
    const [dailyMethodFilter, setDailyMethodFilter] = useState('all')
    const [hoveredDailyHourIdx, setHoveredDailyHourIdx] = useState(null)
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)

    useEffect(() => {
        setPage(1)
    }, [activeTab, dailyDate, month, year, startDate, endDate, scheduleFilter])

    useEffect(() => {
        setDailyMethodFilter('all')
        setHoveredDailyHourIdx(null)
    }, [dailyDate])

    const todayStr = (() => {
        const d = new Date()
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    })()

    const stepDailyDate = (deltaDays) => {
        const d = new Date(`${dailyDate}T00:00:00`)
        d.setDate(d.getDate() + deltaDays)
        const y = d.getFullYear()
        const m = String(d.getMonth() + 1).padStart(2, '0')
        const day = String(d.getDate()).padStart(2, '0')
        setDailyDate(`${y}-${m}-${day}`)
    }

    useEffect(() => {
        setSelectedCalendarDate(null)
        setHoveredMonthlyIdx(null)
    }, [month, year])

    const stepMonth = (delta) => {
        const d = new Date(year, month + delta, 1)
        setMonth(d.getMonth())
        setYear(d.getFullYear())
    }

    useEffect(() => {
        loadReportData()
    }, [activeTab, dailyDate, month, year, startDate, endDate, scheduleFilter, trendDays])

    const loadReportData = async () => {
        try {
            setLoading(true)
            setError('')
            if (activeTab === 'dashboard') {
                const response = await reportAPI.getDashboard({ days: trendDays })
                setDashboardData(response.data)
            } else if (activeTab === 'daily') {
                const response = await reportAPI.getDailyRevenue({ date: dailyDate })
                setDailyData(response.data)
            } else if (activeTab === 'monthly') {
                const response = await reportAPI.getMonthlyRevenue({ month, year })
                setMonthlyData(response.data)
            } else if (activeTab === 'medicines') {
                const response = await reportAPI.getMedicineSales()
                setMedicineData(response.data)
            } else if (activeTab === 'profit' && isAdmin) {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getProfitAnalytics(params)
                setProfitData(response.data)
            } else if (activeTab === 'suppliers') {
                const response = await reportAPI.getSupplierAnalytics()
                setSupplierData(response.data)
            } else if (activeTab === 'gst') {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getGSTSummary(params)
                setGstData(response.data)
            } else if (activeTab === 'schedule') {
                const params = { schedule: scheduleFilter }
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getScheduleRegister(params)
                setScheduleData(response.data)
            } else if (activeTab === 'inventory') {
                const response = await reportAPI.getInventoryValuation()
                setInventoryData(response.data)
            } else if (activeTab === 'staff') {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getStaffPerformance(params)
                setStaffData(response.data)
            } else if (activeTab === 'returns') {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getReturnsAudit(params)
                setReturnsData(response.data)
            } else if (activeTab === 'lab') {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getLabTests(params)
                setLabData(response.data)
            } else if (activeTab === 'customers') {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getCustomers(params)
                setCustomersReportData(response.data)
            } else if (activeTab === 'expenses' && isAdmin) {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await expenseAPI.getAll(params)
                setExpensesData(response.data)
            } else if (activeTab === 'doctors') {
                const params = {}
                if (startDate) params.startDate = startDate
                if (endDate) params.endDate = endDate
                const response = await reportAPI.getDoctors(params)
                setDoctorsData(response.data)
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load report')
        } finally {
            setLoading(false)
        }
    }

    const exportCSV = (filename, headers, rows) => {
        exportToCSV(filename, headers, rows)
        toast.success(`Exported ${filename}`)
    }

    const tabs = [
        { id: 'dashboard', label: 'Overview' },
        { id: 'daily', label: 'Daily Revenue' },
        { id: 'monthly', label: 'Monthly Revenue' },
        { id: 'medicines', label: 'Top Medicines' },
        { id: 'inventory', label: 'Inventory & Expiry' },
        ...(isAdmin ? [{ id: 'profit', label: 'Profit Analytics' }, { id: 'expenses', label: 'Expenses' }] : []),
        { id: 'suppliers', label: 'Suppliers' },
        { id: 'customers', label: 'Customers' },
        { id: 'doctors', label: 'Doctors' },
        { id: 'batches', label: 'Batch & Expiry' },
        { id: 'movements', label: 'Item Movement' },
        { id: 'gst', label: 'GST Report' },
        { id: 'schedule', label: 'Schedule H1' },
        { id: 'staff', label: 'Staff & Shift' },
        { id: 'returns', label: 'Returns & Audit' },
        ...(labTestsEnabled ? [{ id: 'lab', label: 'Lab & Checkups' }] : []),
    ]

    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
    ]

    return (
        <div className="page-shell">
            {/* Clean 2-Tier Header & Single-Row Segmented Tab Bar */}
            <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h1 className="section-title text-lg sm:text-xl text-slate-900">
                            Reports &amp; Analytics
                        </h1>
                        <p className="text-[11px] text-slate-500">
                            Real-time pharmacy revenue, inventory risk, GST slabs, compliance &amp; staff insights.
                        </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <span className="hidden sm:inline-flex pill font-mono text-[10px]">
                            {settings?.currency || 'INR'} • GST {settings?.defaultGSTRate ?? 18}%
                        </span>
                        <button
                            type="button"
                            onClick={loadReportData}
                            disabled={loading}
                            className="btn-secondary py-1 px-2.5 text-xs"
                        >
                            {loading ? 'Syncing...' : 'Refresh'}
                        </button>
                    </div>
                </div>

                <div className="rounded-xl bg-white border border-slate-200/90 p-1 flex items-center gap-1 overflow-x-auto custom-scrollbar shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${activeTab === tab.id
                                ? 'bg-teal-600 text-white shadow-sm'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}

            {loading && (
                <div className="surface-card p-5">
                    <TableSkeleton rows={6} cols={5} />
                </div>
            )}

            {!loading && activeTab === 'dashboard' && dashboardData && (
                <div key="tab-dashboard" className="animate-report-enter">
                    <ReportsOverviewTab
                        data={dashboardData}
                        trendDays={trendDays}
                        onTrendDaysChange={setTrendDays}
                        isAdmin={isAdmin}
                        onPrint={() =>
                            printReportDocument({
                                title: 'Executive Overview Report',
                                pharmacy: settings,
                                period: `Last ${trendDays} Days (As of ${new Date().toLocaleDateString()})`,
                                kpis: [
                                    { label: 'Daily Revenue', value: formatCurrency(dashboardData.dailyRevenue) },
                                    { label: 'Monthly Revenue', value: formatCurrency(dashboardData.monthlyRevenue) },
                                    { label: 'Daily Sales', value: String(dashboardData.dailySalesCount || 0) },
                                    { label: 'Inventory Value', value: formatCurrency(dashboardData.totalInventoryValue) },
                                ],
                                columns: [
                                    { label: 'Medicine Name' },
                                    { label: 'Qty Sold', align: 'right' },
                                    { label: 'Revenue', align: 'right' },
                                ],
                                rows: (dashboardData.topSellingMedicines || []).map((m) => [
                                    m.name,
                                    m.quantity,
                                    formatCurrency(m.revenue),
                                ]),
                            })
                        }
                        onExportCSV={() =>
                            exportCSV(
                                `overview-top-medicines-${new Date().toISOString().split('T')[0]}.csv`,
                                ['Medicine Name', 'Quantity Sold', 'Revenue'],
                                (dashboardData.topSellingMedicines || []).map((m) => [
                                    m.name,
                                    m.quantity,
                                    Number(m.revenue || 0).toFixed(2),
                                ])
                            )
                        }
                    />
                </div>
            )}

            {!loading && activeTab === 'daily' && dailyData && (() => {
                const salesList = Array.isArray(dailyData.sales) ? dailyData.sales : []
                const totalRev = Number(dailyData.totalRevenue || 0)
                const salesCount = Number(dailyData.totalSales || salesList.length)
                const totalDisc = Number(dailyData.totalDiscount || 0)
                const totalTax = Number(dailyData.totalTax || 0)
                const netTaxable = Math.max(0, totalRev - totalTax)
                const avgBill = salesCount > 0 ? totalRev / salesCount : 0
                const maxBill = salesList.reduce((m, s) => Math.max(m, Number(s.totalAmount || 0)), 0)
                const discountedBills = salesList.filter((s) => Number(s.discount || 0) > 0).length
                const gstPct = totalRev > 0 ? ((totalTax / totalRev) * 100).toFixed(1) : '0.0'

                const formattedDate = new Date(`${dailyDate}T00:00:00`).toLocaleDateString(undefined, {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                })

                const formatHour = (h) => {
                    if (h === 0) return '12 AM'
                    if (h < 12) return `${h} AM`
                    if (h === 12) return '12 PM'
                    return `${h - 12} PM`
                }

                const hourlyMap = {}
                const staffSet = new Set()
                const methodCounts = {}
                const methodAmounts = {}
                const medMap = {}
                let totalUnitsDispensed = 0

                salesList.forEach((s) => {
                    const dt = s.createdAt ? new Date(s.createdAt) : null
                    if (dt && !Number.isNaN(dt.getTime())) {
                        const hr = dt.getHours()
                        if (!hourlyMap[hr]) hourlyMap[hr] = { hour: hr, revenue: 0, count: 0 }
                        hourlyMap[hr].revenue += Number(s.totalAmount || 0)
                        hourlyMap[hr].count += 1
                    }

                    const staffKey = s.staffId?.name || s.staffId
                    if (staffKey) staffSet.add(String(staffKey))

                    const method = String(s.paymentMethod || 'cash').toLowerCase()
                    methodCounts[method] = (methodCounts[method] || 0) + 1
                    methodAmounts[method] = (methodAmounts[method] || 0) + Number(s.totalAmount || 0)

                        ; (s.items || []).forEach((it) => {
                            const qty = Math.max(0, Number(it.quantity || 0) - Number(it.returnedQuantity || 0))
                            if (qty <= 0) return
                            totalUnitsDispensed += qty
                            const medName = it.medicineName || it.medicineId?.name || 'Medicine'
                            if (!medMap[medName]) medMap[medName] = { name: medName, qty: 0, revenue: 0 }
                            medMap[medName].qty += qty
                            medMap[medName].revenue += qty * Number(it.price || 0)
                        })
                })

                const hourlyItems = Object.values(hourlyMap)
                    .sort((a, b) => a.hour - b.hour)
                    .map((h) => ({
                        label: formatHour(h.hour),
                        value: h.revenue,
                        sub: `${h.count} ${h.count === 1 ? 'bill' : 'bills'}`,
                    }))

                const peakHourItem = hourlyItems.reduce(
                    (best, it) => (!best || it.value > best.value ? it : best),
                    null
                )
                const activeStaffCount = staffSet.size

                const PAYMENT_HEX = {
                    cash: '#0d9488',
                    card: '#0284c7',
                    digital: '#10b981',
                    cheque: '#f59e0b',
                }
                const PAYMENT_PILL = {
                    cash: 'bg-teal-50 text-teal-700 border-teal-200/80',
                    card: 'bg-sky-50 text-sky-700 border-sky-200/80',
                    digital: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
                    cheque: 'bg-amber-50 text-amber-700 border-amber-200/80',
                }

                const rawMethodTotals = Object.keys(methodAmounts).length > 0 ? methodAmounts : dailyData.paymentMethods || {}
                const paymentDonutItems = Object.entries(rawMethodTotals).map(([method, amount]) => {
                    const key = String(method).toLowerCase()
                    const cnt = methodCounts[key] || 0
                    return {
                        label: key === 'digital' ? 'Digital / UPI' : method,
                        value: Number(amount || 0),
                        sub: cnt > 0 ? `${cnt} ${cnt === 1 ? 'bill' : 'bills'}` : undefined,
                        color: PAYMENT_HEX[key] || '#0d9488',
                    }
                })

                const cashTotal = Number(rawMethodTotals.cash || 0)
                const cashlessTotal = Math.max(0, totalRev - cashTotal)
                const cashlessPct = totalRev > 0 ? ((cashlessTotal / totalRev) * 100).toFixed(1) : '0.0'

                const todayMedicines = Object.values(medMap).sort((a, b) => b.revenue - a.revenue)
                const maxMedRev = Math.max(...todayMedicines.map((m) => m.revenue), 1)

                const filteredSales =
                    dailyMethodFilter === 'all'
                        ? salesList
                        : salesList.filter((s) => String(s.paymentMethod || '').toLowerCase() === dailyMethodFilter)

                const getInitials = (name) => {
                    const clean = String(name || '').trim()
                    if (!clean) return 'WI'
                    return clean
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0].toUpperCase())
                        .join('')
                }

                return (
                    <div key="tab-daily" className="animate-report-enter space-y-2">
                        {/* Row 0: Light Clinical Mint-Teal Day Command Header */}
                        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/75 text-slate-900 p-3.5 border border-teal-200/75 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                            <div className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-teal-200/35 blur-3xl" />
                            <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-emerald-200/30 blur-3xl" />

                            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-teal-200/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-800">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Daily Counter Register • {dailyDate}
                                    </span>
                                    <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1.5">
                                        Daily Revenue — {formattedDate}
                                    </h2>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        <strong className="font-mono text-slate-800">{salesCount}</strong> bills •{' '}
                                        <strong className="font-mono text-slate-800">{totalUnitsDispensed}</strong> units dispensed •{' '}
                                        Net Taxable:{' '}
                                        <strong className="font-mono text-teal-700">{formatCurrency(netTaxable)}</strong>
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200/90 p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                                        <button
                                            type="button"
                                            onClick={() => stepDailyDate(-1)}
                                            className="h-7 w-7 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-bold transition"
                                            title="Previous day"
                                        >
                                            ‹
                                        </button>
                                        <input
                                            type="date"
                                            value={dailyDate}
                                            onChange={(e) => setDailyDate(e.target.value)}
                                            className="bg-transparent text-xs font-mono font-semibold text-slate-800 px-1.5 py-1 focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => stepDailyDate(1)}
                                            className="h-7 w-7 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-bold transition"
                                            title="Next day"
                                        >
                                            ›
                                        </button>
                                        {dailyDate !== todayStr && (
                                            <button
                                                type="button"
                                                onClick={() => setDailyDate(todayStr)}
                                                className="px-2 py-1 rounded-md bg-teal-50 hover:bg-teal-100 text-teal-800 text-[10px] font-semibold transition mr-0.5"
                                            >
                                                Today
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            printReportDocument({
                                                title: 'Daily Revenue Report',
                                                pharmacy: settings,
                                                period: dailyDate,
                                                kpis: [
                                                    { label: 'Total Revenue', value: formatCurrency(totalRev) },
                                                    { label: 'Total Sales', value: String(salesCount) },
                                                    { label: 'Total Discount', value: formatCurrency(totalDisc) },
                                                    { label: 'Total GST', value: formatCurrency(totalTax) },
                                                ],
                                                columns: [
                                                    { label: 'Bill Number' },
                                                    { label: 'Customer' },
                                                    { label: 'Payment' },
                                                    { label: 'Total', align: 'right' },
                                                ],
                                                rows: salesList.map((s) => [
                                                    s.billNumber,
                                                    s.customerName || 'Walk-in',
                                                    (s.paymentMethod || '').toUpperCase(),
                                                    formatCurrency(s.totalAmount),
                                                ]),
                                            })
                                        }
                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition"
                                    >
                                        Print / PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `daily-revenue-${dailyDate}.csv`,
                                                ['Bill Number', 'Customer', 'Payment', 'Total'],
                                                salesList.map((s) => [
                                                    s.billNumber,
                                                    s.customerName || 'Walk-in',
                                                    s.paymentMethod,
                                                    s.totalAmount,
                                                ])
                                            )
                                        }
                                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white shadow-sm transition"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Row 1: 4 Icon-Badged KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone="teal"
                                label="Total Revenue"
                                value={formatCurrency(totalRev)}
                                sub={`${salesCount} bills • ${totalUnitsDispensed} units`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="sky"
                                label="Avg. Bill Value"
                                value={formatCurrency(avgBill)}
                                sub={`Peak bill: ${formatCurrency(maxBill)}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="emerald"
                                label="Total GST"
                                value={formatCurrency(totalTax)}
                                sub={`Effective ${gstPct}% of gross`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone="amber"
                                label="Total Discount"
                                value={formatCurrency(totalDisc)}
                                sub={`${discountedBills} discounted ${discountedBills === 1 ? 'bill' : 'bills'}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: Hourly Billing Pace + Payment Channel Split */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2">
                            <div className="surface-card overflow-hidden p-0 flex flex-col">
                                <div className="px-3.5 py-2.5 bg-gradient-to-r from-teal-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="h-8 w-8 rounded-xl bg-teal-100/80 border border-teal-200/80 text-teal-700 flex items-center justify-center shrink-0">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="section-title text-sm text-slate-900">Hourly Billing Pace</h3>
                                            <p className="text-[11px] text-slate-500 truncate">
                                                {peakHourItem
                                                    ? `Peak: ${peakHourItem.label} (${formatCurrency(peakHourItem.value)})`
                                                    : 'Hourly distribution across counter shift'}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="pill font-mono text-[10px] shrink-0">
                                        {hourlyItems.length} active hrs
                                    </span>
                                </div>

                                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                                    <InteractiveColumnChart
                                        items={hourlyItems}
                                        activeIdx={hoveredDailyHourIdx}
                                        onHover={setHoveredDailyHourIdx}
                                        formatMetric={(v) => formatCurrency(v)}
                                        height={168}
                                        emptyText="No hourly billing data for this date."
                                    />

                                    <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100">
                                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                Active Hours
                                            </p>
                                            <p className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                                                {hourlyItems.length} hrs
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                Staff Counters
                                            </p>
                                            <p className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                                                {activeStaffCount}
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-teal-50/60 border border-teal-100 px-2.5 py-1.5">
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700/80">
                                                Highest Bill
                                            </p>
                                            <p className="font-mono text-xs font-bold text-teal-800 mt-0.5 truncate">
                                                {formatCurrency(maxBill)}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="surface-card overflow-hidden p-0 flex flex-col">
                                <div className="px-3.5 py-2.5 bg-gradient-to-r from-sky-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <h3 className="section-title text-sm text-slate-900">Payment Channel Split</h3>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            Cash drawer vs cashless settlements
                                        </p>
                                    </div>
                                    <span className="pill font-mono text-[10px] bg-sky-50 text-sky-800 border border-sky-200/80 shrink-0">
                                        Cashless {cashlessPct}%
                                    </span>
                                </div>

                                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                                    <div className="flex-1 flex items-center rounded-xl border border-slate-100 bg-slate-50/40 px-2.5 py-2.5">
                                        <InteractiveDonutChart
                                            centerLabel="Day"
                                            emptyText="No payments recorded for this date."
                                            items={paymentDonutItems}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-1.5">
                                        <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                                Cash Drawer
                                            </p>
                                            <p className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                                                {formatCurrency(cashTotal)}
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-teal-50/50 border border-teal-100 px-2.5 py-1.5">
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700/80">
                                                Digital / Card
                                            </p>
                                            <p className="font-mono text-xs font-bold text-teal-800 mt-0.5">
                                                {formatCurrency(cashlessTotal)}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Day's Invoices + Items Dispensed Today */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)] gap-2">
                            <div className="surface-card overflow-hidden p-0 flex flex-col">
                                <div className="px-3.5 py-2.5 bg-gradient-to-r from-violet-50/80 via-white to-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="h-8 w-8 rounded-xl bg-violet-100/80 border border-violet-200/80 text-violet-700 flex items-center justify-center shrink-0">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="section-title text-sm text-slate-900">Day&apos;s Invoices</h3>
                                            <p className="text-[11px] text-slate-500">
                                                {filteredSales.length} of {salesList.length} completed bills
                                            </p>
                                        </div>
                                    </div>

                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                        {[
                                            { id: 'all', label: 'All' },
                                            { id: 'cash', label: 'Cash' },
                                            { id: 'card', label: 'Card' },
                                            { id: 'digital', label: 'Digital' },
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setDailyMethodFilter(opt.id)}
                                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition ${dailyMethodFilter === opt.id
                                                    ? 'bg-teal-600 text-white shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="p-3 space-y-1.5 flex-1 max-h-80 overflow-y-auto custom-scrollbar">
                                    {filteredSales.length === 0 ? (
                                        <p className="py-8 text-center text-xs text-slate-400">
                                            No bills match the selected filter for this date.
                                        </p>
                                    ) : (
                                        filteredSales.map((s) => {
                                            const mKey = String(s.paymentMethod || 'cash').toLowerCase()
                                            const pillCls = PAYMENT_PILL[mKey] || PAYMENT_PILL.cash
                                            const custName = s.customerName || 'Walk-in'
                                            const billTime = s.createdAt
                                                ? new Date(s.createdAt).toLocaleTimeString([], {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })
                                                : ''
                                            const itemCnt = Array.isArray(s.items) ? s.items.length : 0
                                            const saleGst = Number(s.gstAmount ?? s.tax ?? 0)
                                            return (
                                                <div
                                                    key={s._id || s.billNumber}
                                                    className="rounded-xl border border-slate-200/80 bg-white hover:border-teal-300 hover:shadow-sm px-3 py-2 flex items-center justify-between gap-2.5 transition"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                        <span
                                                            className={`h-9 w-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 border ${pillCls}`}
                                                        >
                                                            {getInitials(custName)}
                                                        </span>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                                                                {custName}
                                                            </p>
                                                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-semibold">
                                                                    {s.billNumber}
                                                                </span>
                                                                <span
                                                                    className={`capitalize px-1.5 py-0.5 rounded-md border font-semibold ${pillCls}`}
                                                                >
                                                                    {mKey === 'digital' ? 'Digital / UPI' : s.paymentMethod}
                                                                </span>
                                                                {billTime && <span className="font-mono">{billTime}</span>}
                                                                {s.staffId?.name && <span>• {s.staffId.name}</span>}
                                                                {itemCnt > 0 && <span>• {itemCnt} items</span>}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col items-end shrink-0">
                                                        <span className="font-mono text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap">
                                                            {formatCurrency(s.totalAmount)}
                                                        </span>
                                                        {saleGst > 0 && (
                                                            <span className="text-[10px] font-mono text-slate-400">
                                                                GST {formatCurrency(saleGst)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="surface-card overflow-hidden p-0 flex flex-col">
                                <div className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-50/90 via-white to-white border-b border-slate-100 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="h-8 w-8 rounded-xl bg-emerald-100/80 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                                            </svg>
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="section-title text-sm text-slate-900">Items Dispensed Today</h3>
                                            <p className="text-[11px] text-slate-500">
                                                {todayMedicines.length} unique SKUs • {totalUnitsDispensed} units
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-3 space-y-1.5 flex-1 max-h-80 overflow-y-auto custom-scrollbar">
                                    {todayMedicines.length === 0 ? (
                                        <p className="py-8 text-center text-xs text-slate-400">
                                            No items dispensed on this date.
                                        </p>
                                    ) : (
                                        todayMedicines.map((m, idx) => {
                                            const barPct = Math.max(8, Math.round((m.revenue / maxMedRev) * 100))
                                            return (
                                                <div
                                                    key={`${m.name}-${idx}`}
                                                    className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 space-y-1.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="text-xs font-semibold text-slate-800 truncate">
                                                            {m.name}
                                                        </p>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] font-semibold">
                                                                {m.qty} units
                                                            </span>
                                                            <span className="font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                                                                {formatCurrency(m.revenue)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                                                            style={{ width: `${barPct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'monthly' && monthlyData && (() => {
                const dailyRows = monthlyData.dailyRevenue || []
                const totalRev = Number(monthlyData.totalRevenue || 0)
                const totalBills = Number(monthlyData.totalSales || 0)
                const totalDisc = Number(monthlyData.totalDiscount || 0)
                const totalTax = Number(monthlyData.totalTax || 0)
                const netTaxable = Math.max(0, totalRev - totalTax)
                const avgTicket = totalBills > 0 ? totalRev / totalBills : 0
                const daysInMonth = new Date(year, month + 1, 0).getDate()
                const firstWeekday = new Date(year, month, 1).getDay()
                const activeDays = dailyRows.length
                const avgPerActiveDay = activeDays > 0 ? totalRev / activeDays : 0
                const peakRow = dailyRows.reduce(
                    (best, r) => (!best || Number(r.revenue || 0) > Number(best.revenue || 0) ? r : best),
                    null
                )
                const peakRev = Number(peakRow?.revenue || 0)
                const gstPct = totalRev > 0 ? ((totalTax / totalRev) * 100).toFixed(1) : '0.0'
                const discPct = totalRev + totalDisc > 0 ? ((totalDisc / (totalRev + totalDisc)) * 100).toFixed(1) : '0.0'

                const dayLookup = {}
                dailyRows.forEach((r) => {
                    dayLookup[r.date] = r
                })

                const PAYMENT_HEX = {
                    cash: '#0d9488',
                    card: '#0284c7',
                    digital: '#10b981',
                    cheque: '#f59e0b',
                }
                const paymentDonutItems = (monthlyData.paymentBreakdown || []).map((p) => ({
                    label: p.method,
                    value: Number(p.amount || 0),
                    sub: `${p.count} bills`,
                    color: PAYMENT_HEX[p.method] || '#0d9488',
                }))

                const colItems = dailyRows.map((d) => ({
                    label: String(d.date).slice(5),
                    value: Number(d.revenue || 0),
                    sub: d.bills ? `${d.bills} bills` : d.date,
                }))

                const areaItems = dailyRows.map((d) => ({
                    label: d.date,
                    shortLabel: String(d.date).slice(5),
                    value: Number(d.revenue || 0),
                    meta: d.bills ? `${d.bills} bills` : undefined,
                }))

                const compTotal = Math.max(netTaxable + totalTax + totalDisc, 1)
                const netSharePct = Math.round((netTaxable / compTotal) * 100)
                const taxSharePct = Math.round((totalTax / compTotal) * 100)
                const discSharePct = Math.max(0, 100 - netSharePct - taxSharePct)

                const filteredLedgerRows =
                    selectedCalendarDate && dayLookup[selectedCalendarDate]
                        ? [dayLookup[selectedCalendarDate]]
                        : dailyRows
                const selectedDayInfo = selectedCalendarDate ? dayLookup[selectedCalendarDate] || null : null

                const pad2 = (n) => String(n).padStart(2, '0')
                const calendarCells = Array.from({ length: daysInMonth }, (_, i) => {
                    const dayNum = i + 1
                    const dateKey = `${year}-${pad2(month + 1)}-${pad2(dayNum)}`
                    const row = dayLookup[dateKey] || null
                    const rev = Number(row?.revenue || 0)
                    const ratio = peakRev > 0 ? rev / peakRev : 0
                    let toneClass = 'bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100'
                    if (rev > 0) {
                        if (ratio > 0.7) toneClass = 'bg-teal-600 text-white border-teal-700 font-bold'
                        else if (ratio > 0.35) toneClass = 'bg-teal-400 text-white border-teal-500 font-semibold'
                        else toneClass = 'bg-teal-100 text-teal-900 border-teal-200 font-semibold'
                    }
                    return { dayNum, dateKey, row, rev, toneClass }
                })

                return (
                    <div key="tab-monthly" className="animate-report-enter space-y-2">
                        {/* Row 0: Light Clinical Mint-Teal Month Command Banner */}
                        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/75 text-slate-900 p-3.5 border border-teal-200/75 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                            <div className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-teal-200/35 blur-3xl" />
                            <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-emerald-200/30 blur-3xl" />

                            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-teal-200/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-800">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Monthly Ledger • {monthNames[month]} {year}
                                    </span>
                                    <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1.5">
                                        {monthNames[month]} {year} Revenue
                                    </h2>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        Net Taxable:{' '}
                                        <strong className="font-mono text-slate-800">{formatCurrency(netTaxable)}</strong>
                                        {' • '}Avg Ticket:{' '}
                                        <strong className="font-mono text-teal-700">{formatCurrency(avgTicket)}</strong>
                                        {' • '}Peak:{' '}
                                        <strong className="font-mono text-emerald-700">
                                            {peakRow ? String(peakRow.date).slice(5) : '—'}
                                        </strong>
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200/90 p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                                        <button
                                            type="button"
                                            onClick={() => stepMonth(-1)}
                                            className="h-7 w-7 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-bold transition"
                                            title="Previous month"
                                        >
                                            ‹
                                        </button>
                                        <select
                                            value={month}
                                            onChange={(e) => setMonth(Number(e.target.value))}
                                            className="bg-transparent text-xs font-semibold text-slate-800 px-1.5 py-1 focus:outline-none cursor-pointer"
                                        >
                                            {monthNames.map((m, idx) => (
                                                <option key={m} value={idx} className="text-slate-900">
                                                    {m}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="number"
                                            value={year}
                                            onChange={(e) => setYear(Number(e.target.value))}
                                            className="w-16 bg-slate-50 border border-slate-200/70 rounded-md px-2 py-1 text-xs font-mono font-semibold text-slate-800 text-center focus:outline-none"
                                            min="2020"
                                            max="2100"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => stepMonth(1)}
                                            className="h-7 w-7 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-bold transition"
                                            title="Next month"
                                        >
                                            ›
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            printReportDocument({
                                                title: 'Monthly Revenue Report',
                                                pharmacy: settings,
                                                period: `${monthNames[month]} ${year}`,
                                                kpis: [
                                                    { label: 'Monthly Revenue', value: formatCurrency(totalRev) },
                                                    { label: 'Total Sales', value: String(totalBills) },
                                                    { label: 'Total Discount', value: formatCurrency(totalDisc) },
                                                    { label: 'Total GST', value: formatCurrency(totalTax) },
                                                ],
                                                columns: [
                                                    { label: 'Date' },
                                                    { label: 'Bills', align: 'right' },
                                                    { label: 'Discount', align: 'right' },
                                                    { label: 'GST', align: 'right' },
                                                    { label: 'Revenue', align: 'right' },
                                                ],
                                                rows: dailyRows.map((d) => [
                                                    d.date,
                                                    d.bills ?? '-',
                                                    formatCurrency(d.discount || 0),
                                                    formatCurrency(d.tax || 0),
                                                    formatCurrency(d.revenue),
                                                ]),
                                            })
                                        }
                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition"
                                    >
                                        Print / PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `monthly-revenue-${year}-${month + 1}.csv`,
                                                ['Date', 'Bills', 'Discount', 'GST', 'Revenue'],
                                                dailyRows.map((d) => [
                                                    d.date,
                                                    d.bills ?? 0,
                                                    d.discount ?? 0,
                                                    d.tax ?? 0,
                                                    d.revenue,
                                                ])
                                            )
                                        }
                                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white shadow-sm transition"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Row 1: 4 Icon-Badged KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone="teal"
                                label="Monthly Revenue"
                                value={formatCurrency(totalRev)}
                                sub={`${totalBills} bills • Avg ${formatCurrency(avgTicket)}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="sky"
                                label="Active Billing Days"
                                value={`${activeDays} / ${daysInMonth}`}
                                sub={`Avg ${formatCurrency(avgPerActiveDay)}/active day`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="emerald"
                                label="Total GST Collected"
                                value={formatCurrency(totalTax)}
                                sub={`Effective ${gstPct}% of gross`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone="amber"
                                label="Total Discounts"
                                value={formatCurrency(totalDisc)}
                                sub={`${discPct}% discount rate`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: Balanced 2-Column Analytics */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-2">
                            <div className="surface-card p-3 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm sm:text-base text-slate-900">
                                            Daily Revenue Performance
                                        </h3>
                                        <p className="text-[11px] text-slate-500">
                                            {peakRow
                                                ? `Peak: ${peakRow.date} (${formatCurrency(peakRev)})`
                                                : `Completed daily sales across ${monthNames[month]}`}
                                        </p>
                                    </div>
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                        {[
                                            { id: 'bars', label: 'Columns' },
                                            { id: 'area', label: 'Area' },
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setMonthlyChartMode(opt.id)}
                                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition ${monthlyChartMode === opt.id
                                                    ? 'bg-teal-600 text-white shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {monthlyChartMode === 'bars' ? (
                                    <InteractiveColumnChart
                                        items={colItems}
                                        activeIdx={hoveredMonthlyIdx}
                                        onHover={setHoveredMonthlyIdx}
                                        formatMetric={(v) => formatCurrency(v)}
                                        height={180}
                                        emptyText="No sales recorded in this month."
                                    />
                                ) : (
                                    <InteractiveAreaChart
                                        data={areaItems}
                                        height={180}
                                        emptyText="No sales recorded in this month."
                                    />
                                )}
                            </div>

                            <div className="surface-card p-3 flex flex-col justify-between gap-3">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h3 className="section-title text-sm sm:text-base text-slate-900">
                                                Payment Channel Mix
                                            </h3>
                                            <p className="text-[11px] text-slate-500">
                                                Collection split across modes
                                            </p>
                                        </div>
                                        <span className="pill font-mono text-[10px]">{totalBills} bills</span>
                                    </div>

                                    <InteractiveDonutChart
                                        items={paymentDonutItems}
                                        centerLabel="Month"
                                        emptyText="No payment channel data for this month."
                                    />
                                </div>

                                {/* Revenue Composition Strip */}
                                <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                        <span>Revenue Composition</span>
                                        <span className="font-mono text-slate-600">{formatCurrency(totalRev)}</span>
                                    </div>
                                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5 p-0.5">
                                        <div
                                            className="h-full rounded-full bg-teal-600"
                                            style={{ width: `${Math.max(4, netSharePct)}%` }}
                                            title={`Net Taxable: ${formatCurrency(netTaxable)}`}
                                        />
                                        <div
                                            className="h-full rounded-full bg-emerald-500"
                                            style={{ width: `${Math.max(2, taxSharePct)}%` }}
                                            title={`GST: ${formatCurrency(totalTax)}`}
                                        />
                                        <div
                                            className="h-full rounded-full bg-amber-400"
                                            style={{ width: `${Math.max(2, discSharePct)}%` }}
                                            title={`Discounts: ${formatCurrency(totalDisc)}`}
                                        />
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                                        <span className="inline-flex items-center gap-1">
                                            <span className="h-2 w-2 rounded-full bg-teal-600" />
                                            Net: <strong className="font-mono text-slate-700">{formatCurrency(netTaxable)}</strong>
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                            GST: <strong className="font-mono text-slate-700">{formatCurrency(totalTax)}</strong>
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <span className="h-2 w-2 rounded-full bg-amber-400" />
                                            Disc: <strong className="font-mono text-slate-700">{formatCurrency(totalDisc)}</strong>
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Interactive Calendar Heatmap + Upgraded Daily Breakdown Ledger */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-2 items-start">
                            <div className="surface-card p-3 space-y-2.5 xl:sticky xl:top-16">
                                <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <h3 className="section-title text-sm sm:text-base text-slate-900">
                                                Billing Activity Calendar
                                            </h3>
                                            <span className="pill font-mono text-[10px]">
                                                {monthNames[month]} {year}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                                            <span>Low</span>
                                            <span className="h-2.5 w-2.5 rounded-sm bg-slate-100 border border-slate-200" />
                                            <span className="h-2.5 w-2.5 rounded-sm bg-teal-100 border border-teal-200" />
                                            <span className="h-2.5 w-2.5 rounded-sm bg-teal-400 border border-teal-500" />
                                            <span className="h-2.5 w-2.5 rounded-sm bg-teal-600 border border-teal-700" />
                                            <span>Peak</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-7 gap-1 text-center">
                                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
                                            <div key={wd} className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 py-1">
                                                {wd}
                                            </div>
                                        ))}
                                        {Array.from({ length: firstWeekday }, (_, idx) => (
                                            <div key={`pad-${idx}`} className="h-8" />
                                        ))}
                                        {calendarCells.map((cell) => {
                                            const isSelected = selectedCalendarDate === cell.dateKey
                                            return (
                                                <button
                                                    key={cell.dateKey}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedCalendarDate((prev) =>
                                                            prev === cell.dateKey ? null : cell.dateKey
                                                        )
                                                    }
                                                    title={
                                                        cell.rev > 0
                                                            ? `${cell.dateKey}: ${formatCurrency(cell.rev)} (${cell.row?.bills || 0} bills)`
                                                            : `${cell.dateKey}: No sales`
                                                    }
                                                    className={`h-8 rounded-lg border font-mono text-xs transition flex items-center justify-center ${cell.toneClass} ${isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                                                        }`}
                                                >
                                                    {cell.dayNum}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-1.5">
                                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                            Active Days
                                        </p>
                                        <p className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                                            {activeDays} / {daysInMonth}
                                        </p>
                                    </div>
                                    <div className="rounded-lg bg-teal-50/50 border border-teal-100 px-2.5 py-1.5">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700/80">
                                            Avg / Active Day
                                        </p>
                                        <p className="font-mono text-xs font-bold text-teal-800 mt-0.5 truncate">
                                            {formatCurrency(avgPerActiveDay)}
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                                    {selectedCalendarDate ? (
                                        <>
                                            <span className="font-mono text-slate-700">
                                                {selectedCalendarDate}:{' '}
                                                <strong className="text-teal-700">
                                                    {formatCurrency(selectedDayInfo?.revenue || 0)}
                                                </strong>
                                                {selectedDayInfo?.bills ? ` • ${selectedDayInfo.bills} bills` : ' • No sales'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedCalendarDate(null)}
                                                className="text-teal-700 font-semibold hover:underline"
                                            >
                                                Reset
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <span>Click any date to inspect</span>
                                            <span className="font-mono text-slate-700">
                                                {peakRow ? `Peak: ${peakRow.date.slice(5)} (${formatCurrency(peakRev)})` : 'No sales yet'}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="surface-card p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <h3 className="section-title text-sm sm:text-base text-slate-900">
                                            Daily Breakdown Ledger
                                        </h3>
                                        <span className="pill font-mono text-[10px]">
                                            {dailyRows.length} active days
                                        </span>
                                    </div>
                                    {selectedCalendarDate && dayLookup[selectedCalendarDate] && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedCalendarDate(null)}
                                            className="text-[11px] font-semibold text-teal-700 hover:underline"
                                        >
                                            Clear filter
                                        </button>
                                    )}
                                </div>

                                {filteredLedgerRows.length === 0 ? (
                                    <div className="py-8 text-center text-xs text-slate-400">
                                        No sales recorded in this month.
                                    </div>
                                ) : (
                                    <div className="space-y-1.5 max-h-[380px] overflow-y-auto custom-scrollbar pr-0.5">
                                        {filteredLedgerRows
                                            .slice((page - 1) * limit, page * limit)
                                            .map((row) => {
                                                const rowRev = Number(row.revenue || 0)
                                                const sharePct = totalRev > 0 ? ((rowRev / totalRev) * 100).toFixed(1) : '0.0'
                                                const barWidth = peakRev > 0 ? Math.max(6, Math.round((rowRev / peakRev) * 100)) : 0
                                                const weekday = new Date(`${row.date}T00:00:00`).toLocaleDateString(undefined, {
                                                    weekday: 'short',
                                                })
                                                return (
                                                    <div
                                                        key={row.date}
                                                        className="rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-white px-3 py-2 transition"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2 min-w-0">
                                                                <span className="font-mono text-xs font-bold text-slate-900">
                                                                    {row.date}
                                                                </span>
                                                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                                                    {weekday}
                                                                </span>
                                                                {row.bills !== undefined && (
                                                                    <span className="pill font-mono text-[10px]">
                                                                        {row.bills} {row.bills === 1 ? 'bill' : 'bills'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                <span className="font-mono text-xs sm:text-sm font-bold text-slate-900">
                                                                    {formatCurrency(rowRev)}
                                                                </span>
                                                                <span className="font-mono text-[10px] text-slate-500 w-10 text-right">
                                                                    {sharePct}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="mt-1.5 flex items-center justify-between gap-3">
                                                            <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                                                                <div
                                                                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-400"
                                                                    style={{ width: `${barWidth}%` }}
                                                                />
                                                            </div>
                                                            {(row.tax !== undefined || row.discount !== undefined) && (
                                                                <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                                                    GST {formatCurrency(row.tax || 0)} • Disc {formatCurrency(row.discount || 0)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                    </div>
                                )}

                                {!selectedCalendarDate && (
                                    <Pagination
                                        page={page}
                                        totalPages={Math.max(1, Math.ceil(dailyRows.length / limit))}
                                        total={dailyRows.length}
                                        limit={limit}
                                        onPageChange={setPage}
                                        onLimitChange={(nextLimit) => {
                                            setLimit(nextLimit)
                                            setPage(1)
                                        }}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'medicines' && medicineData && (() => {
                const allMeds = Array.isArray(medicineData) ? medicineData : []
                const totalUnitsSold = allMeds.reduce((s, m) => s + Number(m.quantitySold || 0), 0)
                const totalMedRevenue = allMeds.reduce((s, m) => s + Number(m.totalRevenue || 0), 0)
                const topByQty = [...allMeds].sort((a, b) => (b.quantitySold || 0) - (a.quantitySold || 0))[0]
                const topByRev = [...allMeds].sort((a, b) => (b.totalRevenue || 0) - (a.totalRevenue || 0))[0]
                const fastLowStockCount = allMeds.filter(
                    (m) => Number(m.quantitySold || 0) > 0 && Number(m.currentStock || 0) <= 15
                ).length

                const filteredMeds = allMeds
                    .filter((m) => !medSearch.trim() || m.name.toLowerCase().includes(medSearch.trim().toLowerCase()))
                    .sort((a, b) => {
                        if (medSort === 'revenue') return (b.totalRevenue || 0) - (a.totalRevenue || 0)
                        if (medSort === 'stock') return (b.currentStock || 0) - (a.currentStock || 0)
                        return (b.quantitySold || 0) - (a.quantitySold || 0)
                    })

                const chartMetricIsRev = medSort === 'revenue'
                const topColMeds = filteredMeds.slice(0, 8).map((m) => ({
                    label: m.name,
                    value: chartMetricIsRev ? Number(m.totalRevenue || 0) : Number(m.quantitySold || 0),
                    sub: chartMetricIsRev
                        ? `${m.quantitySold || 0} sold • Stock: ${m.currentStock || 0}`
                        : `${formatCurrency(m.totalRevenue)} • Stock: ${m.currentStock || 0}`,
                }))

                const byRevAll = [...allMeds].sort((a, b) => (b.totalRevenue || 0) - (a.totalRevenue || 0))
                const donutMeds = byRevAll.slice(0, 5).map((m) => ({
                    label: m.name,
                    value: Number(m.totalRevenue || 0),
                    sub: `${m.quantitySold || 0} sold`,
                }))
                if (byRevAll.length > 5) {
                    const rest = byRevAll.slice(5)
                    const restRev = rest.reduce((s, m) => s + Number(m.totalRevenue || 0), 0)
                    const restUnits = rest.reduce((s, m) => s + Number(m.quantitySold || 0), 0)
                    if (restRev > 0) {
                        donutMeds.push({
                            label: 'Others',
                            value: restRev,
                            sub: `${restUnits} sold`,
                            color: '#64748b',
                        })
                    }
                }

                const rankBadge = (rank) => {
                    if (rank === 0) return 'bg-amber-50 border-amber-200 text-amber-800'
                    if (rank === 1) return 'bg-slate-100 border-slate-300 text-slate-700'
                    if (rank === 2) return 'bg-orange-50 border-orange-200 text-orange-800'
                    return 'bg-slate-50 border-slate-200 text-slate-600'
                }

                return (
                    <div key="tab-medicines" className="animate-report-enter space-y-1.5">
                        {/* Row 1: 4 Medicine Velocity KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone="teal"
                                label="Total Units Sold"
                                value={totalUnitsSold}
                                sub={`Across ${allMeds.length} medicines`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="emerald"
                                label="Total Medicine Revenue"
                                value={formatCurrency(totalMedRevenue)}
                                sub={`Top earner: ${topByRev?.name || '-'}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="sky"
                                label="Top Moving Drug"
                                value={`${topByQty?.quantitySold || 0} units`}
                                sub={`${topByQty?.name || '-'} • ${formatCurrency(topByQty?.totalRevenue || 0)}`}
                                badge={<span className="badge badge-info text-[10px]">#1 Seller</span>}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone={fastLowStockCount > 0 ? 'amber' : 'violet'}
                                label="Fast-Moving Low Stock"
                                value={fastLowStockCount}
                                sub="Sold items with stock ≤ 15"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: Visual Velocity Column Chart + Revenue Share Donut */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] gap-1.5">
                            <div className="surface-card p-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm text-slate-900">
                                            Top {topColMeds.length} Medicines ({chartMetricIsRev ? 'Revenue' : 'Qty Sold'})
                                        </h3>
                                        <p className="text-[11px] text-slate-500">
                                            Hover bars for exact sales &amp; remaining stock
                                        </p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">
                                        {chartMetricIsRev ? 'By Revenue' : 'By Volume'}
                                    </span>
                                </div>
                                <InteractiveColumnChart
                                    key={medSort}
                                    items={topColMeds}
                                    activeIdx={hoveredMedReportIdx}
                                    onHover={setHoveredMedReportIdx}
                                    formatMetric={(v) => (chartMetricIsRev ? formatCurrency(v) : `${v} units`)}
                                    height={160}
                                    emptyText="No medicine sales match your search."
                                />
                            </div>

                            <div className="surface-card p-2.5 flex flex-col justify-between space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm text-slate-900">Revenue Share</h3>
                                        <p className="text-[11px] text-slate-500">Top performers contribution</p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">{allMeds.length} SKUs</span>
                                </div>
                                <div className="my-auto py-1">
                                    <InteractiveDonutChart
                                        items={donutMeds}
                                        centerLabel="Revenue"
                                        emptyText="No medicine revenue recorded."
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Ranked Medicine Sales Ledger */}
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <h2 className="section-title text-base text-slate-900">Medicine Sales Ledger</h2>
                                    <span className="pill font-mono text-[10px]">{filteredMeds.length} items</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <input
                                        type="text"
                                        placeholder="Search medicine..."
                                        value={medSearch}
                                        onChange={(e) => {
                                            setMedSearch(e.target.value)
                                            setPage(1)
                                        }}
                                        className="input-field sm:w-44"
                                    />
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                        {[
                                            { id: 'qty', label: 'Qty Sold' },
                                            { id: 'revenue', label: 'Revenue' },
                                            { id: 'stock', label: 'Stock' },
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => {
                                                    setMedSort(opt.id)
                                                    setPage(1)
                                                }}
                                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${medSort === opt.id
                                                    ? 'bg-teal-600 text-white shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            printReportDocument({
                                                title: 'Top Selling Medicines Report',
                                                pharmacy: settings,
                                                period: `Sorted by ${medSort}`,
                                                kpis: [
                                                    { label: 'Total Units Sold', value: String(totalUnitsSold) },
                                                    { label: 'Total Revenue', value: formatCurrency(totalMedRevenue) },
                                                    { label: 'Top Moving', value: topByQty?.name || '-' },
                                                    { label: 'Fast-Moving Low Stock', value: String(fastLowStockCount) },
                                                ],
                                                columns: [
                                                    { label: 'Medicine' },
                                                    { label: 'Qty Sold', align: 'right' },
                                                    { label: 'Stock', align: 'right' },
                                                    { label: 'Unit Price', align: 'right' },
                                                    { label: 'Total Revenue', align: 'right' },
                                                ],
                                                rows: filteredMeds.map((m) => [
                                                    m.name,
                                                    m.quantitySold,
                                                    m.currentStock,
                                                    formatCurrency(m.price),
                                                    formatCurrency(m.totalRevenue),
                                                ]),
                                            })
                                        }
                                        className="btn-secondary text-xs"
                                    >
                                        Print / PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                'top-medicines.csv',
                                                ['Medicine', 'Quantity Sold', 'Current Stock', 'Unit Price', 'Total Revenue'],
                                                filteredMeds.map((m) => [
                                                    m.name,
                                                    m.quantitySold,
                                                    m.currentStock,
                                                    m.price,
                                                    m.totalRevenue,
                                                ])
                                            )
                                        }
                                        className="btn-primary text-xs"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                            <th className="text-left py-2 px-2.5">Medicine</th>
                                            <th className="text-right py-2 px-2.5">Qty Sold</th>
                                            <th className="text-center py-2 px-2.5">Current Stock</th>
                                            <th className="text-right py-2 px-2.5">Unit Price</th>
                                            <th className="text-right py-2 px-2.5">Total Revenue</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredMeds.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                                                    No medicines match your search.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredMeds
                                                .slice((page - 1) * limit, page * limit)
                                                .map((med, idx) => {
                                                    const globalRank = (page - 1) * limit + idx
                                                    const stock = Number(med.currentStock || 0)
                                                    const revShare = totalMedRevenue > 0
                                                        ? Math.round((Number(med.totalRevenue || 0) / totalMedRevenue) * 100)
                                                        : 0
                                                    return (
                                                        <tr key={med._id || globalRank} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                                            <td className="py-2 px-2.5">
                                                                <div className="flex items-center gap-2">
                                                                    <span
                                                                        className={`h-5 w-6 rounded-md border font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${rankBadge(globalRank)}`}
                                                                    >
                                                                        #{globalRank + 1}
                                                                    </span>
                                                                    <span className="font-semibold text-slate-800">{med.name}</span>
                                                                </div>
                                                            </td>
                                                            <td className="text-right py-2 px-2.5">
                                                                <span className="pill font-mono text-[10px]">{med.quantitySold}</span>
                                                            </td>
                                                            <td className="text-center py-2 px-2.5">
                                                                <span
                                                                    className={`badge font-mono text-[10px] ${stock <= 0
                                                                        ? 'badge-danger'
                                                                        : stock <= 15
                                                                            ? 'badge-warning'
                                                                            : 'badge-success'
                                                                        }`}
                                                                >
                                                                    {stock} in stock
                                                                </span>
                                                            </td>
                                                            <td className="text-right py-2 px-2.5 font-mono text-slate-700">
                                                                {formatCurrency(med.price)}
                                                            </td>
                                                            <td className="text-right py-2 px-2.5 whitespace-nowrap">
                                                                <p className="font-mono font-bold text-teal-700">
                                                                    {formatCurrency(med.totalRevenue)}
                                                                </p>
                                                                <div className="mt-1 ml-auto w-20 h-1 rounded-full bg-slate-100 overflow-hidden">
                                                                    <div
                                                                        className="h-full rounded-full bg-teal-500"
                                                                        style={{ width: `${Math.max(4, revShare)}%` }}
                                                                    />
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )
                                                })
                                        )}
                                    </tbody>
                                </table>
                                <Pagination
                                    page={page}
                                    totalPages={Math.max(1, Math.ceil(filteredMeds.length / limit))}
                                    total={filteredMeds.length}
                                    limit={limit}
                                    onPageChange={setPage}
                                    onLimitChange={(nextLimit) => {
                                        setLimit(nextLimit)
                                        setPage(1)
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'profit' && profitData && (() => {
                const totalRev = Number(profitData.totalRevenue || 0)
                const totalCOGS = Number(profitData.totalCOGS || 0)
                const totalDisc = Number(profitData.totalDiscount || 0)
                const totalTax = Number(profitData.totalTax || 0)
                const netProfit = Number(profitData.netProfit || 0)
                const grossProfit = Number(profitData.grossProfit || 0)
                const itemRev = Number(profitData.itemSalesRevenue || 0)
                const medRev = Number(profitData.medicineItemRevenue || 0)
                const labRev = Number(profitData.serviceItemRevenue || 0)
                const itemCost = Number(profitData.itemPurchaseCost || 0)
                const itemProfit = Number(profitData.itemWiseProfit || 0)
                const itemMargin = profitData.itemWiseMargin || '0.00'
                const cashMargin = profitData.profitMargin || '0.00'
                const costTrackedUnits = Number(profitData.costTrackedUnits || 0)
                const salesCount = Number(profitData.salesCount || 0)
                const purchasesCount = Number(profitData.purchasesCount || 0)

                const topMeds = Array.isArray(profitData.topProfitMedicines) ? profitData.topProfitMedicines : []
                const catMargins = Array.isArray(profitData.categoryMargins) ? profitData.categoryMargins : []
                const dailyCashflow = Array.isArray(profitData.dailyCashflow) ? profitData.dailyCashflow : []

                const catDonutItems = catMargins
                    .filter((c) => Number(c.profit || 0) > 0)
                    .slice(0, 6)
                    .map((c) => ({
                        label: c.category,
                        value: Number(c.profit || 0),
                        sub: `${c.marginPct}% margin`,
                    }))

                const maxMedProfit = Math.max(...topMeds.map((m) => Number(m.profit || 0)), 1)
                const bridgeMax = Math.max(totalRev, totalCOGS, itemRev, 1)
                const periodLabel = startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Today'}` : 'All Time'

                const bridgeRows = [
                    { label: 'Item Sales Revenue', value: itemRev, color: 'bg-teal-600', text: 'text-teal-700' },
                    ...(labTestsEnabled && labRev > 0
                        ? [
                              { label: 'Medicines Revenue', value: medRev, color: 'bg-emerald-600', text: 'text-emerald-700' },
                              { label: 'Lab Tests & Checkups Revenue', value: labRev, color: 'bg-sky-600', text: 'text-sky-700' },
                          ]
                        : []),
                    { label: 'Item Purchase Cost', value: itemCost, color: 'bg-slate-500', text: 'text-slate-700' },
                    {
                        label: `Item-wise Net Margin (${itemMargin}%)`,
                        value: Math.abs(itemProfit),
                        displayValue: `${itemProfit >= 0 ? '+' : ''}${formatCurrency(itemProfit)}`,
                        color: itemProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500',
                        text: itemProfit >= 0 ? 'text-emerald-700' : 'text-rose-600',
                    },
                    { label: 'Total GST Collected', value: totalTax, color: 'bg-sky-500', text: 'text-sky-700' },
                    { label: 'Customer Discounts', value: totalDisc, color: 'bg-amber-400', text: 'text-amber-700' },
                    { label: 'Total Stock Procurement (POs)', value: totalCOGS, color: 'bg-indigo-500', text: 'text-indigo-700' },
                ]

                const medalClass = (idx) => {
                    if (idx === 0) return 'bg-amber-100 text-amber-800 border-amber-200'
                    if (idx === 1) return 'bg-slate-200 text-slate-700 border-slate-300'
                    if (idx === 2) return 'bg-orange-100 text-orange-800 border-orange-200'
                    return 'bg-teal-50 text-teal-700 border-teal-100'
                }

                return (
                    <div key="tab-profit" className="animate-report-enter space-y-2">
                        {/* Row 0: Executive P&L Command Header */}
                        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-white via-teal-50/45 to-emerald-50/60 text-slate-900 p-3.5 border border-teal-200/80 shadow-sm">
                            <div className="pointer-events-none absolute -top-12 -right-10 h-40 w-40 rounded-full bg-teal-400/15 blur-3xl" />
                            <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-emerald-400/10 blur-3xl" />

                            <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-700">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Admin P&amp;L Intelligence • {periodLabel}
                                    </span>
                                    <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1.5">
                                        Profit &amp; Margin Analytics
                                    </h2>
                                    <p className="text-[11px] text-slate-600 mt-0.5">
                                        Item Margin:{' '}
                                        <strong className="font-mono text-emerald-700">{itemMargin}%</strong>
                                        {' • '}
                                        <strong className="font-mono text-slate-900">{costTrackedUnits}</strong> cost-tracked units
                                        {' • '}Gross Profit:{' '}
                                        <strong className={`font-mono ${grossProfit >= 0 ? 'text-teal-700' : 'text-rose-600'}`}>
                                            {formatCurrency(grossProfit)}
                                        </strong>
                                        {' • '}Shop Expenses:{' '}
                                        <strong className="font-mono text-rose-600">
                                            {formatCurrency(profitData.totalExpenses || 0)}
                                        </strong>
                                        {' • '}True Net:{' '}
                                        <strong className={`font-mono ${(profitData.trueNetProfit ?? itemProfit) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                            {formatCurrency(profitData.trueNetProfit ?? (itemProfit - (profitData.totalExpenses || 0)))}
                                        </strong>
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <div className="bg-white rounded-lg p-0.5 border border-slate-200/80 shadow-sm">
                                        <DatePresetBar
                                            startDate={startDate}
                                            endDate={endDate}
                                            onApply={(s, e) => {
                                                setStartDate(s)
                                                setEndDate(e)
                                            }}
                                        />
                                    </div>
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="input-field py-1 text-xs w-auto"
                                    />
                                    <span className="text-slate-400 text-xs font-semibold">to</span>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="input-field py-1 text-xs w-auto"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            printReportDocument({
                                                title: 'Profit & Margin Analytics',
                                                pharmacy: settings,
                                                period: periodLabel,
                                                kpis: [
                                                    { label: 'Total Revenue', value: formatCurrency(totalRev) },
                                                    { label: 'Purchases / COGS', value: formatCurrency(totalCOGS) },
                                                    { label: `Cashflow Profit (${cashMargin}%)`, value: formatCurrency(netProfit) },
                                                    { label: `Item Margin (${itemMargin}%)`, value: formatCurrency(itemProfit) },
                                                ],
                                                columns: [
                                                    { label: 'Metric' },
                                                    { label: 'Value', align: 'right' },
                                                ],
                                                rows: [
                                                    ['Sales Count', String(salesCount)],
                                                    ['Total Revenue', formatCurrency(totalRev)],
                                                    ['Purchases / COGS', formatCurrency(totalCOGS)],
                                                    ['Net Cashflow Profit', formatCurrency(netProfit)],
                                                    ['Item-wise Purchase Cost', formatCurrency(itemCost)],
                                                    ['Item-wise Profit', formatCurrency(itemProfit)],
                                                    ['Gross Profit', formatCurrency(grossProfit)],
                                                    ['Total Discounts', formatCurrency(totalDisc)],
                                                    ['Total GST Collected', formatCurrency(totalTax)],
                                                ],
                                            })
                                        }
                                        className="btn-secondary"
                                    >
                                        Print / PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `profit-analytics-${new Date().toISOString().split('T')[0]}.csv`,
                                                ['Sales Count', 'Total Revenue', 'Purchases COGS', 'Net Profit', 'Profit Margin %', 'Item Purchase Cost', 'Item-wise Profit', 'Item Margin %'],
                                                [
                                                    [
                                                        salesCount,
                                                        totalRev,
                                                        totalCOGS,
                                                        netProfit,
                                                        cashMargin,
                                                        itemCost,
                                                        itemProfit,
                                                        itemMargin,
                                                    ],
                                                ]
                                            )
                                        }
                                        className="btn-primary"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Row 1: 4 Icon-Badged KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone={itemProfit >= 0 ? 'emerald' : 'rose'}
                                label="Item-wise Profit"
                                value={formatCurrency(itemProfit)}
                                badge={
                                    <span className={`badge ${itemProfit >= 0 ? 'badge-success' : 'badge-danger'}`}>
                                        {itemMargin}% margin
                                    </span>
                                }
                                sub={`Sell ${formatCurrency(itemRev)} − Cost ${formatCurrency(itemCost)}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="teal"
                                label="Total Revenue"
                                value={formatCurrency(totalRev)}
                                sub={`${salesCount} bills • GST ${formatCurrency(totalTax)}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="sky"
                                label="Stock Purchases (COGS)"
                                value={formatCurrency(totalCOGS)}
                                sub={`${purchasesCount} received POs`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone={netProfit >= 0 ? 'emerald' : 'rose'}
                                label="Net Cashflow"
                                value={formatCurrency(netProfit)}
                                badge={
                                    <span className={`badge ${netProfit >= 0 ? 'badge-success' : 'badge-danger'}`}>
                                        {cashMargin}%
                                    </span>
                                }
                                sub="Revenue minus PO spend"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: P&L Bridge / Trend + Category Profit Share */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
                            <div className="surface-card p-3 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm sm:text-base text-slate-900">
                                            P&amp;L Financial Breakdown
                                        </h3>
                                        <p className="text-[11px] text-slate-500">
                                            {profitView === 'bridge'
                                                ? 'Retail margin vs procurement spend & tax deductions'
                                                : 'Daily item-wise profit trajectory'}
                                        </p>
                                    </div>
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                        {[
                                            { id: 'bridge', label: 'Breakdown' },
                                            { id: 'trend', label: 'Profit Trend' },
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setProfitView(opt.id)}
                                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition ${profitView === opt.id
                                                    ? 'bg-teal-600 text-white shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {profitView === 'bridge' ? (
                                    <div className="space-y-2.5">
                                        {bridgeRows.map((row) => {
                                            const pct = Math.min(100, Math.max(4, Math.round((row.value / bridgeMax) * 100)))
                                            return (
                                                <div key={row.label} className="space-y-1">
                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                        <span className="font-medium text-slate-700">{row.label}</span>
                                                        <span className={`font-mono font-bold ${row.text}`}>
                                                            {row.displayValue || formatCurrency(row.value)}
                                                        </span>
                                                    </div>
                                                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${row.color} transition-all duration-300`}
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        })}

                                        {netProfit < 0 && itemProfit > 0 ? (
                                            <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 px-3 py-2 text-[11px] text-teal-900">
                                                <strong>Cashflow Note:</strong> Bulk stock purchases exceed period sales — item-level retail margin is healthy at{' '}
                                                <span className="font-mono font-bold">{itemMargin}%</span> while unsold stock sits as inventory value.
                                            </div>
                                        ) : (
                                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <span className="text-slate-500">
                                                    Gross Profit:{' '}
                                                    <strong className="font-mono text-slate-900">
                                                        {formatCurrency(grossProfit)}
                                                    </strong>
                                                </span>
                                                <span className="text-slate-500">
                                                    Net Cashflow:{' '}
                                                    <strong className={`font-mono ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                                        {formatCurrency(netProfit)}
                                                    </strong>
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <InteractiveAreaChart
                                        data={dailyCashflow.map((d) => ({
                                            label: d.date,
                                            shortLabel: String(d.date).slice(5),
                                            value: Number(d.itemProfit || 0),
                                            meta: `Rev: ${formatCurrency(d.revenue)}`,
                                        }))}
                                        height={190}
                                        accent="#059669"
                                        emptyText="No daily profit trend for this period."
                                    />
                                )}
                            </div>

                            <div className="surface-card p-3 flex flex-col justify-between gap-2.5">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h3 className="section-title text-sm sm:text-base text-slate-900">
                                                Profit Share by Category
                                            </h3>
                                            <p className="text-[11px] text-slate-500">
                                                Contribution to item-wise retail margin
                                            </p>
                                        </div>
                                        <span className="pill font-mono text-[10px]">{catMargins.length} shelves</span>
                                    </div>

                                    <InteractiveDonutChart
                                        items={catDonutItems}
                                        centerLabel="Profit"
                                        emptyText="No item-wise margin data for this period."
                                    />
                                </div>

                                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                    <span>Total Item-wise Profit</span>
                                    <span className={`font-mono font-bold ${itemProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                        {formatCurrency(itemProfit)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Top Profitable Medicines + Category Margin Health */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
                            <div className="surface-card p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm sm:text-base text-slate-900">
                                            Top Profitable Medicines
                                        </h3>
                                        <p className="text-[11px] text-slate-500">
                                            Highest margin-generating SKUs in selected period
                                        </p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">{topMeds.length} tracked SKUs</span>
                                </div>

                                {topMeds.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-6 text-center">
                                        No item-level profit data recorded for this period.
                                    </p>
                                ) : (
                                    <div className="space-y-1.5">
                                        {topMeds.map((m, idx) => {
                                            const barPct = Math.max(6, Math.round((Number(m.profit || 0) / maxMedProfit) * 100))
                                            return (
                                                <div
                                                    key={`${m.name}-${idx}`}
                                                    className="rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-white px-3 py-2 transition"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span
                                                                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${medalClass(idx)}`}
                                                            >
                                                                #{idx + 1}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate">
                                                                    {m.name}
                                                                </p>
                                                                <p className="text-[10px] text-slate-500 truncate">
                                                                    {m.category} • {m.unitsSold} sold • Cost {formatCurrency(m.cost)} vs Sell {formatCurrency(m.revenue)}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            <span
                                                                className={`badge font-mono text-[10px] ${m.marginPct >= 25
                                                                    ? 'badge-success'
                                                                    : m.marginPct >= 10
                                                                        ? 'badge-info'
                                                                        : 'badge-warning'
                                                                    }`}
                                                            >
                                                                {m.marginPct}%
                                                            </span>
                                                            <span className="font-mono text-xs sm:text-sm font-bold text-emerald-700 whitespace-nowrap">
                                                                {formatCurrency(m.profit)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-1.5">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                                                            style={{ width: `${barPct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="surface-card p-3 space-y-2">
                                <div>
                                    <h3 className="section-title text-sm sm:text-base text-slate-900">
                                        Category Margin Health
                                    </h3>
                                    <p className="text-[11px] text-slate-500">Retail margin % per shelf</p>
                                </div>

                                {catMargins.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-6 text-center">
                                        No category margin data available.
                                    </p>
                                ) : (
                                    <div className="space-y-1.5">
                                        {catMargins.map((c) => {
                                            const costPct = c.revenue > 0 ? Math.min(100, Math.max(0, Math.round((c.cost / c.revenue) * 100))) : 100
                                            const profitPct = Math.max(0, 100 - costPct)
                                            return (
                                                <div
                                                    key={c.category}
                                                    className="rounded-xl border border-slate-200/80 bg-slate-50/40 px-3 py-2 space-y-1.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-semibold text-slate-800 truncate">
                                                                {c.category}
                                                            </p>
                                                            <p className="text-[10px] text-slate-500 font-mono">
                                                                {c.unitsSold} units • Sell {formatCurrency(c.revenue)} / Cost {formatCurrency(c.cost)}
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-col items-end shrink-0">
                                                            <span className="font-mono text-xs font-bold text-emerald-700">
                                                                {formatCurrency(c.profit)}
                                                            </span>
                                                            <span className="font-mono text-[10px] font-semibold text-slate-500">
                                                                {c.marginPct}% margin
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden flex">
                                                        <div
                                                            className="h-full bg-slate-400"
                                                            style={{ width: `${costPct}%` }}
                                                            title={`Cost: ${costPct}%`}
                                                        />
                                                        <div
                                                            className="h-full bg-emerald-500"
                                                            style={{ width: `${profitPct}%` }}
                                                            title={`Profit: ${profitPct}%`}
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'suppliers' && supplierData && (() => {
                const allSuppliers = Array.isArray(supplierData.suppliers) ? supplierData.suppliers : []
                const totalSpend = allSuppliers.reduce((sum, s) => sum + Number(s.totalPurchases || 0), 0)
                const totalOrders = allSuppliers.reduce((sum, s) => sum + Number(s.purchaseCount || 0), 0)
                const totalMedsSupplied = allSuppliers.reduce((sum, s) => sum + Number(s.medicinesSupplied || 0), 0)
                const overallAvgOrder = totalOrders > 0 ? totalSpend / totalOrders : 0
                const topSup = supplierData.topSupplier
                const topSharePct =
                    totalSpend > 0 && topSup
                        ? ((Number(topSup.totalPurchases || 0) / totalSpend) * 100).toFixed(1)
                        : '0.0'

                const bySpend = [...allSuppliers].sort(
                    (a, b) => Number(b.totalPurchases || 0) - Number(a.totalPurchases || 0)
                )
                const topColSuppliers = bySpend.slice(0, 6).map((s) => ({
                    label: s.supplierName,
                    value: Number(s.totalPurchases || 0),
                    sub: `${s.purchaseCount || 0} POs • ${s.medicinesSupplied || 0} SKUs`,
                }))

                const donutSuppliers = bySpend.slice(0, 5).map((s) => ({
                    label: s.supplierName,
                    value: Number(s.totalPurchases || 0),
                    sub: `${s.purchaseCount || 0} POs`,
                }))
                if (bySpend.length > 5) {
                    const rest = bySpend.slice(5)
                    const restVal = rest.reduce((sum, s) => sum + Number(s.totalPurchases || 0), 0)
                    const restPos = rest.reduce((sum, s) => sum + Number(s.purchaseCount || 0), 0)
                    if (restVal > 0) {
                        donutSuppliers.push({
                            label: 'Others',
                            value: restVal,
                            sub: `${restPos} POs`,
                            color: '#64748b',
                        })
                    }
                }

                const term = supSearch.trim().toLowerCase()
                const filteredSups = allSuppliers
                    .filter(
                        (s) =>
                            !term ||
                            s.supplierName?.toLowerCase().includes(term) ||
                            s.phone?.toLowerCase().includes(term)
                    )
                    .sort((a, b) => {
                        if (supSort === 'orders') return (b.purchaseCount || 0) - (a.purchaseCount || 0)
                        if (supSort === 'rating') return Number(b.rating || 0) - Number(a.rating || 0)
                        return (b.totalPurchases || 0) - (a.totalPurchases || 0)
                    })

                const initials = (name) =>
                    String(name || 'S')
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0].toUpperCase())
                        .join('')

                return (
                    <div key="tab-suppliers" className="animate-report-enter space-y-1.5">
                        {/* Row 1: 4 Supplier KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone="teal"
                                label="Total Procurement Spend"
                                value={formatCurrency(totalSpend)}
                                sub={`${totalOrders} total purchase orders`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="emerald"
                                label="Top Supplier"
                                value={formatCurrency(topSup?.totalPurchases || 0)}
                                sub={`${topSup?.supplierName || 'N/A'} • ${topSharePct}% share`}
                                badge={<span className="badge badge-success text-[10px]">#1 Partner</span>}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="sky"
                                label="Active Suppliers"
                                value={supplierData.totalSuppliers || 0}
                                sub={`${totalMedsSupplied} SKUs supplied`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h11v10H3V7zm11 3h4l3 3v4h-7v-7zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone="violet"
                                label="Avg. Order Value"
                                value={formatCurrency(overallAvgOrder)}
                                sub="Per purchase order"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: Visual Spend Comparison + Procurement Share Donut */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] gap-1.5">
                            <div className="surface-card p-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm text-slate-900">Top Suppliers by Spend</h3>
                                        <p className="text-[11px] text-slate-500">
                                            Hover bars to inspect PO volume &amp; SKU count
                                        </p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">Top {topColSuppliers.length}</span>
                                </div>
                                <InteractiveColumnChart
                                    items={topColSuppliers}
                                    activeIdx={hoveredSupIdx}
                                    onHover={setHoveredSupIdx}
                                    formatMetric={(v) => formatCurrency(v)}
                                    height={160}
                                    emptyText="No supplier purchase data available."
                                />
                            </div>

                            <div className="surface-card p-2.5 flex flex-col justify-between space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm text-slate-900">Procurement Share</h3>
                                        <p className="text-[11px] text-slate-500">Spend distribution across vendors</p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">{allSuppliers.length} total</span>
                                </div>
                                <div className="my-auto py-1">
                                    <InteractiveDonutChart
                                        items={donutSuppliers}
                                        centerLabel="Spend"
                                        emptyText="No supplier spend recorded."
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Supplier Ledger Table */}
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <h2 className="section-title text-base text-slate-900">Supplier Ledger</h2>
                                    <span className="pill font-mono text-[10px]">{filteredSups.length} shown</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <input
                                        type="text"
                                        placeholder="Search supplier or phone..."
                                        value={supSearch}
                                        onChange={(e) => {
                                            setSupSearch(e.target.value)
                                            setPage(1)
                                        }}
                                        className="input-field sm:w-48"
                                    />
                                    <select
                                        value={supSort}
                                        onChange={(e) => {
                                            setSupSort(e.target.value)
                                            setPage(1)
                                        }}
                                        className="input-field w-40"
                                    >
                                        <option value="purchases">Sort: Purchases</option>
                                        <option value="orders">Sort: Order Count</option>
                                        <option value="rating">Sort: Rating</option>
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            printReportDocument({
                                                title: 'Supplier Analytics Report',
                                                pharmacy: settings,
                                                kpis: [
                                                    { label: 'Total Suppliers', value: String(supplierData.totalSuppliers || 0) },
                                                    { label: 'Total Purchases', value: formatCurrency(totalSpend) },
                                                    { label: 'Top Supplier', value: topSup?.supplierName || '-' },
                                                    { label: 'Avg Order Value', value: formatCurrency(overallAvgOrder) },
                                                ],
                                                columns: [
                                                    { label: 'Supplier' },
                                                    { label: 'Phone' },
                                                    { label: 'Orders', align: 'right' },
                                                    { label: 'Medicines', align: 'right' },
                                                    { label: 'Avg Order', align: 'right' },
                                                    { label: 'Total Purchases', align: 'right' },
                                                ],
                                                rows: filteredSups.map((s) => [
                                                    s.supplierName,
                                                    s.phone || '-',
                                                    s.purchaseCount,
                                                    s.medicinesSupplied,
                                                    formatCurrency(s.averageOrderValue),
                                                    formatCurrency(s.totalPurchases),
                                                ]),
                                            })
                                        }
                                        className="btn-secondary text-xs"
                                    >
                                        Print / PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `supplier-analytics-${new Date().toISOString().split('T')[0]}.csv`,
                                                ['Supplier', 'Phone', 'Total Purchases', 'Orders', 'Medicines Supplied', 'Avg Order Value', 'Rating'],
                                                filteredSups.map((s) => [
                                                    s.supplierName,
                                                    s.phone,
                                                    s.totalPurchases,
                                                    s.purchaseCount,
                                                    s.medicinesSupplied,
                                                    s.averageOrderValue,
                                                    s.rating,
                                                ])
                                            )
                                        }
                                        className="btn-primary text-xs"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                            <th className="text-left py-2 px-2.5">Supplier</th>
                                            <th className="text-right py-2 px-2.5">Total Purchases</th>
                                            <th className="text-center py-2 px-2.5">Orders</th>
                                            <th className="text-center py-2 px-2.5">Medicines</th>
                                            <th className="text-right py-2 px-2.5">Avg Order</th>
                                            <th className="text-center py-2 px-2.5">Rating</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredSups.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                                                    No suppliers match your search.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredSups
                                                .slice((page - 1) * limit, page * limit)
                                                .map((supplier, idx) => {
                                                    const share = totalSpend > 0
                                                        ? Math.round((Number(supplier.totalPurchases || 0) / totalSpend) * 100)
                                                        : 0
                                                    const ratingNum = Number(supplier.rating || 0)
                                                    return (
                                                        <tr key={supplier._id || idx} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                                            <td className="py-2 px-2.5">
                                                                <div className="flex items-center gap-2.5">
                                                                    <span className="h-7 w-7 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                                                                        {initials(supplier.supplierName)}
                                                                    </span>
                                                                    <div className="min-w-0">
                                                                        <p className="font-semibold text-slate-800 truncate">{supplier.supplierName}</p>
                                                                        <p className="font-mono text-[10px] text-slate-500">{supplier.phone || '-'}</p>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="text-right py-2 px-2.5 whitespace-nowrap">
                                                                <p className="font-mono font-bold text-teal-700">
                                                                    {formatCurrency(supplier.totalPurchases)}
                                                                </p>
                                                                <div className="mt-1 ml-auto w-20 h-1 rounded-full bg-slate-100 overflow-hidden">
                                                                    <div
                                                                        className="h-full rounded-full bg-teal-500"
                                                                        style={{ width: `${Math.max(4, share)}%` }}
                                                                    />
                                                                </div>
                                                            </td>
                                                            <td className="text-center py-2 px-2.5">
                                                                <span className="pill font-mono text-[10px]">{supplier.purchaseCount}</span>
                                                            </td>
                                                            <td className="text-center py-2 px-2.5">
                                                                <span className="pill font-mono text-[10px]">{supplier.medicinesSupplied}</span>
                                                            </td>
                                                            <td className="text-right py-2 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                                                                {formatCurrency(Number(supplier.averageOrderValue || 0))}
                                                            </td>
                                                            <td className="text-center py-2 px-2.5">
                                                                {ratingNum > 0 ? (
                                                                    <span className="badge badge-warning font-mono text-[10px]">
                                                                        ★ {ratingNum.toFixed(1)}
                                                                    </span>
                                                                ) : (
                                                                    <span className="pill text-[10px] text-slate-400">Unrated</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    )
                                                })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <Pagination
                                page={page}
                                totalPages={Math.max(1, Math.ceil(filteredSups.length / limit))}
                                total={filteredSups.length}
                                limit={limit}
                                onPageChange={setPage}
                                onLimitChange={(nextLimit) => {
                                    setLimit(nextLimit)
                                    setPage(1)
                                }}
                            />
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'gst' && gstData && (() => {
                const totals = gstData.totals || {}
                const slabs = Array.isArray(gstData.slabs) ? gstData.slabs : []
                const invoices = Array.isArray(gstData.invoices) ? gstData.invoices : []
                const effectiveRate =
                    Number(totals.totalTaxableValue || 0) > 0
                        ? ((Number(totals.totalGST || 0) / Number(totals.totalTaxableValue || 0)) * 100).toFixed(1)
                        : '0.0'

                const slabUnitsTotal = slabs.reduce((s, x) => s + Number(x.units || 0), 0)
                const slabTaxableTotal = slabs.reduce((s, x) => s + Number(x.taxableValue || 0), 0)
                const slabCgstTotal = slabs.reduce((s, x) => s + Number(x.cgst || 0), 0)
                const slabSgstTotal = slabs.reduce((s, x) => s + Number(x.sgst || 0), 0)
                const slabGstTotal = slabs.reduce((s, x) => s + Number(x.totalGst || 0), 0)
                const slabGrossTotal = slabs.reduce((s, x) => s + Number(x.grossValue || 0), 0)

                const q = gstSearch.trim().toLowerCase()
                const filteredInvoices = invoices.filter(
                    (inv) =>
                        !q ||
                        String(inv.billNumber || '').toLowerCase().includes(q) ||
                        String(inv.customerName || '').toLowerCase().includes(q)
                )

                const periodText =
                    startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Today'}` : 'All Time'

                return (
                    <div key="tab-gst" className="animate-report-enter space-y-1.5">
                        {/* Toolbar Card */}
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="section-title text-base text-slate-900">GST Tax Summary</h2>
                                        <span className="badge badge-success text-[10px]">GSTR-1 Ready</span>
                                        {settings?.gstin && (
                                            <span className="pill font-mono text-[10px]">GSTIN: {settings.gstin}</span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        Slab-wise CGST/SGST breakdown across {totals.totalInvoices || 0} completed bills
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            printReportDocument({
                                                title: 'GST Tax Summary (GSTR-1 Ready)',
                                                pharmacy: settings,
                                                period: periodText,
                                                kpis: [
                                                    { label: 'Taxable Value', value: formatCurrency(totals.totalTaxableValue) },
                                                    { label: 'CGST', value: formatCurrency(totals.totalCGST) },
                                                    { label: 'SGST', value: formatCurrency(totals.totalSGST) },
                                                    { label: 'Gross Invoice Value', value: formatCurrency(totals.totalInvoiceValue) },
                                                ],
                                                columns: [
                                                    { label: 'GST Slab' },
                                                    { label: 'Units', align: 'right' },
                                                    { label: 'Taxable Value', align: 'right' },
                                                    { label: 'CGST', align: 'right' },
                                                    { label: 'SGST', align: 'right' },
                                                    { label: 'Total GST', align: 'right' },
                                                    { label: 'Gross Value', align: 'right' },
                                                ],
                                                rows: slabs.map((s) => [
                                                    `${s.rate}%`,
                                                    s.units,
                                                    formatCurrency(s.taxableValue),
                                                    formatCurrency(s.cgst),
                                                    formatCurrency(s.sgst),
                                                    formatCurrency(s.totalGst),
                                                    formatCurrency(s.grossValue),
                                                ]),
                                            })
                                        }
                                        className="btn-secondary text-xs"
                                    >
                                        Print / PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `gst-slabs-${new Date().toISOString().split('T')[0]}.csv`,
                                                ['GST Rate %', 'Units Sold', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Gross Value'],
                                                slabs.map((s) => [
                                                    `${s.rate}%`,
                                                    s.units,
                                                    s.taxableValue.toFixed(2),
                                                    s.cgst.toFixed(2),
                                                    s.sgst.toFixed(2),
                                                    s.totalGst.toFixed(2),
                                                    s.grossValue.toFixed(2),
                                                ])
                                            )
                                        }
                                        className="btn-secondary text-xs"
                                    >
                                        Slabs CSV
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const hsnRows = gstData.hsnSummary || []
                                            exportCSV(
                                                `hsn-summary-${new Date().toISOString().split('T')[0]}.csv`,
                                                ['HSN Code', 'GST Rate %', 'Units', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Gross Value'],
                                                hsnRows.map((h) => [
                                                    h.hsnCode,
                                                    `${h.rate}%`,
                                                    h.units,
                                                    h.taxableValue.toFixed(2),
                                                    h.cgst.toFixed(2),
                                                    h.sgst.toFixed(2),
                                                    h.totalGst.toFixed(2),
                                                    h.grossValue.toFixed(2),
                                                ])
                                            )
                                        }}
                                        className="btn-secondary text-xs"
                                    >
                                        HSN CSV
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const payload = {
                                                gstin: settings?.gstNumber || '',
                                                legal_name: settings?.pharmacyName || '',
                                                period: { startDate: startDate || 'ALL', endDate: endDate || 'ALL' },
                                                gstr1: {
                                                    b2b: invoices
                                                        .filter((inv) => inv.customerGstin)
                                                        .map((inv) => ({
                                                            ctin: inv.customerGstin,
                                                            inum: inv.billNumber,
                                                            idt: inv.date,
                                                            val: inv.totalAmount,
                                                            txval: inv.taxableValue,
                                                            camt: inv.cgst,
                                                            samt: inv.sgst,
                                                        })),
                                                    b2cs: slabs.map((s) => ({
                                                        rt: s.rate,
                                                        txval: Number(s.taxableValue.toFixed(2)),
                                                        camt: Number(s.cgst.toFixed(2)),
                                                        samt: Number(s.sgst.toFixed(2)),
                                                    })),
                                                    hsn: {
                                                        data: (gstData.hsnSummary || []).map((h) => ({
                                                            hsn_sc: h.hsnCode,
                                                            qty: h.units,
                                                            rt: h.rate,
                                                            txval: Number(h.taxableValue.toFixed(2)),
                                                            camt: Number(h.cgst.toFixed(2)),
                                                            samt: Number(h.sgst.toFixed(2)),
                                                            val: Number(h.grossValue.toFixed(2)),
                                                        })),
                                                    },
                                                },
                                                gstr3b_summary: {
                                                    outward_taxable: Number((totals.totalTaxableValue || 0).toFixed(2)),
                                                    outward_gst: Number((totals.totalGST || 0).toFixed(2)),
                                                    inward_itc_claimed: Number((totals.purchaseGstItc || 0).toFixed(2)),
                                                    net_gst_payable: Number((totals.netGstPayable ?? totals.totalGST ?? 0).toFixed(2)),
                                                },
                                            }
                                            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
                                            const url = URL.createObjectURL(blob)
                                            const a = document.createElement('a')
                                            a.href = url
                                            a.download = `gstr1-3b-${new Date().toISOString().split('T')[0]}.json`
                                            a.click()
                                            URL.revokeObjectURL(url)
                                            toast.success('Exported GSTR-1 / 3B JSON for CA')
                                        }}
                                        className="btn-secondary text-xs"
                                    >
                                        GSTR-1/3B JSON
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `gst-invoices-${new Date().toISOString().split('T')[0]}.csv`,
                                                ['Bill Number', 'Date', 'Customer', 'Payment', 'Mode', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Discount', 'Invoice Total'],
                                                filteredInvoices.map((inv) => [
                                                    inv.billNumber,
                                                    inv.date ? new Date(inv.date).toLocaleString() : '',
                                                    inv.customerName,
                                                    inv.paymentMethod,
                                                    inv.gstMode || 'exclusive',
                                                    inv.taxableValue.toFixed(2),
                                                    inv.cgst.toFixed(2),
                                                    inv.sgst.toFixed(2),
                                                    inv.gstAmount.toFixed(2),
                                                    inv.discount.toFixed(2),
                                                    inv.totalAmount.toFixed(2),
                                                ])
                                            )
                                        }
                                        className="btn-primary text-xs"
                                    >
                                        Invoices CSV
                                    </button>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                <DatePresetBar
                                    startDate={startDate}
                                    endDate={endDate}
                                    onApply={(s, e) => {
                                        setStartDate(s)
                                        setEndDate(e)
                                    }}
                                />
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="input-field w-36"
                                    />
                                    <span className="text-slate-400 text-xs font-semibold">to</span>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="input-field w-36"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Row 1: 4 GST KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone="violet"
                                label="Taxable Sales"
                                value={formatCurrency(totals.totalTaxableValue)}
                                sub={`${totals.totalInvoices || 0} completed bills`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="sky"
                                label="CGST (50%)"
                                value={formatCurrency(totals.totalCGST)}
                                sub="Central tax liability"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="sky"
                                label="SGST (50%)"
                                value={formatCurrency(totals.totalSGST)}
                                sub="State tax liability"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone="teal"
                                label="Total GST Collected"
                                value={formatCurrency(totals.totalGST)}
                                sub={
                                    settings?.purchaseSchemeEnabled || Number(totals.purchaseGstItc || 0) > 0
                                        ? `ITC: ${formatCurrency(totals.purchaseGstItc || 0)} • Net: ${formatCurrency(totals.netGstPayable ?? totals.totalGST)}`
                                        : `Gross: ${formatCurrency(totals.totalInvoiceValue)}`
                                }
                                badge={<span className="badge badge-info font-mono text-[10px]">{effectiveRate}% avg</span>}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: Slab Donut + Slab Breakdown Table */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-1.5">
                            <div className="surface-card p-2.5 flex flex-col justify-between space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm text-slate-900">GST by Tax Slab</h3>
                                        <p className="text-[11px] text-slate-500">Tax contribution across slabs</p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">{slabs.length} slabs</span>
                                </div>
                                <div className="my-auto py-1">
                                    <InteractiveDonutChart
                                        centerLabel="GST"
                                        emptyText="No GST collected in this period."
                                        items={slabs.map((s) => ({
                                            label: `GST ${s.rate}%`,
                                            value: Number(s.totalGst || 0),
                                            sub: `${s.units} units`,
                                        }))}
                                    />
                                </div>
                            </div>

                            <div className="surface-card p-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="section-title text-sm text-slate-900">Tax Slab Breakdown</h3>
                                    <span className="text-[11px] text-slate-500">{slabUnitsTotal} units billed</span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                                <th className="text-left py-2 px-2">Slab</th>
                                                <th className="text-right py-2 px-2">Units</th>
                                                <th className="text-right py-2 px-2">Taxable</th>
                                                <th className="text-right py-2 px-2">CGST</th>
                                                <th className="text-right py-2 px-2">SGST</th>
                                                <th className="text-right py-2 px-2">Total GST</th>
                                                <th className="text-right py-2 px-2">Gross</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {slabs.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="py-6 text-center text-xs text-slate-500">
                                                        No GST transactions found in the selected period.
                                                    </td>
                                                </tr>
                                            ) : (
                                                slabs.map((slab) => (
                                                    <tr key={slab.rate} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                                        <td className="py-2 px-2">
                                                            <span className="pill font-mono text-[10px] bg-teal-50 text-teal-800">
                                                                {slab.rate}%
                                                            </span>
                                                        </td>
                                                        <td className="text-right py-2 px-2 font-mono">{slab.units}</td>
                                                        <td className="text-right py-2 px-2 font-mono">
                                                            {formatCurrency(slab.taxableValue)}
                                                        </td>
                                                        <td className="text-right py-2 px-2 font-mono text-sky-700">
                                                            {formatCurrency(slab.cgst)}
                                                        </td>
                                                        <td className="text-right py-2 px-2 font-mono text-sky-700">
                                                            {formatCurrency(slab.sgst)}
                                                        </td>
                                                        <td className="text-right py-2 px-2 font-mono font-bold text-teal-700">
                                                            {formatCurrency(slab.totalGst)}
                                                        </td>
                                                        <td className="text-right py-2 px-2 font-mono font-semibold text-slate-900">
                                                            {formatCurrency(slab.grossValue)}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                        {slabs.length > 0 && (
                                            <tfoot>
                                                <tr className="border-t-2 border-slate-200 bg-slate-50/70 text-xs font-bold">
                                                    <td className="py-2 px-2 text-slate-700">Total</td>
                                                    <td className="text-right py-2 px-2 font-mono">{slabUnitsTotal}</td>
                                                    <td className="text-right py-2 px-2 font-mono">{formatCurrency(slabTaxableTotal)}</td>
                                                    <td className="text-right py-2 px-2 font-mono text-sky-700">{formatCurrency(slabCgstTotal)}</td>
                                                    <td className="text-right py-2 px-2 font-mono text-sky-700">{formatCurrency(slabSgstTotal)}</td>
                                                    <td className="text-right py-2 px-2 font-mono text-teal-700">{formatCurrency(slabGstTotal)}</td>
                                                    <td className="text-right py-2 px-2 font-mono text-slate-900">{formatCurrency(slabGrossTotal)}</td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Row 2.5: HSN-wise Summary for GSTR-1 */}
                        {Array.isArray(gstData.hsnSummary) && gstData.hsnSummary.length > 0 && (
                            <div className="surface-card p-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h3 className="section-title text-sm text-slate-900">HSN-wise Summary (GSTR-1 Table 12)</h3>
                                        <p className="text-[11px] text-slate-500">Grouped by HSN Code &amp; Tax Rate</p>
                                    </div>
                                    <span className="pill font-mono text-[10px]">{gstData.hsnSummary.length} HSN rows</span>
                                </div>
                                <div className="overflow-x-auto max-h-56 overflow-y-auto">
                                    <table className="w-full text-xs">
                                        <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                            <tr>
                                                <th className="text-left py-2 px-2">HSN Code</th>
                                                <th className="text-center py-2 px-2">Rate</th>
                                                <th className="text-right py-2 px-2">Qty</th>
                                                <th className="text-right py-2 px-2">Taxable</th>
                                                <th className="text-right py-2 px-2">CGST</th>
                                                <th className="text-right py-2 px-2">SGST</th>
                                                <th className="text-right py-2 px-2">Total GST</th>
                                                <th className="text-right py-2 px-2">Gross</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {gstData.hsnSummary.map((h, idx) => (
                                                <tr key={`${h.hsnCode}-${h.rate}-${idx}`} className="table-row border-b border-slate-100 last:border-b-0">
                                                    <td className="py-1.5 px-2 font-mono font-semibold text-slate-800">{h.hsnCode}</td>
                                                    <td className="py-1.5 px-2 text-center font-mono">{h.rate}%</td>
                                                    <td className="py-1.5 px-2 text-right font-mono">{h.units}</td>
                                                    <td className="py-1.5 px-2 text-right font-mono">{formatCurrency(h.taxableValue)}</td>
                                                    <td className="py-1.5 px-2 text-right font-mono text-sky-700">{formatCurrency(h.cgst)}</td>
                                                    <td className="py-1.5 px-2 text-right font-mono text-sky-700">{formatCurrency(h.sgst)}</td>
                                                    <td className="py-1.5 px-2 text-right font-mono font-bold text-teal-700">{formatCurrency(h.totalGst)}</td>
                                                    <td className="py-1.5 px-2 text-right font-mono font-semibold text-slate-900">{formatCurrency(h.grossValue)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Row 3: Searchable GST Invoice Register */}
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <h3 className="section-title text-sm sm:text-base text-slate-900">
                                        GST Invoice Register
                                    </h3>
                                    <span className="pill font-mono text-[10px]">{filteredInvoices.length} bills</span>
                                </div>
                                <input
                                    type="text"
                                    value={gstSearch}
                                    onChange={(e) => {
                                        setGstSearch(e.target.value)
                                        setPage(1)
                                    }}
                                    placeholder="Search bill # or customer..."
                                    className="input-field sm:w-56"
                                />
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                            <th className="text-left py-2 px-2.5">Bill #</th>
                                            <th className="text-left py-2 px-2.5">Date</th>
                                            <th className="text-left py-2 px-2.5">Customer</th>
                                            <th className="text-left py-2 px-2.5">Mode</th>
                                            <th className="text-right py-2 px-2.5">Taxable</th>
                                            <th className="text-right py-2 px-2.5">CGST</th>
                                            <th className="text-right py-2 px-2.5">SGST</th>
                                            <th className="text-right py-2 px-2.5">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredInvoices.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="py-6 text-center text-xs text-slate-400">
                                                    No GST invoices match your search.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredInvoices
                                                .slice((page - 1) * limit, page * limit)
                                                .map((inv) => (
                                                    <tr key={inv._id} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                                        <td className="py-2 px-2.5 font-mono font-semibold text-teal-700">
                                                            {inv.billNumber}
                                                        </td>
                                                        <td className="py-2 px-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                                            {inv.date ? new Date(inv.date).toLocaleDateString() : '-'}
                                                        </td>
                                                        <td className="py-2 px-2.5 text-slate-800">{inv.customerName}</td>
                                                        <td className="py-2 px-2.5">
                                                            <span
                                                                className={`pill text-[10px] ${inv.gstMode === 'inclusive'
                                                                    ? 'bg-teal-50 text-teal-800'
                                                                    : ''
                                                                    }`}
                                                            >
                                                                {inv.gstMode === 'inclusive' ? 'MRP Incl.' : 'Excl.'}
                                                            </span>
                                                        </td>
                                                        <td className="text-right py-2 px-2.5 font-mono">
                                                            {formatCurrency(inv.taxableValue)}
                                                        </td>
                                                        <td className="text-right py-2 px-2.5 font-mono text-sky-700">
                                                            {formatCurrency(inv.cgst)}
                                                        </td>
                                                        <td className="text-right py-2 px-2.5 font-mono text-sky-700">
                                                            {formatCurrency(inv.sgst)}
                                                        </td>
                                                        <td className="text-right py-2 px-2.5 font-mono font-bold text-teal-700">
                                                            {formatCurrency(inv.totalAmount)}
                                                        </td>
                                                    </tr>
                                                ))
                                        )}
                                    </tbody>
                                </table>
                                <Pagination
                                    page={page}
                                    totalPages={Math.max(1, Math.ceil(filteredInvoices.length / limit))}
                                    total={filteredInvoices.length}
                                    limit={limit}
                                    onPageChange={setPage}
                                    onLimitChange={(nextLimit) => {
                                        setLimit(nextLimit)
                                        setPage(1)
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'schedule' && scheduleData && (() => {
                const term = scheduleSearch.trim().toLowerCase()
                const filteredEntries = (scheduleData.entries || []).filter(
                    (e) =>
                        !term ||
                        e.billNumber?.toLowerCase().includes(term) ||
                        e.patientName?.toLowerCase().includes(term) ||
                        e.doctorName?.toLowerCase().includes(term) ||
                        e.prescriptionNumber?.toLowerCase().includes(term) ||
                        e.medicineName?.toLowerCase().includes(term)
                )

                const schedulePills = [
                    { id: 'h1x', label: 'H1 & X (Statutory)' },
                    { id: 'all', label: 'All (H / H1 / X)' },
                    { id: 'H1', label: 'Sch H1' },
                    { id: 'X', label: 'Sch X' },
                    { id: 'H', label: 'Sch H' },
                ]

                return (
                    <div key="tab-schedule" className="animate-report-enter space-y-1.5">
                        {/* Toolbar Card */}
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="section-title text-base text-slate-900">
                                            Schedule H / H1 / X Drug Register
                                        </h2>
                                        <span className="badge badge-warning text-[10px]">Statutory Compliance</span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        Drug-inspector compliance log for prescription-controlled medicines.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            printScheduleRegister(filteredEntries, settings, {
                                                startDate,
                                                endDate,
                                                scheduleFilter,
                                            })
                                        }
                                        className="btn-secondary text-xs"
                                    >
                                        Print Register
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCSV(
                                                `schedule-register-${scheduleFilter}-${new Date().toISOString().split('T')[0]}.csv`,
                                                ['Date', 'Bill #', 'Patient', 'Phone', 'Doctor Name', 'Rx #', 'Medicine', 'Generic Salt', 'Batch', 'Schedule', 'Qty'],
                                                filteredEntries.map((e) => [
                                                    e.date ? new Date(e.date).toLocaleString() : '',
                                                    e.billNumber,
                                                    e.patientName,
                                                    e.patientPhone,
                                                    e.doctorName,
                                                    e.prescriptionNumber,
                                                    e.medicineName,
                                                    e.genericSalt,
                                                    e.batchNumber,
                                                    e.scheduleType,
                                                    e.quantity,
                                                ])
                                            )
                                        }
                                        className="btn-primary text-xs"
                                    >
                                        Export CSV
                                    </button>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1">
                                    {schedulePills.map((p) => (
                                        <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => setScheduleFilter(p.id)}
                                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${scheduleFilter === p.id
                                                ? 'bg-teal-600 text-white border-teal-600'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                }`}
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <DatePresetBar
                                        startDate={startDate}
                                        endDate={endDate}
                                        onApply={(s, e) => {
                                            setStartDate(s)
                                            setEndDate(e)
                                        }}
                                    />
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="input-field w-36"
                                    />
                                    <span className="text-slate-400 text-xs font-semibold">to</span>
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="input-field w-36"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Row 1: 4 Schedule KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                            <ReportKpiCard
                                delay={0}
                                tone="violet"
                                label="Register Entries"
                                value={scheduleData.summary?.totalEntries || 0}
                                sub={`Across ${scheduleData.summary?.uniqueBills || 0} bills`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="teal"
                                label="Total Units Dispensed"
                                value={scheduleData.summary?.totalUnits || 0}
                                sub="Controlled Rx units"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="amber"
                                label="Schedule H1 / X Units"
                                value={(scheduleData.summary?.h1Units || 0) + (scheduleData.summary?.xUnits || 0)}
                                sub={`H1: ${scheduleData.summary?.h1Units || 0} • X: ${scheduleData.summary?.xUnits || 0}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone="sky"
                                label="Schedule H Units"
                                value={scheduleData.summary?.hUnits || 0}
                                sub="Standard prescription"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 2: Searchable Dispensation Log Card */}
                        <div className="surface-card p-2.5 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <h3 className="section-title text-sm sm:text-base text-slate-900">
                                        Dispensation Log
                                    </h3>
                                    <span className="pill font-mono text-[10px]">{filteredEntries.length} entries</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="text"
                                        placeholder="Search bill, patient, doctor, Rx #, medicine..."
                                        value={scheduleSearch}
                                        onChange={(e) => {
                                            setScheduleSearch(e.target.value)
                                            setPage(1)
                                        }}
                                        className="input-field sm:w-64"
                                    />
                                    {scheduleSearch && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setScheduleSearch('')
                                                setPage(1)
                                            }}
                                            className="btn-secondary text-xs"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                            <th className="text-left py-2 px-2.5">Date</th>
                                            <th className="text-left py-2 px-2.5">Bill #</th>
                                            <th className="text-left py-2 px-2.5">Patient</th>
                                            <th className="text-left py-2 px-2.5">Doctor / Rx #</th>
                                            <th className="text-left py-2 px-2.5">Medicine &amp; Batch</th>
                                            <th className="text-center py-2 px-2.5">Schedule</th>
                                            <th className="text-right py-2 px-2.5">Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredEntries.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                                                    No scheduled drug dispensations match your filter. Switch to &quot;All (H / H1 / X)&quot; to include Schedule H items.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredEntries
                                                .slice((page - 1) * limit, page * limit)
                                                .map((entry) => (
                                                    <tr key={entry._id} className="table-row border-b border-slate-100 last:border-b-0 text-xs">
                                                        <td className="py-2 px-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                                            {entry.date ? new Date(entry.date).toLocaleDateString() : '-'}
                                                        </td>
                                                        <td className="py-2 px-2.5 font-mono font-semibold text-teal-700 whitespace-nowrap">
                                                            {entry.billNumber}
                                                        </td>
                                                        <td className="py-2 px-2.5">
                                                            <div className="font-semibold text-slate-800">{entry.patientName}</div>
                                                            {entry.patientPhone && (
                                                                <div className="font-mono text-[10px] text-slate-500">{entry.patientPhone}</div>
                                                            )}
                                                        </td>
                                                        <td className="py-2 px-2.5">
                                                            <div className="text-slate-700 font-medium">{entry.doctorName || '-'}</div>
                                                            {entry.prescriptionNumber && (
                                                                <span className="inline-block mt-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                                                                    Rx: {entry.prescriptionNumber}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-2 px-2.5">
                                                            <div className="font-semibold text-slate-800">{entry.medicineName}</div>
                                                            <div className="font-mono text-[10px] text-slate-500">
                                                                {entry.batchNumber || '-'}
                                                                {entry.genericSalt ? ` • ${entry.genericSalt}` : ''}
                                                            </div>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-center">
                                                            <span
                                                                className={`badge text-[10px] ${entry.scheduleType === 'X'
                                                                    ? 'badge-danger'
                                                                    : entry.scheduleType === 'H1'
                                                                        ? 'badge-warning'
                                                                        : 'badge-info'
                                                                    }`}
                                                            >
                                                                Sch {entry.scheduleType}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 px-2.5 text-right font-mono font-bold text-teal-700">
                                                            {entry.quantity}
                                                        </td>
                                                    </tr>
                                                ))
                                        )}
                                    </tbody>
                                </table>
                                <Pagination
                                    page={page}
                                    totalPages={Math.max(1, Math.ceil(filteredEntries.length / limit))}
                                    total={filteredEntries.length}
                                    limit={limit}
                                    onPageChange={setPage}
                                    onLimitChange={(nextLimit) => {
                                        setLimit(nextLimit)
                                        setPage(1)
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                )
            })()}

            {!loading && activeTab === 'inventory' && inventoryData && (
                <InventoryValuationTab
                    data={inventoryData}
                    isAdmin={isAdmin}
                    settings={settings}
                    toast={toast}
                />
            )}

            {!loading && activeTab === 'staff' && staffData && (
                <StaffPerformanceTab
                    data={staffData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    settings={settings}
                    toast={toast}
                />
            )}

            {!loading && activeTab === 'returns' && returnsData && (
                <ReturnsAuditTab
                    data={returnsData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    settings={settings}
                    toast={toast}
                />
            )}

            {!loading && activeTab === 'lab' && labData && (
                <LabTestsTab
                    data={labData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    onRefresh={loadReportData}
                    settings={settings}
                    toast={toast}
                />
            )}

            {!loading && activeTab === 'customers' && customersReportData && (
                <CustomersReportTab
                    data={customersReportData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    toast={toast}
                />
            )}

            {!loading && activeTab === 'expenses' && isAdmin && expensesData && (
                <ExpensesTab
                    data={expensesData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    onRefresh={loadReportData}
                    toast={toast}
                    confirm={confirm}
                />
            )}

            {!loading && activeTab === 'doctors' && doctorsData && (
                <DoctorsTab
                    data={doctorsData}
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={setStartDate}
                    onEndDateChange={setEndDate}
                    onPresetApply={(s, e) => {
                        setStartDate(s)
                        setEndDate(e)
                    }}
                    toast={toast}
                />
            )}

            {!loading && (activeTab === 'batches' || activeTab === 'movements') && (
                <BatchLedgerTab mode={activeTab} currency={settings?.currency || 'INR'} />
            )}
        </div>
    )
}
