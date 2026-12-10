import React from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'

export default function Footer() {
    const { user } = useAuth()
    const { settings } = useSettings()
    const year = new Date().getFullYear()

    const opening = settings?.businessHours?.opening || '09:00'
    const closing = settings?.businessHours?.closing || '21:00'

    return (
        <footer className="mt-auto border-t border-slate-200 bg-white px-2 py-1">
            <div className="w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-display font-semibold text-slate-800">
                        {settings?.pharmacyName || 'Pharmacy POS'}
                    </span>
                    <span>
                        Hours: <strong className="font-mono text-slate-700">{opening}–{closing}</strong>
                    </span>
                    {settings?.phone && <span>Tel: {settings.phone}</span>}
                    <span>© {year}</span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link to="/pos" className="font-medium text-slate-600 hover:text-teal-700 transition">
                        POS Billing
                    </Link>
                    <Link to="/medicines" className="font-medium text-slate-600 hover:text-teal-700 transition">
                        Medicines
                    </Link>
                    <Link to="/sales" className="font-medium text-slate-600 hover:text-teal-700 transition">
                        Sales
                    </Link>
                    <Link to="/reports" className="font-medium text-slate-600 hover:text-teal-700 transition">
                        Reports
                    </Link>
                    {user?.role === 'admin' && (
                        <Link to="/settings" className="font-medium text-slate-600 hover:text-teal-700 transition">
                            Settings
                        </Link>
                    )}
                    <span className="pill bg-teal-50 text-teal-800 border border-teal-200/80 font-mono">
                        {settings?.currency || 'INR'} • GST {settings?.defaultGSTRate ?? 18}%
                    </span>
                </div>
            </div>
        </footer>
    )
}
