import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import AuthPharmacyPanel from '../components/common/AuthPharmacyPanel'

export default function Register() {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
    })
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const navigate = useNavigate()
    const { login } = useAuth()
    const { settings } = useSettings()

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')

        if (!formData.name || !formData.email || !formData.password) {
            setError('Please fill in all required fields')
            return
        }
        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters')
            return
        }
        if (formData.password !== formData.confirmPassword) {
            setError('Passwords do not match')
            return
        }

        try {
            setLoading(true)
            const response = await authAPI.register({
                name: formData.name,
                email: formData.email,
                password: formData.password,
            })
            const { token, ...userData } = response.data
            login(userData, token)
            navigate('/')
        } catch (err) {
            setError(err.response?.data?.message || 'Registration failed')
        } finally {
            setLoading(false)
        }
    }

    const passwordStrong = formData.password.length >= 8
    const passwordValid = formData.password.length >= 6
    const passwordsMatch =
        formData.confirmPassword.length > 0 && formData.password === formData.confirmPassword

    return (
        <div className="min-h-screen grid lg:grid-cols-2">
            <AuthPharmacyPanel mode="register" settings={settings} />

            <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-gradient-to-br from-slate-50 via-white to-teal-50/60">
                {/* Mobile Pharmacy Header */}
                <div className="lg:hidden flex items-center gap-2.5 mb-5">
                    <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center font-display text-sm font-extrabold shadow-md shadow-teal-500/20">
                        Rx
                    </span>
                    <div>
                        <p className="font-display text-base font-bold text-slate-900">
                            {settings?.pharmacyName || 'Pharmacy POS'}
                        </p>
                        <p className="text-[11px] text-slate-500">Medical Inventory & Billing</p>
                    </div>
                </div>

                <div className="relative overflow-hidden bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-900/5 w-full max-w-md">
                    <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-emerald-500 to-cyan-500" />
                    <div className="p-6 sm:p-7">
                        <div className="flex items-center justify-between gap-2 mb-4">
                            <Link to="/" className="text-xs font-semibold text-teal-700 hover:underline">
                                ← Back to Home
                            </Link>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                                <svg className="w-3 h-3 text-teal-600" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z" />
                                </svg>
                                Staff Onboarding
                            </span>
                        </div>

                        <div>
                            <p className="field-label text-teal-700">Create Account</p>
                            <h1 className="section-title text-2xl text-slate-900 mt-0.5">Register Staff Profile</h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                Join your pharmacy workspace for counter billing and stock control.
                            </p>
                        </div>

                        {error && (
                            <div className="mt-4 bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-3.5 mt-4">
                            <div>
                                <label className="field-label mb-1">Full Name</label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </span>
                                    <input
                                        type="text"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        className="input-field pl-9"
                                        placeholder="e.g. Ananya Sharma"
                                        autoComplete="name"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="field-label mb-1">Work Email</label>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                    </span>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="input-field pl-9"
                                        placeholder="staff@medcarepharmacy.in"
                                        autoComplete="email"
                                    />
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="field-label">Password</label>
                                    {formData.password.length > 0 && (
                                        <span
                                            className={`text-[10px] font-semibold ${
                                                passwordStrong
                                                    ? 'text-emerald-600'
                                                    : passwordValid
                                                        ? 'text-teal-600'
                                                        : 'text-amber-600'
                                            }`}
                                        >
                                            {passwordStrong ? 'Strong' : passwordValid ? 'Valid (6+ chars)' : 'Min 6 characters'}
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                    </span>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        className="input-field pl-9 pr-16"
                                        placeholder="••••••••"
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute inset-y-0 right-0 px-3 text-[11px] font-semibold text-slate-500 hover:text-teal-700"
                                    >
                                        {showPassword ? 'Hide' : 'Show'}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="field-label">Confirm Password</label>
                                    {formData.confirmPassword.length > 0 && (
                                        <span
                                            className={`text-[10px] font-semibold ${
                                                passwordsMatch ? 'text-emerald-600' : 'text-rose-600'
                                            }`}
                                        >
                                            {passwordsMatch ? 'Matched' : 'Does not match'}
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                        </svg>
                                    </span>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        name="confirmPassword"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        className="input-field pl-9"
                                        placeholder="••••••••"
                                        autoComplete="new-password"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 shadow-sm shadow-teal-600/20"
                            >
                                <span>{loading ? 'Creating account...' : 'Create Staff Account'}</span>
                                {!loading && (
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                                    </svg>
                                )}
                            </button>
                        </form>

                        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col gap-2">
                            <p className="text-xs sm:text-sm text-slate-500">
                                Already have an account?{' '}
                                <Link to="/login" className="text-teal-700 font-semibold hover:underline">
                                    Login here
                                </Link>
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Role-Based Access • Pharmacy Staff Portal
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
