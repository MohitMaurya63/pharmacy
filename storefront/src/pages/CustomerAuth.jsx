import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { storefrontAPI } from '../services/api'
import { useStoreAuth } from '../context/StoreAuthContext'
import StoreHeader, { MobileBottomNav } from '../components/StoreHeader'
import StoreFooter from '../components/StoreFooter'
import { ArrowLeftIcon, CheckIcon, ShieldIcon, TruckIcon, UploadIcon, UserIcon } from '../components/Icons'

function EyeToggle({ show, onToggle }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
            title={show ? 'Hide password' : 'Show password'}
        >
            {show ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
            ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            )}
        </button>
    )
}

export default function CustomerAuth({ defaultMode = 'login' }) {
    const location = useLocation()
    const navigate = useNavigate()
    const { isAuthenticated, login, register, showToast } = useStoreAuth()

    const initialMode = location.pathname.includes('register') ? 'register' : defaultMode
    const [mode, setMode] = useState(initialMode)
    const [store, setStore] = useState(null)

    const [name, setName] = useState('')
    const [phone, setPhone] = useState('')
    const [email, setEmail] = useState('')
    const [identifier, setIdentifier] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [address, setAddress] = useState('')

    // Forgot & Reset Password state
    const [resetStep, setResetStep] = useState(1) // 1 = request OTP, 2 = verify OTP & set new password
    const [resetOtp, setResetOtp] = useState('')
    const [demoOtpHint, setDemoOtpHint] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [showNewPassword, setShowNewPassword] = useState(false)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [successMsg, setSuccessMsg] = useState('')

    useEffect(() => {
        if (location.pathname.includes('register')) setMode('register')
        else if (mode === 'register') setMode('login')
    }, [location.pathname])

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/account', { replace: true })
        }
    }, [isAuthenticated, navigate])

    useEffect(() => {
        storefrontAPI
            .getCatalog()
            .then(({ data }) => setStore(data?.store || null))
            .catch(() => {})
    }, [])

    const switchMode = (nextMode) => {
        setError('')
        setSuccessMsg('')
        setMode(nextMode)
        if (nextMode === 'login') navigate('/login')
        if (nextMode === 'register') navigate('/register')
        if (nextMode === 'forgot') {
            setResetStep(1)
            setResetOtp('')
            setDemoOtpHint('')
            setNewPassword('')
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setSuccessMsg('')
        try {
            setLoading(true)
            if (mode === 'login') {
                await login({ identifier, password })
                navigate('/account', { replace: true })
            } else if (mode === 'register') {
                await register({ name, phone, email, password, address })
                navigate('/account', { replace: true })
            } else if (mode === 'forgot') {
                if (resetStep === 1) {
                    const { data } = await storefrontAPI.forgotPassword({ identifier })
                    setDemoOtpHint(data?.demoOtp || '')
                    setSuccessMsg(data?.message || 'OTP sent! Valid for 10 minutes.')
                    setResetStep(2)
                } else {
                    const { data } = await storefrontAPI.resetPassword({
                        identifier,
                        otp: resetOtp,
                        newPassword,
                    })
                    const msg = data?.message || 'Password reset successful!'
                    showToast(msg)
                    setMode('login')
                    setPassword('')
                    setResetStep(1)
                    setResetOtp('')
                    setDemoOtpHint('')
                    setNewPassword('')
                    setSuccessMsg(msg)
                }
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Action failed. Please check your details.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col pb-16 sm:pb-0">
            <StoreHeader store={store} />

            <main className="w-full px-3 sm:px-6 py-3 sm:py-6 sm:flex-1 flex items-start sm:items-center justify-center">
                <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden bg-white border border-slate-200/90 shadow-lg">
                    {/* Left Benefits Panel */}
                    <div className="md:col-span-5 bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 text-white p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-5 relative overflow-hidden">
                        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                        <div className="space-y-1 sm:space-y-1.5 relative">
                            <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider">
                                {store?.pharmacyName || 'MedCare Pharmacy'}
                            </span>
                            <h1 className="text-base sm:text-xl font-extrabold leading-snug">
                                {mode === 'login'
                                    ? 'Welcome Back!'
                                    : mode === 'register'
                                    ? 'Create Your Health Account'
                                    : 'Reset Your Password'}
                            </h1>
                            <p className="text-[11px] sm:text-xs text-teal-50/95 leading-relaxed">
                                {mode === 'forgot'
                                    ? 'Verify your registered phone number or email with a 6-digit OTP to set a new password.'
                                    : 'Order medicines faster, track live deliveries, save addresses, and reorder past prescriptions in one click.'}
                            </p>
                        </div>

                        <div className="flex md:hidden items-center gap-2 text-[10px] font-semibold text-teal-50 relative">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5">
                                <ShieldIcon className="h-3 w-3" /> 100% Genuine
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5">
                                <TruckIcon className="h-3 w-3" /> Fast Delivery
                            </span>
                        </div>

                        <div className="hidden md:block space-y-2.5 text-xs relative">
                            <div className="flex items-center gap-2.5">
                                <span className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                                    <TruckIcon className="h-3.5 w-3.5" />
                                </span>
                                <span>Express Home Delivery &amp; Click-and-Collect</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <span className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                                    <UploadIcon className="h-3.5 w-3.5" />
                                </span>
                                <span>Manage Prescriptions &amp; Order History</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <span className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                                    <ShieldIcon className="h-3.5 w-3.5" />
                                </span>
                                <span>100% Genuine &amp; Pharmacist Verified</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Form Panel */}
                    <div className="md:col-span-7 p-3.5 sm:p-6 space-y-3">
                        {mode !== 'forgot' ? (
                            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => switchMode('login')}
                                    className={`py-1.5 sm:py-2 rounded-lg text-xs font-bold transition ${
                                        mode === 'login' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Customer Login
                                </button>
                                <button
                                    type="button"
                                    onClick={() => switchMode('register')}
                                    className={`py-1.5 sm:py-2 rounded-lg text-xs font-bold transition ${
                                        mode === 'register' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    New Registration
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                <button
                                    type="button"
                                    onClick={() => switchMode('login')}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                                >
                                    <ArrowLeftIcon className="h-3.5 w-3.5" />
                                    <span>Back to Login</span>
                                </button>
                                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                                    Step {resetStep} of 2
                                </span>
                            </div>
                        )}

                        {error && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
                                {error}
                            </div>
                        )}

                        {successMsg && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 font-medium space-y-1">
                                <p>{successMsg}</p>
                                {demoOtpHint && mode === 'forgot' && resetStep === 2 && (
                                    <p className="font-mono text-[11px] bg-white/80 inline-block px-2 py-0.5 rounded border border-emerald-200">
                                        Verification OTP: <strong>{demoOtpHint}</strong>
                                    </p>
                                )}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-2.5">
                            {mode === 'login' && (
                                <>
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-semibold text-slate-700">Phone Number or Email *</label>
                                        <input
                                            type="text"
                                            required
                                            autoComplete="username"
                                            placeholder="e.g. 9876543210 or email@example.com"
                                            value={identifier}
                                            onChange={(e) => setIdentifier(e.target.value)}
                                            className="input-field py-2"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[11px] font-semibold text-slate-700">Password *</label>
                                            <button
                                                type="button"
                                                onClick={() => switchMode('forgot')}
                                                className="text-[11px] font-semibold text-teal-700 hover:underline"
                                            >
                                                Forgot Password?
                                            </button>
                                        </div>
                                        <div className="relative">
                                            <input
                                                type={showPassword ? 'text' : 'password'}
                                                required
                                                autoComplete="current-password"
                                                placeholder="Enter your password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="input-field py-2 pr-9"
                                            />
                                            <EyeToggle show={showPassword} onToggle={() => setShowPassword((s) => !s)} />
                                        </div>
                                    </div>
                                </>
                            )}

                            {mode === 'register' && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-semibold text-slate-700">Full Name *</label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Enter your full name"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                className="input-field py-2"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-semibold text-slate-700">Phone Number *</label>
                                            <input
                                                type="tel"
                                                required
                                                placeholder="10-digit mobile number"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                                className="input-field py-2 font-mono"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-semibold text-slate-700">Email (Optional)</label>
                                            <input
                                                type="email"
                                                placeholder="you@example.com"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="input-field py-2"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[11px] font-semibold text-slate-700">Password (min 6 chars) *</label>
                                            <div className="relative">
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    required
                                                    minLength={6}
                                                    placeholder="Create a password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    className="input-field py-2 pr-9"
                                                />
                                                <EyeToggle show={showPassword} onToggle={() => setShowPassword((s) => !s)} />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-semibold text-slate-700">Default Delivery Address</label>
                                        <textarea
                                            rows={2}
                                            placeholder="House/Flat No, Street, Landmark, Pincode"
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            className="input-field py-1.5"
                                        />
                                    </div>
                                </>
                            )}

                            {mode === 'forgot' && (
                                <>
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-semibold text-slate-700">Registered Phone Number or Email *</label>
                                        <input
                                            type="text"
                                            required
                                            disabled={resetStep === 2}
                                            placeholder="e.g. 9876543210 or email@example.com"
                                            value={identifier}
                                            onChange={(e) => setIdentifier(e.target.value)}
                                            className="input-field py-2 disabled:bg-slate-100 disabled:text-slate-500"
                                        />
                                    </div>
                                    {resetStep === 2 && (
                                        <>
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[11px] font-semibold text-slate-700">6-Digit Verification OTP *</label>
                                                    <button
                                                        type="button"
                                                        onClick={() => setResetStep(1)}
                                                        className="text-[10.5px] font-semibold text-teal-700 hover:underline"
                                                    >
                                                        Resend / Change
                                                    </button>
                                                </div>
                                                <input
                                                    type="text"
                                                    required
                                                    maxLength={6}
                                                    placeholder="Enter 6-digit OTP"
                                                    value={resetOtp}
                                                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                                    className="input-field py-2 font-mono tracking-widest"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-semibold text-slate-700">New Password (min 6 chars) *</label>
                                                <div className="relative">
                                                    <input
                                                        type={showNewPassword ? 'text' : 'password'}
                                                        required
                                                        minLength={6}
                                                        placeholder="Enter new password"
                                                        value={newPassword}
                                                        onChange={(e) => setNewPassword(e.target.value)}
                                                        className="input-field py-2 pr-9"
                                                    />
                                                    <EyeToggle show={showNewPassword} onToggle={() => setShowNewPassword((s) => !s)} />
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </>
                            )}

                            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-xs">
                                {mode === 'login' ? <UserIcon className="h-3.5 w-3.5" /> : <CheckIcon className="h-3.5 w-3.5" />}
                                <span>
                                    {loading
                                        ? 'Please wait...'
                                        : mode === 'login'
                                        ? 'Login to My Account'
                                        : mode === 'register'
                                        ? 'Create Account'
                                        : resetStep === 1
                                        ? 'Send Reset OTP'
                                        : 'Reset Password'}
                                </span>
                            </button>
                        </form>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                            <span>Want to browse first?</span>
                            <Link to="/" className="font-semibold text-teal-700 hover:underline">
                                Continue as Guest →
                            </Link>
                        </div>
                    </div>
                </div>
            </main>

            <StoreFooter store={store} />
            <MobileBottomNav />
        </div>
    )
}
