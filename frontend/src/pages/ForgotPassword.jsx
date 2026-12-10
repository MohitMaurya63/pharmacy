import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../services/api'
import { useSettings } from '../context/SettingsContext'
import AuthPharmacyPanel from '../components/common/AuthPharmacyPanel'

export default function ForgotPassword() {
    const [step, setStep] = useState(1)
    const [email, setEmail] = useState('')
    const [code, setCode] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [info, setInfo] = useState(null)
    const [loading, setLoading] = useState(false)
    const navigate = useNavigate()
    const { settings } = useSettings()

    const handleRequestReset = async (e) => {
        e.preventDefault()
        setError('')

        const trimmedEmail = email.trim()
        if (!trimmedEmail) {
            setError('Please enter your registered email address')
            return
        }

        try {
            setLoading(true)
            const { data } = await authAPI.forgotPassword({ email: trimmedEmail })
            setInfo(data)
            setStep(2)
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to send reset instructions')
        } finally {
            setLoading(false)
        }
    }

    const handleResetPassword = async (e) => {
        e.preventDefault()
        setError('')

        if (!code.trim()) {
            setError('Please enter the 6-digit verification code')
            return
        }
        if (password.length < 6) {
            setError('New password must be at least 6 characters')
            return
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match')
            return
        }

        try {
            setLoading(true)
            await authAPI.resetPassword({
                email: email.trim(),
                code: code.trim(),
                password,
            })
            navigate('/login', { state: { resetSuccess: true, email: email.trim() } })
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to reset password')
        } finally {
            setLoading(false)
        }
    }

    const passwordStrong = password.length >= 8
    const passwordValid = password.length >= 6
    const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword

    return (
        <div className="min-h-screen grid lg:grid-cols-2">
            <AuthPharmacyPanel mode="forgot" settings={settings} />

            <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-gradient-to-br from-slate-50 via-white to-teal-50/60">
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
                            <Link to="/login" className="text-xs font-semibold text-teal-700 hover:underline">
                                ← Back to Sign in
                            </Link>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                                Step {step} of 2
                            </span>
                        </div>

                        <div>
                            <p className="field-label text-teal-700">Account Recovery</p>
                            <h1 className="section-title text-2xl text-slate-900 mt-0.5">
                                {step === 1 ? 'Forgot Password' : 'Verify & Set New Password'}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                {step === 1
                                    ? 'Enter your registered staff or admin email to receive a 6-digit verification code and reset link.'
                                    : `Enter the 6-digit code sent to ${email.trim()} and choose a new password.`}
                            </p>
                        </div>

                        {error && (
                            <div className="mt-4 bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm">
                                {error}
                            </div>
                        )}

                        {step === 2 && info && (
                            <div
                                className={`mt-4 px-3.5 py-2.5 rounded-xl border text-xs ${
                                    info.deliveryMode === 'dev-preview'
                                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                }`}
                            >
                                <p className="font-medium">{info.message}</p>
                                {info.deliveryMode === 'dev-preview' && info.devResetCode && (
                                    <div className="mt-2 pt-2 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
                                        <span>
                                            Code: <strong className="font-mono text-sm tracking-wider">{info.devResetCode}</strong>
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setCode(info.devResetCode)}
                                                className="px-2 py-0.5 rounded bg-amber-200/70 hover:bg-amber-200 font-semibold text-[11px]"
                                            >
                                                Auto-fill Code
                                            </button>
                                            {info.devResetToken && (
                                                <Link
                                                    to={`/reset-password/${info.devResetToken}`}
                                                    className="font-semibold text-teal-800 hover:underline text-[11px]"
                                                >
                                                    Open Reset Link →
                                                </Link>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 1 ? (
                            <form onSubmit={handleRequestReset} className="space-y-4 mt-5">
                                <div>
                                    <label className="field-label mb-1.5">Registered Email</label>
                                    <div className="relative">
                                        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                            </svg>
                                        </span>
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="input-field pl-9"
                                            placeholder="pharmacist@store.in"
                                            autoComplete="email"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 shadow-sm shadow-teal-600/20"
                                >
                                    <span>{loading ? 'Sending instructions...' : 'Send Reset Code & Link'}</span>
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={handleResetPassword} className="space-y-3.5 mt-4">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="field-label">6-Digit Verification Code</label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStep(1)
                                                setError('')
                                            }}
                                            className="text-[11px] font-semibold text-teal-700 hover:underline"
                                        >
                                            Resend / Change Email
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={code}
                                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                        className="input-field font-mono tracking-widest text-center text-base"
                                        placeholder="123456"
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="field-label">New Password</label>
                                        {password.length > 0 && (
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
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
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
                                        <label className="field-label">Confirm New Password</label>
                                        {confirmPassword.length > 0 && (
                                            <span
                                                className={`text-[10px] font-semibold ${
                                                    passwordsMatch ? 'text-emerald-600' : 'text-rose-600'
                                                }`}
                                            >
                                                {passwordsMatch ? 'Matched' : 'Does not match'}
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="input-field"
                                        placeholder="••••••••"
                                        autoComplete="new-password"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="btn-primary w-full py-2.5 shadow-sm shadow-teal-600/20"
                                >
                                    {loading ? 'Updating password...' : 'Reset Password'}
                                </button>
                            </form>
                        )}

                        <div className="mt-5 pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Reset codes expire in 15 minutes • Pharmacy Staff Portal
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
