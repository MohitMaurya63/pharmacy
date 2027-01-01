import React, { useState, useEffect } from 'react'
import QRCode from 'qrcode'
import { saleAPI, settingsAPI } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import { PageSkeleton } from '../components/common/Skeleton'
import ImageUploadField from '../components/common/ImageUploadField'

function Settings() {
    const { user } = useAuth()
    const { updateLocalSettings } = useSettings()
    const { toast } = useUI()
    const [formData, setFormData] = useState({
        pharmacyName: '',
        address: '',
        phone: '',
        email: '',
        gstin: '',
        drugLicenseNumber: '',
        licenseHolderName: '',
        retailLicenseNumbers: '',
        wholesaleLicenseNumbers: '',
        competentPersonName: '',
        pharmacistName: '',
        pharmacistRegNo: '',
        pharmacistPhotoUrl: '',
        logoUrl: '',
        signatureUrl: '',
        stampUrl: '',
        autoPrintSignStamp: false,
        website: '',
        defaultGSTRate: 18,
        gstMode: 'exclusive',
        currency: 'INR',
        expiryAlertDays: 30,
        defaultReorderLevel: 10,
        invoiceFooterNote: 'Medicines once sold cannot be returned or exchanged.',
        countryCode: '+91',
        businessHours: { opening: '09:00', closing: '21:00' },
        smsEnabled: false,
        emailEnabled: false,
        barcodeEnabled: true,
        labTestsEnabled: false,
        creditKhataEnabled: false,
        wholesaleEnabled: false,
        purchaseSchemeEnabled: false,
        onlineStoreEnabled: false,
        storeBannerTitle: '',
        storeBannerSubtitle: '',
        inventoryMethod: 'FEFO',
        freeDeliveryThreshold: 499,
        deliveryFee: 30,
        storeUpiId: '',
        storeUpiName: '',
        storeCoupons: [],
        deliveryZones: [],
    })
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [syncStatus, setSyncStatus] = useState('')
    const [backingUp, setBackingUp] = useState(false)
    const [complianceQrUrl, setComplianceQrUrl] = useState(
        `${(import.meta.env.VITE_STOREFRONT_URL || 'https://pharmacy-beige-one.vercel.app').replace(/\/+$/, '')}/compliance`
    )
    const [complianceQrDataUrl, setComplianceQrDataUrl] = useState('')

    useEffect(() => {
        fetchSettings()
    }, [])

    useEffect(() => {
        const target = String(complianceQrUrl || '').trim()
        if (!target) {
            setComplianceQrDataUrl('')
            return
        }
        QRCode.toDataURL(target, { width: 280, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } })
            .then((url) => setComplianceQrDataUrl(url))
            .catch(() => setComplianceQrDataUrl(''))
    }, [complianceQrUrl])

    const handlePrintComplianceQr = () => {
        if (!complianceQrDataUrl) return
        const esc = (s) =>
            String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
        const win = window.open('', '_blank', 'width=560,height=740')
        if (!win) {
            toast.error('Please allow popups to print the Counter QR Poster')
            return
        }
        win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Counter Compliance QR - ${esc(formData.pharmacyName || 'Pharmacy')}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; padding: 28px; color: #0f172a; text-align: center; }
    .card { border: 2px solid #0d9488; border-radius: 16px; padding: 24px; max-width: 440px; margin: 0 auto; }
    .badge { display: inline-block; background: #0d9488; color: #fff; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 999px; letter-spacing: 0.6px; text-transform: uppercase; }
    h1 { margin: 12px 0 4px; font-size: 20px; }
    .addr { font-size: 12px; color: #475569; margin: 0 0 14px; }
    .qr { width: 220px; height: 220px; border: 1px solid #cbd5e1; border-radius: 12px; padding: 8px; }
    .scan { font-size: 13px; font-weight: 700; color: #0f766e; margin: 12px 0 6px; }
    .meta { text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; font-size: 11px; line-height: 1.6; margin-top: 12px; }
    .url { font-size: 10px; color: #64748b; word-break: break-all; margin-top: 10px; }
    @media print { body { padding: 10px; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">UP FSDA Public Compliance &amp; Live Stock</div>
    <h1>${esc(formData.pharmacyName || 'Licensed Pharmacy')}</h1>
    <p class="addr">${esc(formData.address || '')}</p>
    <img class="qr" src="${complianceQrDataUrl}" alt="Compliance QR Code" />
    <div class="scan">Scan to Verify Licence, Pharmacist &amp; Live Medicine Stock</div>
    <div class="meta">
      ${formData.licenseHolderName ? `<div><strong>Licence Holder:</strong> ${esc(formData.licenseHolderName)}</div>` : ''}
      ${formData.retailLicenseNumbers ? `<div><strong>Retail DL (20/21):</strong> ${esc(formData.retailLicenseNumbers)}</div>` : ''}
      ${formData.wholesaleLicenseNumbers ? `<div><strong>Wholesale DL (20B/21B):</strong> ${esc(formData.wholesaleLicenseNumbers)}</div>` : ''}
      ${formData.pharmacistName ? `<div><strong>Registered Pharmacist:</strong> ${esc(formData.pharmacistName)}${formData.pharmacistRegNo ? ` (${esc(formData.pharmacistRegNo)})` : ''}</div>` : ''}
      ${formData.competentPersonName ? `<div><strong>Competent Person:</strong> ${esc(formData.competentPersonName)}</div>` : ''}
    </div>
    <div class="url">${esc(complianceQrUrl)}</div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`)
        win.document.close()
    }

    const fetchSettings = async () => {
        try {
            setLoading(true)
            const { data } = await settingsAPI.getSettings()
            setFormData({
                pharmacyName: data.pharmacyName || '',
                address: data.address || '',
                phone: data.phone || '',
                email: data.email || '',
                gstin: data.gstin || '',
                drugLicenseNumber: data.drugLicenseNumber || '',
                licenseHolderName: data.licenseHolderName || '',
                retailLicenseNumbers: data.retailLicenseNumbers || '',
                wholesaleLicenseNumbers: data.wholesaleLicenseNumbers || '',
                competentPersonName: data.competentPersonName || '',
                pharmacistName: data.pharmacistName || '',
                pharmacistRegNo: data.pharmacistRegNo || '',
                pharmacistPhotoUrl: data.pharmacistPhotoUrl || '',
                logoUrl: data.logoUrl || '',
                signatureUrl: data.signatureUrl || '',
                stampUrl: data.stampUrl || '',
                autoPrintSignStamp: Boolean(data.autoPrintSignStamp),
                website: data.website || '',
                defaultGSTRate: data.defaultGSTRate ?? 18,
                gstMode: data.gstMode || 'exclusive',
                currency: data.currency || 'INR',
                expiryAlertDays: data.expiryAlertDays ?? 30,
                defaultReorderLevel: data.defaultReorderLevel ?? 10,
                invoiceFooterNote: data.invoiceFooterNote || 'Medicines once sold cannot be returned or exchanged.',
                countryCode: data.countryCode || '+91',
                businessHours: {
                    opening: data.businessHours?.opening || '09:00',
                    closing: data.businessHours?.closing || '21:00',
                },
                smsEnabled: data.smsEnabled || false,
                emailEnabled: data.emailEnabled || false,
                barcodeEnabled: data.barcodeEnabled !== false,
                labTestsEnabled: Boolean(data.labTestsEnabled),
                creditKhataEnabled: Boolean(data.creditKhataEnabled),
                wholesaleEnabled: Boolean(data.wholesaleEnabled),
                purchaseSchemeEnabled: Boolean(data.purchaseSchemeEnabled),
                onlineStoreEnabled: Boolean(data.onlineStoreEnabled),
                storeBannerTitle: data.storeBannerTitle || '',
                storeBannerSubtitle: data.storeBannerSubtitle || '',
                inventoryMethod: data.inventoryMethod || 'FEFO',
                freeDeliveryThreshold: Number(data.freeDeliveryThreshold ?? 499),
                deliveryFee: Number(data.deliveryFee ?? 30),
                storeUpiId: data.storeUpiId || '',
                storeUpiName: data.storeUpiName || '',
                storeCoupons: Array.isArray(data.storeCoupons) ? data.storeCoupons : [],
                deliveryZones: Array.isArray(data.deliveryZones) ? data.deliveryZones : [],
            })
            setLoading(false)
        } catch (err) {
            setError('Failed to load settings')
            setLoading(false)
        }
    }

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target
        if (name === 'opening' || name === 'closing') {
            setFormData((prev) => ({
                ...prev,
                businessHours: { ...prev.businessHours, [name]: value },
            }))
            return
        }
        setFormData((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        try {
            setError('')
            setSuccess('')

            if (!user || user.role !== 'admin') {
                setError('Only admins can update settings')
                return
            }

            const { data } = await settingsAPI.updateSettings({
                ...formData,
                defaultGSTRate: Number(formData.defaultGSTRate),
                expiryAlertDays: Number(formData.expiryAlertDays),
                defaultReorderLevel: Number(formData.defaultReorderLevel),
            })
            updateLocalSettings(data)
            setSuccess('Settings updated successfully!')
            toast.success('Settings updated successfully!')
            setTimeout(() => setSuccess(''), 3000)
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update settings'
            setError(msg)
            toast.error(msg)
        }
    }

    const handleSyncBillCounter = async () => {
        try {
            setSyncStatus('')
            const { data } = await saleAPI.syncCounter()
            const msg = `Bill counter synced. Next bill: BILL${String(data.next).padStart(6, '0')}`
            setSyncStatus(msg)
            toast.success(msg)
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to sync bill counter'
            setSyncStatus(msg)
            toast.error(msg)
        }
    }

    const handleDownloadBackup = async () => {
        try {
            setBackingUp(true)
            const response = await settingsAPI.downloadBackup()
            const dateStamp = new Date().toISOString().split('T')[0]
            const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/json' }))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `pharmacy-backup-${dateStamp}.json`)
            document.body.appendChild(link)
            link.click()
            link.parentNode.removeChild(link)
            window.URL.revokeObjectURL(url)
            toast.success(`Backup downloaded (pharmacy-backup-${dateStamp}.json)`)
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to export database backup')
        } finally {
            setBackingUp(false)
        }
    }

    if (loading) {
        return <PageSkeleton stats={0} rows={5} />
    }

    if (user?.role !== 'admin') {
        return (
            <div className="page-shell">
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-700 text-sm">
                    Settings can only be modified by administrators.
                </div>
            </div>
        )
    }

    return (
        <div className="page-shell">
            <div className="pb-1">
                <h1 className="section-title text-lg sm:text-xl text-slate-900">Settings</h1>
                <p className="text-[11px] text-slate-500">
                    Configure pharmacy identity, currency, tax defaults, alert thresholds, and integrations.
                </p>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-700 text-sm">
                    {error}
                </div>
            )}

            {success && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-emerald-700 text-sm">
                    {success}
                </div>
            )}

            <form onSubmit={handleSubmit} className="surface-card p-2.5 space-y-6">
                <div>
                    <h2 className="section-title text-base sm:text-lg text-slate-900 mb-3">
                        Pharmacy Information
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="md:col-span-2">
                            <ImageUploadField
                                label="Pharmacy Logo"
                                hint="Shown in Navbar & printed on customer PDF invoices (PNG, JPG, WEBP • max 3MB)"
                                folder="logos"
                                value={formData.logoUrl}
                                onChange={(url) => setFormData((prev) => ({ ...prev, logoUrl: url }))}
                            />
                        </div>
                        <div>
                            <ImageUploadField
                                label="Authorized Signature"
                                hint="Transparent PNG or JPG recommended for clean PDF printing"
                                folder="signatures"
                                value={formData.signatureUrl}
                                onChange={(url) => setFormData((prev) => ({ ...prev, signatureUrl: url }))}
                            />
                        </div>
                        <div>
                            <ImageUploadField
                                label="Pharmacy Stamp / Seal"
                                hint="Transparent PNG or JPG recommended for clean PDF printing"
                                folder="signatures"
                                value={formData.stampUrl}
                                onChange={(url) => setFormData((prev) => ({ ...prev, stampUrl: url }))}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                                <input
                                    type="checkbox"
                                    name="autoPrintSignStamp"
                                    checked={formData.autoPrintSignStamp}
                                    onChange={handleChange}
                                    className="mt-1 accent-teal-600"
                                />
                                <span>
                                    <span className="font-semibold text-sm text-slate-800 block">
                                        Auto-print Signature &amp; Stamp on PDF Invoices
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        When ON, uploaded signature &amp; stamp appear automatically on A4 PDF invoices. Turn OFF to leave boxes blank for physical ink stamp &amp; pen signature.
                                    </span>
                                </span>
                            </label>
                        </div>
                        <div className="md:col-span-2">
                            <label className="field-label mb-1.5">Pharmacy Name</label>
                            <input
                                type="text"
                                name="pharmacyName"
                                value={formData.pharmacyName}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="Enter pharmacy name"
                                required
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="field-label mb-1.5">Address</label>
                            <textarea
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                rows="2"
                                className="input-field"
                                placeholder="Enter pharmacy address"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Phone</label>
                            <input
                                type="tel"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="Contact number"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Email</label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="Email address"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">GSTIN / Tax ID</label>
                            <input
                                type="text"
                                name="gstin"
                                value={formData.gstin}
                                onChange={handleChange}
                                className="input-field font-mono"
                                placeholder="GSTIN Number"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Drug License No. (DL No.)</label>
                            <input
                                type="text"
                                name="drugLicenseNumber"
                                value={formData.drugLicenseNumber}
                                onChange={handleChange}
                                className="input-field font-mono"
                                placeholder="e.g. DL-20B-123456 / 21B-123457"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Website</label>
                            <input
                                type="text"
                                name="website"
                                value={formData.website}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="https://yourpharmacy.com"
                            />
                        </div>
                    </div>
                </div>

                <div className="border-t border-slate-100 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div>
                            <h2 className="section-title text-base sm:text-lg text-slate-900">
                                UP FSDA Compliance (Retail &amp; Wholesale)
                            </h2>
                            <p className="text-xs text-slate-500">
                                Publicly displayed on your Storefront &amp; /compliance QR code page for Drug Inspector verification.
                            </p>
                        </div>
                        <span className="pill bg-teal-50 text-teal-700 text-[11px] font-semibold">
                            Public Storefront &amp; QR Visible
                        </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="field-label mb-1.5">Licence Holder / Proprietor Name</label>
                            <input
                                type="text"
                                name="licenseHolderName"
                                value={formData.licenseHolderName}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="e.g. Rajesh Kumar Verma"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Retail DL Numbers (Form 20 &amp; 21)</label>
                            <input
                                type="text"
                                name="retailLicenseNumbers"
                                value={formData.retailLicenseNumbers}
                                onChange={handleChange}
                                className="input-field font-mono"
                                placeholder="e.g. UP-LKO-20-123456 / 21-123457"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Wholesale DL Numbers (Form 20B &amp; 21B)</label>
                            <input
                                type="text"
                                name="wholesaleLicenseNumbers"
                                value={formData.wholesaleLicenseNumbers}
                                onChange={handleChange}
                                className="input-field font-mono"
                                placeholder="e.g. UP-LKO-20B-987654 / 21B-987655"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Wholesale Competent Person Name</label>
                            <input
                                type="text"
                                name="competentPersonName"
                                value={formData.competentPersonName}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="e.g. Suresh Chandra Gupta"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Registered Pharmacist Name</label>
                            <input
                                type="text"
                                name="pharmacistName"
                                value={formData.pharmacistName}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="e.g. Amitabh Sharma (B.Pharm)"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">UPPCI / State Pharmacist Reg. No.</label>
                            <input
                                type="text"
                                name="pharmacistRegNo"
                                value={formData.pharmacistRegNo}
                                onChange={handleChange}
                                className="input-field font-mono"
                                placeholder="e.g. UPPCI-45892"
                            />
                        </div>
                        <div>
                            <ImageUploadField
                                label="Registered Pharmacist Photo"
                                hint="Passport-size photo shown on public Storefront & /compliance page"
                                folder="logos"
                                value={formData.pharmacistPhotoUrl}
                                onChange={(url) => setFormData((prev) => ({ ...prev, pharmacistPhotoUrl: url }))}
                            />
                        </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 flex flex-col sm:flex-row sm:items-center gap-4">
                        {complianceQrDataUrl && (
                            <img
                                src={complianceQrDataUrl}
                                alt="Counter Compliance QR Code"
                                className="h-28 w-28 rounded-xl border border-teal-200 bg-white p-1.5 shrink-0"
                            />
                        )}
                        <div className="flex-1 min-w-0 space-y-2">
                            <div>
                                <p className="text-xs font-bold text-slate-900">
                                    Counter Compliance QR Code (For Store Display)
                                </p>
                                <p className="text-[11px] text-slate-600">
                                    Print and paste this QR code at your counter. Scanning opens your public Licence, Pharmacist &amp; Live Stock page without login.
                                </p>
                            </div>
                            <input
                                type="url"
                                value={complianceQrUrl}
                                onChange={(e) => setComplianceQrUrl(e.target.value)}
                                className="input-field text-xs font-mono bg-white"
                                placeholder="https://pharmacy-beige-one.vercel.app/compliance"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handlePrintComplianceQr}
                                    disabled={!complianceQrDataUrl}
                                    className="btn-primary text-xs py-1.5 px-3"
                                >
                                    Print Counter QR Poster
                                </button>
                                {complianceQrDataUrl && (
                                    <a
                                        href={complianceQrDataUrl}
                                        download="pharmacy-compliance-qr.png"
                                        className="btn-secondary text-xs py-1.5 px-3"
                                    >
                                        Download QR PNG
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard?.writeText(complianceQrUrl)
                                        toast.success('Compliance QR URL copied!')
                                    }}
                                    className="btn-secondary text-xs py-1.5 px-3"
                                >
                                    Copy Link
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border-t border-slate-100 pt-5">
                    <h2 className="section-title text-base sm:text-lg text-slate-900 mb-3">
                        Business & Regional Defaults
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <div>
                            <label className="field-label mb-1.5">Currency Code</label>
                            <select
                                name="currency"
                                value={formData.currency}
                                onChange={handleChange}
                                className="input-field"
                            >
                                <option value="INR">INR (Indian Rupee)</option>
                                <option value="USD">USD (US Dollar)</option>
                                <option value="EUR">EUR (Euro)</option>
                                <option value="GBP">GBP (British Pound)</option>
                                <option value="AED">AED (UAE Dirham)</option>
                            </select>
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Default GST Rate (%)</label>
                            <input
                                type="number"
                                name="defaultGSTRate"
                                value={formData.defaultGSTRate}
                                onChange={handleChange}
                                min="0"
                                max="100"
                                step="0.01"
                                className="input-field font-mono"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">GST Calculation Mode</label>
                            <select
                                name="gstMode"
                                value={formData.gstMode}
                                onChange={handleChange}
                                className="input-field"
                            >
                                <option value="exclusive">Exclusive (Price + GST)</option>
                                <option value="inclusive">MRP Inclusive (GST included in price)</option>
                            </select>
                            <p className="text-[11px] text-slate-400 mt-1">
                                MRP Inclusive extracts CGST/SGST from MRP without adding extra tax on top.
                            </p>
                        </div>
                        <div>
                            <label className="field-label mb-1.5">SMS Country Code</label>
                            <input
                                type="text"
                                name="countryCode"
                                value={formData.countryCode}
                                onChange={handleChange}
                                className="input-field font-mono"
                                placeholder="+91"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Expiry Alert Window (Days)</label>
                            <input
                                type="number"
                                name="expiryAlertDays"
                                value={formData.expiryAlertDays}
                                onChange={handleChange}
                                min="1"
                                max="365"
                                className="input-field font-mono"
                            />
                        </div>
                        <div>
                            <label className="field-label mb-1.5">Default Reorder Level</label>
                            <input
                                type="number"
                                name="defaultReorderLevel"
                                value={formData.defaultReorderLevel}
                                onChange={handleChange}
                                min="0"
                                className="input-field font-mono"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="field-label mb-1.5">Opens</label>
                                <input
                                    type="time"
                                    name="opening"
                                    value={formData.businessHours.opening}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1.5">Closes</label>
                                <input
                                    type="time"
                                    name="closing"
                                    value={formData.businessHours.closing}
                                    onChange={handleChange}
                                    className="input-field font-mono"
                                />
                            </div>
                        </div>
                        <div className="md:col-span-3">
                            <label className="field-label mb-1.5">Invoice Footer Note</label>
                            <input
                                type="text"
                                name="invoiceFooterNote"
                                value={formData.invoiceFooterNote}
                                onChange={handleChange}
                                className="input-field"
                                placeholder="Note printed on PDF invoices"
                            />
                        </div>
                    </div>
                </div>

                <div className="border-t border-slate-100 pt-5">
                    <h2 className="section-title text-base sm:text-lg text-slate-900 mb-3">Features</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm text-slate-600">
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="emailEnabled"
                                checked={formData.emailEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Email Invoices</span>
                                <span className="text-xs text-slate-500">Requires email config in .env</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="smsEnabled"
                                checked={formData.smsEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">SMS Notifications</span>
                                <span className="text-xs text-slate-500">Requires Twilio config</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="barcodeEnabled"
                                checked={formData.barcodeEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Barcode Support</span>
                                <span className="text-xs text-slate-500">Auto-generate & scan barcodes</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="labTestsEnabled"
                                checked={formData.labTestsEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Lab Tests &amp; Checkups</span>
                                <span className="text-xs text-slate-500">BP, Sugar, Thyroid, Blood &amp; Urine tests</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="creditKhataEnabled"
                                checked={formData.creditKhataEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Credit / Udhaar &amp; Khata</span>
                                <span className="text-xs text-slate-500">Credit/partial bills, due balance &amp; party ledger</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="wholesaleEnabled"
                                checked={formData.wholesaleEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Wholesale / Supply (B2B)</span>
                                <span className="text-xs text-slate-500">PTR supply rate, party GSTIN &amp; DL number</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="purchaseSchemeEnabled"
                                checked={formData.purchaseSchemeEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Purchase 10+1 Free &amp; GST</span>
                                <span className="text-xs text-slate-500">Free scheme qty &amp; purchase GST (ITC)</span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                name="onlineStoreEnabled"
                                checked={formData.onlineStoreEnabled}
                                onChange={handleChange}
                                className="mt-1 accent-teal-600"
                            />
                            <span>
                                <span className="font-semibold text-slate-800 block">Online Storefront (/shop)</span>
                                <span className="text-xs text-slate-500">Public e-pharmacy portal &amp; online orders</span>
                            </span>
                        </label>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                Stock Deduction / Valuation Method
                            </label>
                            <select
                                name="inventoryMethod"
                                value={formData.inventoryMethod}
                                onChange={handleChange}
                                className="input-field text-xs"
                            >
                                <option value="FEFO">FEFO (First Expiry First Out - Recommended for Pharmacy)</option>
                                <option value="FIFO">FIFO (First In First Out - Oldest Purchase First)</option>
                                <option value="LIFO">LIFO (Last In First Out - Latest Purchase First)</option>
                            </select>
                            <p className="text-[11px] text-slate-400 mt-1">
                                Controls automatic multi-batch stock deduction during POS &amp; online sales.
                            </p>
                        </div>
                    </div>
                    {formData.onlineStoreEnabled && (
                        <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                        Storefront Hero Headline (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        name="storeBannerTitle"
                                        value={formData.storeBannerTitle}
                                        onChange={handleChange}
                                        placeholder="Medicines, Health Essentials & Lab Tests — Delivered Fast"
                                        className="input-field text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                        Storefront Hero Subtitle / Offer Text (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        name="storeBannerSubtitle"
                                        value={formData.storeBannerSubtitle}
                                        onChange={handleChange}
                                        placeholder="Use code FIRST10 for 10% OFF or enjoy Free Delivery above 499"
                                        className="input-field text-xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                        Free Delivery Threshold
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        name="freeDeliveryThreshold"
                                        value={formData.freeDeliveryThreshold}
                                        onChange={handleChange}
                                        className="input-field text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                        Delivery Fee (Below Threshold)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        name="deliveryFee"
                                        value={formData.deliveryFee}
                                        onChange={handleChange}
                                        className="input-field text-xs font-mono"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                        Store UPI ID (for Dynamic QR Payment)
                                    </label>
                                    <input
                                        type="text"
                                        name="storeUpiId"
                                        value={formData.storeUpiId}
                                        onChange={handleChange}
                                        placeholder="e.g. medcareplus@okicici"
                                        className="input-field text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                        UPI Payee Name (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        name="storeUpiName"
                                        value={formData.storeUpiName}
                                        onChange={handleChange}
                                        placeholder="e.g. MedCare Plus Pharmacy"
                                        className="input-field text-xs"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                        Storefront Promo Coupons (Blank = default FIRST10 &amp; HEALTH50)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                storeCoupons: [
                                                    ...(prev.storeCoupons || []),
                                                    { code: 'SAVE10', type: 'percent', value: 10, maxDiscount: 100, minOrder: 199, active: true },
                                                ],
                                            }))
                                        }
                                        className="btn-secondary py-1 px-2.5 text-[11px]"
                                    >
                                        + Add Coupon
                                    </button>
                                </div>
                                {(formData.storeCoupons || []).map((c, idx) => (
                                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                                        <div>
                                            <span className="block text-[9.5px] font-semibold uppercase text-slate-500 mb-0.5">Code</span>
                                            <input
                                                type="text"
                                                placeholder="SAVE20"
                                                value={c.code}
                                                onChange={(e) => {
                                                    const next = [...formData.storeCoupons]
                                                    next[idx] = { ...next[idx], code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') }
                                                    setFormData((p) => ({ ...p, storeCoupons: next }))
                                                }}
                                                className="input-field text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <span className="block text-[9.5px] font-semibold uppercase text-slate-500 mb-0.5">Type</span>
                                            <select
                                                value={c.type}
                                                onChange={(e) => {
                                                    const next = [...formData.storeCoupons]
                                                    next[idx] = { ...next[idx], type: e.target.value }
                                                    setFormData((p) => ({ ...p, storeCoupons: next }))
                                                }}
                                                className="input-field text-xs"
                                            >
                                                <option value="percent">% Off</option>
                                                <option value="flat">Flat Off</option>
                                            </select>
                                        </div>
                                        <div>
                                            <span className="block text-[9.5px] font-semibold uppercase text-slate-500 mb-0.5">Value</span>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="20"
                                                value={c.value}
                                                onChange={(e) => {
                                                    const next = [...formData.storeCoupons]
                                                    next[idx] = { ...next[idx], value: Number(e.target.value) }
                                                    setFormData((p) => ({ ...p, storeCoupons: next }))
                                                }}
                                                className="input-field text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <span className="block text-[9.5px] font-semibold uppercase text-slate-500 mb-0.5">Max Disc</span>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="100"
                                                value={c.maxDiscount}
                                                onChange={(e) => {
                                                    const next = [...formData.storeCoupons]
                                                    next[idx] = { ...next[idx], maxDiscount: Number(e.target.value) }
                                                    setFormData((p) => ({ ...p, storeCoupons: next }))
                                                }}
                                                className="input-field text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <span className="block text-[9.5px] font-semibold uppercase text-slate-500 mb-0.5">Min Order</span>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="399"
                                                value={c.minOrder}
                                                onChange={(e) => {
                                                    const next = [...formData.storeCoupons]
                                                    next[idx] = { ...next[idx], minOrder: Number(e.target.value) }
                                                    setFormData((p) => ({ ...p, storeCoupons: next }))
                                                }}
                                                className="input-field text-xs font-mono"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormData((p) => ({
                                                    ...p,
                                                    storeCoupons: p.storeCoupons.filter((_, i) => i !== idx),
                                                }))
                                            }
                                            className="btn-secondary py-2 text-[11px] text-rose-600"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-2 pt-2 border-t border-slate-100">
                                <div className="flex items-center justify-between">
                                    <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                        Delivery Zones &amp; Pincode ETA Rules (Blank = all pincodes serviceable)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                deliveryZones: [
                                                    ...(prev.deliveryZones || []),
                                                    { pincode: '', areaName: '', etaText: '45 mins - 2 hrs', extraFee: 0, active: true },
                                                ],
                                            }))
                                        }
                                        className="btn-secondary py-1 px-2.5 text-[11px]"
                                    >
                                        + Add Pincode Zone
                                    </button>
                                </div>
                                {(formData.deliveryZones || []).map((z, idx) => (
                                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                                        <input
                                            type="text"
                                            maxLength={6}
                                            placeholder="Pincode (226001)"
                                            value={z.pincode}
                                            onChange={(e) => {
                                                const next = [...formData.deliveryZones]
                                                next[idx] = { ...next[idx], pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }
                                                setFormData((p) => ({ ...p, deliveryZones: next }))
                                            }}
                                            className="input-field text-xs font-mono"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Area (e.g. Gomti Nagar)"
                                            value={z.areaName}
                                            onChange={(e) => {
                                                const next = [...formData.deliveryZones]
                                                next[idx] = { ...next[idx], areaName: e.target.value }
                                                setFormData((p) => ({ ...p, deliveryZones: next }))
                                            }}
                                            className="input-field text-xs"
                                        />
                                        <input
                                            type="text"
                                            placeholder="ETA (e.g. 45 mins)"
                                            value={z.etaText}
                                            onChange={(e) => {
                                                const next = [...formData.deliveryZones]
                                                next[idx] = { ...next[idx], etaText: e.target.value }
                                                setFormData((p) => ({ ...p, deliveryZones: next }))
                                            }}
                                            className="input-field text-xs"
                                        />
                                        <input
                                            type="number"
                                            min="0"
                                            placeholder="Extra Fee"
                                            value={z.extraFee}
                                            onChange={(e) => {
                                                const next = [...formData.deliveryZones]
                                                next[idx] = { ...next[idx], extraFee: Number(e.target.value) }
                                                setFormData((p) => ({ ...p, deliveryZones: next }))
                                            }}
                                            className="input-field text-xs font-mono"
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormData((p) => ({
                                                    ...p,
                                                    deliveryZones: p.deliveryZones.filter((_, i) => i !== idx),
                                                }))
                                            }
                                            className="text-rose-600 hover:text-rose-800 text-xs font-semibold"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                    <button type="submit" className="btn-primary">
                        Save Settings
                    </button>
                    <button type="button" onClick={fetchSettings} className="btn-secondary">
                        Reset
                    </button>
                </div>
            </form>

            <div className="surface-card p-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h3 className="section-title text-base text-slate-900">Bill Counter</h3>
                        <p className="text-sm text-slate-500">
                            Sync bill numbers with the latest sale to prevent duplicates.
                        </p>
                    </div>
                    <button type="button" onClick={handleSyncBillCounter} className="btn-secondary shrink-0">
                        Sync Bill Counter
                    </button>
                </div>
                {syncStatus && (
                    <div className="mt-2.5 text-sm font-mono text-teal-700">{syncStatus}</div>
                )}
            </div>

            <div className="surface-card p-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h3 className="section-title text-base text-slate-900">Database Backup (JSON)</h3>
                        <p className="text-sm text-slate-500">
                            Download a complete snapshot of medicines, sales, purchases, suppliers, customers, and settings.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleDownloadBackup}
                        disabled={backingUp}
                        className="btn-dark shrink-0"
                    >
                        {backingUp ? 'Exporting Backup...' : 'Download JSON Backup'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default Settings
