import React, { useState, useEffect } from 'react'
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
    })
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [syncStatus, setSyncStatus] = useState('')
    const [backingUp, setBackingUp] = useState(false)

    useEffect(() => {
        fetchSettings()
    }, [])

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
                    </div>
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
