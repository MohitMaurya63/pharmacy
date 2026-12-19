import React, { useEffect, useState } from 'react'
import { formatCurrency } from '../../utils/format'
import { exportToCSV } from '../../utils/csvExport'
import Pagination from '../common/Pagination'
import { ReportKpiCard } from './ReportCharts'
import { DatePresetBar } from './ExtraReportTabs'

export default function DoctorsTab({
    data,
    startDate,
    endDate,
    onStartDateChange,
    onEndDateChange,
    onPresetApply,
    toast,
}) {
    const [search, setSearch] = useState('')
    const [commissionPct, setCommissionPct] = useState('0')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(25)

    useEffect(() => {
        setPage(1)
    }, [search, startDate, endDate])

    const summary = data?.summary || {
        totalDoctors: 0,
        totalBills: 0,
        totalRevenue: 0,
        topDoctorName: '-',
        topDoctorRevenue: 0,
    }
    const doctors = data?.doctors || []
    const pct = Math.max(0, Math.min(100, Number(commissionPct || 0)))

    const filtered = doctors.filter((d) => {
        const q = search.trim().toLowerCase()
        if (!q) return true
        return String(d.doctorName || '').toLowerCase().includes(q)
    })

    const totalCommission = Number(((summary.totalRevenue * pct) / 100).toFixed(2))

    return (
        <div className="animate-report-enter space-y-2">
            <div className="surface-card p-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
                <div>
                    <h2 className="section-title text-sm sm:text-base text-slate-900">
                        Doctor-wise Prescription Sales &amp; Commission
                    </h2>
                    <p className="text-[11px] text-slate-500">
                        Track revenue generated from each doctor&apos;s prescriptions and estimate referral commissions.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <DatePresetBar startDate={startDate} endDate={endDate} onApply={onPresetApply} />
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => onStartDateChange(e.target.value)}
                        className="input-field py-1 text-xs w-auto"
                    />
                    <span className="text-slate-400 text-xs">to</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => onEndDateChange(e.target.value)}
                        className="input-field py-1 text-xs w-auto"
                    />
                    <button
                        type="button"
                        onClick={() => {
                            exportToCSV(
                                `doctor-sales-${new Date().toISOString().split('T')[0]}.csv`,
                                ['Doctor Name', 'Bills', 'Patients', 'Total Revenue', 'Avg Bill', `Commission (${pct}%)`, 'Top Medicines'],
                                filtered.map((d) => [
                                    d.doctorName,
                                    d.billsCount,
                                    d.uniquePatients,
                                    d.totalRevenue.toFixed(2),
                                    d.avgBillValue.toFixed(2),
                                    ((d.totalRevenue * pct) / 100).toFixed(2),
                                    (d.topMedicines || []).join('; '),
                                ])
                            )
                            toast.success('Exported doctor report CSV')
                        }}
                        className="btn-primary text-xs"
                    >
                        Export CSV
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
                <ReportKpiCard
                    delay={0}
                    tone="teal"
                    label="Active Doctors"
                    value={summary.totalDoctors}
                    sub={`${summary.totalBills} Rx bills`}
                />
                <ReportKpiCard
                    delay={40}
                    tone="emerald"
                    label="Rx-Linked Revenue"
                    value={formatCurrency(summary.totalRevenue)}
                    sub="Completed prescription bills"
                />
                <ReportKpiCard
                    delay={80}
                    tone="sky"
                    label="Top Prescribing Doctor"
                    value={summary.topDoctorName}
                    sub={formatCurrency(summary.topDoctorRevenue)}
                />
                <ReportKpiCard
                    delay={120}
                    tone="amber"
                    label={`Est. Commission (${pct}%)`}
                    value={formatCurrency(totalCommission)}
                    sub="Adjust % below"
                />
            </div>

            <div className="surface-card p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                        type="text"
                        placeholder="Search doctor name..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input-field flex-1 min-w-[200px]"
                    />
                    <div className="flex items-center gap-2">
                        <label className="field-label whitespace-nowrap">Commission %:</label>
                        <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={commissionPct}
                            onChange={(e) => setCommissionPct(e.target.value)}
                            className="input-field w-20 font-mono text-center"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="text-left py-2 px-2.5">Doctor Name</th>
                                <th className="text-right py-2 px-2.5">Bills</th>
                                <th className="text-right py-2 px-2.5">Patients</th>
                                <th className="text-right py-2 px-2.5">Total Sales</th>
                                <th className="text-right py-2 px-2.5">Avg Bill</th>
                                <th className="text-right py-2 px-2.5">Est. Comm ({pct}%)</th>
                                <th className="text-left py-2 px-2.5">Top Prescribed</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="py-8 text-center text-slate-400">
                                        No prescription bills with Doctor Name recorded in this period.
                                    </td>
                                </tr>
                            ) : (
                                filtered.slice((page - 1) * limit, page * limit).map((doc) => (
                                    <tr key={doc.doctorName} className="table-row border-b border-slate-100 last:border-b-0">
                                        <td className="py-2 px-2.5 font-semibold text-slate-800">{doc.doctorName}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{doc.billsCount}</td>
                                        <td className="py-2 px-2.5 text-right font-mono">{doc.uniquePatients}</td>
                                        <td className="py-2 px-2.5 text-right font-mono font-bold text-teal-700">
                                            {formatCurrency(doc.totalRevenue)}
                                        </td>
                                        <td className="py-2 px-2.5 text-right font-mono text-slate-600">
                                            {formatCurrency(doc.avgBillValue)}
                                        </td>
                                        <td className="py-2 px-2.5 text-right font-mono font-semibold text-amber-700">
                                            {formatCurrency((doc.totalRevenue * pct) / 100)}
                                        </td>
                                        <td className="py-2 px-2.5 text-slate-500 truncate max-w-[220px]">
                                            {(doc.topMedicines || []).join(', ') || '-'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {filtered.length > 0 && (
                    <Pagination
                        page={page}
                        totalPages={Math.max(1, Math.ceil(filtered.length / limit))}
                        total={filtered.length}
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
    )
}
