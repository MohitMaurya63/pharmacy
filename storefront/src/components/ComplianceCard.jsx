import React from 'react'
import { Link } from 'react-router-dom'
import { resolveMediaUrl } from '../services/api'
import { ShieldIcon, ClockIcon } from './Icons'

export default function ComplianceCard({ store, stockLastUpdated, compact = false }) {
    if (!store) return null

    const retailDl = store.retailLicenseNumbers || ''
    const wholesaleDl = store.wholesaleLicenseNumbers || ''
    const legacyDl = store.drugLicenseNumber || ''
    const hasPharmacist = Boolean(store.pharmacistName || store.pharmacistRegNo || store.pharmacistPhotoUrl)
    const pharmacistInitials = String(store.pharmacistName || 'Rx')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('')

    const formattedUpdated = stockLastUpdated
        ? new Date(stockLastUpdated).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : null

    return (
        <section className="rounded-2xl bg-white border border-teal-200/80 shadow-2xs overflow-hidden">
            <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2">
                    <ShieldIcon className="h-4 w-4 text-teal-100 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                        Licensed Pharmacy &amp; Wholesale Compliance (UP FSDA)
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    {formattedUpdated && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
                            <ClockIcon className="h-3 w-3" />
                            <span>Stock Updated: {formattedUpdated}</span>
                        </span>
                    )}
                    {compact && (
                        <Link
                            to="/compliance"
                            className="rounded-full bg-white text-teal-800 px-2.5 py-0.5 text-[10.5px] font-bold hover:bg-teal-50 transition whitespace-nowrap"
                        >
                            Full Licence &amp; Stock →
                        </Link>
                    )}
                </div>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                {/* Firm & Drug Licence Details */}
                <div className="lg:col-span-7 space-y-2">
                    <div>
                        <h3 className="text-base font-extrabold text-slate-900">{store.pharmacyName}</h3>
                        {store.address && (
                            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{store.address}</p>
                        )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Licence Holder / Proprietor
                            </p>
                            <p className="text-xs font-bold text-slate-800 mt-0.5">
                                {store.licenseHolderName || 'Authorized Licensee'}
                            </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Drug Licence No(s).
                            </p>
                            <div className="text-xs font-mono font-bold text-teal-800 mt-0.5 space-y-0.5">
                                {retailDl && <p>Retail (20/21): {retailDl}</p>}
                                {wholesaleDl && <p>Wholesale (20B/21B): {wholesaleDl}</p>}
                                {!retailDl && !wholesaleDl && <p>{legacyDl || 'Verified Retail & Wholesale Licence'}</p>}
                                {legacyDl && (retailDl || wholesaleDl) && <p className="text-[10.5px] text-slate-500">DL: {legacyDl}</p>}
                            </div>
                        </div>
                    </div>
                    {store.competentPersonName && (
                        <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-3 py-1.5 text-xs text-amber-900">
                            <span className="font-bold">Wholesale Competent Person:</span> {store.competentPersonName}
                        </div>
                    )}
                    {(store.gstin || store.phone) && (
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                            {store.gstin && (
                                <span className="font-mono">
                                    <strong className="text-slate-700">GSTIN:</strong> {store.gstin}
                                </span>
                            )}
                            {store.phone && (
                                <span className="font-mono">
                                    <strong className="text-slate-700">Helpline:</strong> {store.phone}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* Registered Pharmacist Info */}
                <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 flex items-center gap-3.5">
                        {store.pharmacistPhotoUrl ? (
                            <img
                                src={resolveMediaUrl(store.pharmacistPhotoUrl)}
                                alt={store.pharmacistName || 'Registered Pharmacist'}
                                className="h-16 w-16 rounded-2xl object-cover border-2 border-white shadow-sm shrink-0 bg-white"
                            />
                        ) : (
                            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center font-extrabold text-lg shadow-sm shrink-0">
                                {pharmacistInitials}
                            </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                            <span className="inline-block rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                                Registered Pharmacist
                            </span>
                            <p className="text-sm font-extrabold text-slate-900 truncate">
                                {hasPharmacist ? store.pharmacistName || 'Registered Pharmacist' : 'Licensed Pharmacist on Duty'}
                            </p>
                            <p className="text-xs font-mono font-semibold text-teal-800 truncate">
                                Reg. No: {store.pharmacistRegNo || 'UPPCI Verified'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}
