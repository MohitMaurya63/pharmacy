import React from 'react'
import { Link } from 'react-router-dom'
import { useStoreAuth } from '../context/StoreAuthContext'
import { ClockIcon, MapPinIcon, PhoneIcon, ShieldIcon, StoreIcon, TruckIcon } from './Icons'

export default function StoreFooter({ store, categories = [], onSelectCategory, onOpenRx, onOpenTrack }) {
    const { openAuthModal } = useStoreAuth()
    const pharmacyName = store?.pharmacyName || 'MedCare Pharmacy'
    const topCategories = categories.slice(0, 6)

    return (
        <>
            {/* Compact Mobile App Trust Footer */}
            <div className="sm:hidden py-4 px-3 text-center text-[10.5px] text-slate-400 space-y-0.5">
                <p className="font-semibold text-slate-500">{pharmacyName} • Licensed E-Pharmacy</p>
                <p>100% Genuine Medicines • Secure Ordering</p>
            </div>

            <footer className="hidden sm:block bg-slate-900 text-slate-300 border-t border-slate-800 mt-8">
            {/* Trust Strip */}
            <div className="border-b border-slate-800 bg-slate-950/50">
                <div className="w-full px-3 sm:px-6 py-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="flex items-center gap-2.5">
                        <span className="h-9 w-9 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0">
                            <ShieldIcon className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-xs font-bold text-white">100% Genuine Medicines</p>
                            <p className="text-[10.5px] text-slate-400">Sourced from licensed distributors</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <span className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                            <TruckIcon className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-xs font-bold text-white">Express Doorstep Delivery</p>
                            <p className="text-[10.5px] text-slate-400">Same-day local dispatch</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <span className="h-9 w-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                            <StoreIcon className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-xs font-bold text-white">Click &amp; Collect Pickup</p>
                            <p className="text-[10.5px] text-slate-400">Order online, pick up in 30 mins</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <span className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                            <ClockIcon className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-xs font-bold text-white">Pharmacist Verified</p>
                            <p className="text-[10.5px] text-slate-400">Every Rx checked before dispatch</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Multi-Column Footer */}
            <div className="w-full px-3 sm:px-6 py-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Brand & License Info */}
                <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                            Rx
                        </div>
                        <div>
                            <p className="text-sm font-bold text-white leading-tight">{pharmacyName}</p>
                            <p className="text-[10px] text-teal-400 font-semibold">Licensed Online Pharmacy</p>
                        </div>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                        Your trusted neighborhood pharmacy online. Order authentic prescription medicines, OTC essentials, and diagnostic lab tests with doorstep delivery or counter pickup.
                    </p>
                    {(store?.drugLicenseNumber || store?.retailLicenseNumbers || store?.wholesaleLicenseNumbers || store?.licenseHolderName || store?.pharmacistName || store?.competentPersonName || store?.gstin) && (
                        <div className="pt-1 space-y-0.5 text-[10.5px] text-slate-400 font-mono">
                            {store.licenseHolderName && <p>Licence Holder: {store.licenseHolderName}</p>}
                            {store.retailLicenseNumbers && <p>Retail DL (20/21): {store.retailLicenseNumbers}</p>}
                            {store.wholesaleLicenseNumbers && <p>Wholesale DL (20B/21B): {store.wholesaleLicenseNumbers}</p>}
                            {store.drugLicenseNumber && <p>DL No: {store.drugLicenseNumber}</p>}
                            {store.pharmacistName && (
                                <p>
                                    Pharmacist: {store.pharmacistName}
                                    {store.pharmacistRegNo ? ` (${store.pharmacistRegNo})` : ''}
                                </p>
                            )}
                            {store.competentPersonName && <p>Competent Person: {store.competentPersonName}</p>}
                            {store.gstin && <p>GSTIN: {store.gstin}</p>}
                        </div>
                    )}
                </div>

                {/* Quick Links */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white">Quick Links</h4>
                    <ul className="space-y-1.5 text-xs">
                        <li>
                            <Link to="/" className="hover:text-teal-400 transition">Browse All Medicines</Link>
                        </li>
                        <li>
                            <button type="button" onClick={onOpenRx} className="hover:text-teal-400 transition text-left">
                                Order with Prescription (Rx)
                            </button>
                        </li>
                        <li>
                            <button type="button" onClick={onOpenTrack} className="hover:text-teal-400 transition text-left">
                                Track Your Order
                            </button>
                        </li>
                        <li>
                            <Link to="/compliance" className="hover:text-teal-400 transition">FSDA Licence &amp; Live Stock</Link>
                        </li>
                        <li>
                            <Link to="/account" className="hover:text-teal-400 transition">My Account &amp; Orders</Link>
                        </li>
                        <li>
                            <button
                                type="button"
                                onClick={() => openAuthModal('login')}
                                className="hover:text-teal-400 transition"
                            >
                                Customer Login / Register
                            </button>
                        </li>
                    </ul>
                </div>

                {/* Popular Categories */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white">Categories</h4>
                    <ul className="space-y-1.5 text-xs">
                        {topCategories.length > 0 ? (
                            topCategories.map((cat) => (
                                <li key={cat}>
                                    {typeof onSelectCategory === 'function' ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onSelectCategory(cat)
                                                window.scrollTo({ top: 0, behavior: 'smooth' })
                                            }}
                                            className="hover:text-teal-400 transition text-left"
                                        >
                                            {cat}
                                        </button>
                                    ) : (
                                        <Link to={`/?category=${encodeURIComponent(cat)}`} className="hover:text-teal-400 transition">
                                            {cat}
                                        </Link>
                                    )}
                                </li>
                            ))
                        ) : (
                            <>
                                <li><Link to="/" className="hover:text-teal-400 transition">Prescription Medicines</Link></li>
                                <li><Link to="/" className="hover:text-teal-400 transition">Vitamins &amp; Supplements</Link></li>
                                <li><Link to="/" className="hover:text-teal-400 transition">Diabetes &amp; Cardiac Care</Link></li>
                                <li><Link to="/" className="hover:text-teal-400 transition">Pain &amp; Fever Relief</Link></li>
                            </>
                        )}
                    </ul>
                </div>

                {/* Store Contact & Hours */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white">Store Contact &amp; Hours</h4>
                    <div className="space-y-2 text-xs text-slate-400">
                        {store?.address && (
                            <p className="flex items-start gap-2">
                                <MapPinIcon className="h-3.5 w-3.5 text-teal-400 shrink-0 mt-0.5" />
                                <span>{store.address}</span>
                            </p>
                        )}
                        {store?.phone && (
                            <p className="flex items-center gap-2">
                                <PhoneIcon className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                                <span className="font-mono text-slate-200">{store.phone}</span>
                            </p>
                        )}
                        {store?.email && (
                            <p className="text-slate-300 truncate">{store.email}</p>
                        )}
                        {store?.businessHours && (
                            <p className="flex items-center gap-2">
                                <ClockIcon className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                                <span>Open Daily: {store.businessHours.opening} – {store.businessHours.closing}</span>
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* Bottom Copyright */}
            <div className="border-t border-slate-800 px-3 sm:px-6 py-3 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
                <p>© {new Date().getFullYear()} {pharmacyName}. All rights reserved.</p>
                <p>100% Authentic Pharmacy • Secure Online Ordering</p>
            </div>
        </footer>
        </>
    )
}
