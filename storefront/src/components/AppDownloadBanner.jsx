import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { formatCurrency } from '../utils/format'
import { FlaskIcon, PhoneIcon, ShieldIcon, TruckIcon, UploadIcon } from './Icons'

export default function AppDownloadBanner({ store }) {
    const [qrUrl, setQrUrl] = useState('')
    const [installPrompt, setInstallPrompt] = useState(null)

    const isNativeApp = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.())
    const pharmacyName = store?.pharmacyName || 'MedCare Plus Pharmacy'
    const currency = store?.currency || 'INR'
    const topCoupon = store?.coupons?.[0] || { code: 'FIRST10', type: 'percent', value: 10 }
    const apkPath = '/downloads/medcare-pharmacy.apk'

    useEffect(() => {
        const handler = (e) => {
            e.preventDefault()
            setInstallPrompt(e)
        }
        window.addEventListener('beforeinstallprompt', handler)
        return () => window.removeEventListener('beforeinstallprompt', handler)
    }, [])

    useEffect(() => {
        if (isNativeApp) return
        const target =
            typeof window !== 'undefined'
                ? `${window.location.origin}${apkPath}`
                : apkPath
        QRCode.toDataURL(target, { width: 128, margin: 1 })
            .then((url) => setQrUrl(url))
            .catch(() => setQrUrl(''))
    }, [isNativeApp])

    if (isNativeApp) return null

    const handleInstallPwa = async () => {
        if (!installPrompt) return
        installPrompt.prompt()
        await installPrompt.userChoice
        setInstallPrompt(null)
    }

    return (
        <section className="rounded-2xl bg-gradient-to-r from-slate-50 via-white to-amber-50/40 border border-slate-200/90 px-4 py-4 sm:px-8 sm:pt-5 sm:pb-0 overflow-hidden shadow-xs">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
                {/* Left: Headline, Buttons, Live QR */}
                <div className="lg:col-span-7 space-y-3.5 sm:pb-5 self-center">
                    <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-800">
                            <ShieldIcon className="h-3 w-3" />
                            <span>Official Mobile App</span>
                        </span>
                        <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 leading-tight">
                            Download the {pharmacyName} app. Trusted healthcare, at your fingertips.
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 max-w-xl">
                            Order genuine medicines, upload prescriptions, book lab tests, and track live deliveries in one tap.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                        <div className="flex flex-col gap-2">
                            <a
                                href={apkPath}
                                download="MedCare-Pharmacy.apk"
                                className="inline-flex items-center gap-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 shadow-sm transition active:scale-95"
                            >
                                <svg className="h-5 w-5 text-emerald-400 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24a11.43 11.43 0 0 0-8.94 0L5.65 5.67c-.19-.28-.54-.37-.83-.22-.3.16-.42.54-.26.85l1.84 3.18C4.83 10.75 3.63 12.66 3.5 14.8h17c-.13-2.14-1.33-4.05-2.9-5.32zM8.5 13a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm7 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM5 16v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4H5z" />
                                </svg>
                                <div className="text-left leading-tight">
                                    <span className="block text-[9px] uppercase tracking-wider text-slate-300">
                                        Direct Download
                                    </span>
                                    <span className="block text-xs font-bold">Android App (.APK)</span>
                                </div>
                            </a>

                            {installPrompt && (
                                <button
                                    type="button"
                                    onClick={handleInstallPwa}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-bold shadow-sm transition active:scale-95"
                                >
                                    <span>Install Web App (Instant)</span>
                                </button>
                            )}
                        </div>

                        {qrUrl && (
                            <div className="flex items-center gap-2.5">
                                <span className="text-xs font-semibold text-slate-400">or</span>
                                <div className="rounded-xl bg-white border border-slate-200 p-1.5 shadow-xs text-center">
                                    <img
                                        src={qrUrl}
                                        alt="Scan to Download App"
                                        className="h-20 w-20 rounded-md"
                                    />
                                    <p className="text-[9px] font-semibold text-slate-500 mt-0.5">Scan to Download</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Dual Phone App Preview Mockup (Flush Bottom like Tata 1mg) */}
                <div className="lg:col-span-5 hidden sm:flex items-end justify-center gap-3 pt-1">
                    {/* Primary Phone */}
                    <div className="w-52 rounded-t-[1.75rem] rounded-b-none border-[5px] border-b-0 border-slate-900 bg-white shadow-xl overflow-hidden pb-3">
                        <div className="bg-slate-900 h-3.5 w-20 mx-auto rounded-b-lg" />
                        <div className="p-3 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[9px] font-bold text-slate-900 truncate max-w-[110px]">{pharmacyName}</p>
                                    <p className="text-[8px] text-emerald-600 font-semibold">Express 30-Min Delivery</p>
                                </div>
                                <span className="h-5 w-5 rounded-full bg-teal-600 text-white text-[8px] font-bold flex items-center justify-center">
                                    Rx
                                </span>
                            </div>
                            <div className="rounded-lg bg-slate-100 px-2 py-1 text-[8px] text-slate-400">
                                Search medicines &amp; salts...
                            </div>
                            <div className="grid grid-cols-3 gap-1 text-center">
                                <div className="rounded-lg bg-teal-50 p-1.5">
                                    <UploadIcon className="h-3 w-3 text-teal-700 mx-auto" />
                                    <p className="text-[7px] font-bold text-teal-900 mt-0.5">Upload Rx</p>
                                </div>
                                <div className="rounded-lg bg-indigo-50 p-1.5">
                                    <FlaskIcon className="h-3 w-3 text-indigo-700 mx-auto" />
                                    <p className="text-[7px] font-bold text-indigo-900 mt-0.5">Lab Tests</p>
                                </div>
                                <div className="rounded-lg bg-emerald-50 p-1.5">
                                    <TruckIcon className="h-3 w-3 text-emerald-700 mx-auto" />
                                    <p className="text-[7px] font-bold text-emerald-900 mt-0.5">Track</p>
                                </div>
                            </div>
                            <div className="rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white p-2 text-left">
                                <p className="text-[7px] uppercase font-bold text-teal-100">Extra Savings</p>
                                <p className="text-[9px] font-extrabold truncate">
                                    {topCoupon.type === 'percent'
                                        ? `${topCoupon.value}% OFF`
                                        : `${formatCurrency(topCoupon.value, currency)} OFF`}{' '}
                                    • {topCoupon.code}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Secondary Phone */}
                    <div className="w-44 rounded-t-[1.5rem] rounded-b-none border-[5px] border-b-0 border-slate-800 bg-gradient-to-b from-teal-50/70 to-white shadow-lg overflow-hidden -ml-5 pb-3">
                        <div className="bg-slate-800 h-3 w-14 mx-auto rounded-b-lg" />
                        <div className="p-3 space-y-2.5 text-center">
                            <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Live Order Status</p>
                            <div className="rounded-xl bg-white border border-slate-200 p-2 space-y-1">
                                <span className="inline-block rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[8px] font-bold">
                                    Out for Delivery
                                </span>
                                <p className="text-[9px] font-extrabold text-slate-900">Arriving in 25 mins</p>
                                <p className="text-[7.5px] text-slate-400">100% Genuine Verified</p>
                            </div>
                            {store?.phone && (
                                <div className="rounded-lg bg-slate-900 text-white py-1 px-2 text-[8px] font-semibold inline-flex items-center gap-1">
                                    <PhoneIcon className="h-2.5 w-2.5" />
                                    <span>Pharmacist Help</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}
