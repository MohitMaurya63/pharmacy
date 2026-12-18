import React, { useEffect, useState } from 'react'
import { storefrontAPI } from '../services/api'
import { useStoreAuth } from '../context/StoreAuthContext'
import { ArrowLeftIcon, CloseIcon } from './Icons'

const BENEFIT_SLIDES = [
    {
        title: 'Make Healthcare Simpler',
        desc: 'Order 100% genuine medicines with express doorstep delivery or 30-min store pickup.',
        icon: (
            <svg className="h-24 w-24" viewBox="0 0 120 120" fill="none">
                <circle cx="60" cy="60" r="52" fill="#CCFBF1" />
                <rect x="34" y="34" width="52" height="52" rx="14" fill="#0D9488" />
                <path d="M60 46v28M46 60h28" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
                <circle cx="92" cy="30" r="10" fill="#F43F5E" />
                <path d="M88 30h8M92 26v8" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
        ),
    },
    {
        title: 'Know Your Medicines',
        desc: 'Compare compositions, check batch expiry, and discover affordable same-salt alternatives.',
        icon: (
            <svg className="h-24 w-24" viewBox="0 0 120 120" fill="none">
                <circle cx="60" cy="60" r="52" fill="#E0F2FE" />
                <rect x="30" y="42" width="60" height="36" rx="18" fill="#0284C7" />
                <path d="M60 42h12a18 18 0 0 1 0 36H60V42Z" fill="#38BDF8" />
                <circle cx="46" cy="56" r="4" fill="#BAE6FD" />
            </svg>
        ),
    },
    {
        title: 'Lab Tests & Rx Refills',
        desc: 'Book diagnostic checkups from home and reorder past prescriptions in a single tap.',
        icon: (
            <svg className="h-24 w-24" viewBox="0 0 120 120" fill="none">
                <circle cx="60" cy="60" r="52" fill="#EDE9FE" />
                <path d="M48 32h24M54 32v20l-14 26a8 8 0 0 0 7 12h26a8 8 0 0 0 7-12L66 52V32" stroke="#6D28D9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M45 72h30" stroke="#A78BFA" strokeWidth="4" strokeLinecap="round" />
            </svg>
        ),
    },
]

function EyeToggle({ show, onToggle }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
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

export default function AuthModal() {
    const {
        authModalOpen,
        authModalMode,
        setAuthModalMode,
        closeAuthModal,
        login,
        register,
        showToast,
    } = useStoreAuth()

    const [storeInfo, setStoreInfo] = useState({ name: 'MedCare Pharmacy', phone: '', email: '' })
    const [showHelp, setShowHelp] = useState(false)
    const [slideIdx, setSlideIdx] = useState(0)
    const [name, setName] = useState('')
    const [phone, setPhone] = useState('')
    const [email, setEmail] = useState('')
    const [identifier, setIdentifier] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [address, setAddress] = useState('')

    const [resetStep, setResetStep] = useState(1)
    const [resetOtp, setResetOtp] = useState('')
    const [demoOtpHint, setDemoOtpHint] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [showNewPassword, setShowNewPassword] = useState(false)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [successMsg, setSuccessMsg] = useState('')

    useEffect(() => {
        if (!authModalOpen) return
        setError('')
        setSuccessMsg('')
        setShowHelp(false)
        setResetStep(1)
        storefrontAPI
            .getCatalog({ limit: 1 })
            .then(({ data }) => {
                if (data?.store) {
                    setStoreInfo({
                        name: data.store.pharmacyName || 'MedCare Pharmacy',
                        phone: data.store.phone || '',
                        email: data.store.email || '',
                    })
                }
            })
            .catch(() => {})

        const timer = setInterval(() => {
            setSlideIdx((prev) => (prev + 1) % BENEFIT_SLIDES.length)
        }, 3500)
        return () => clearInterval(timer)
    }, [authModalOpen])

    if (!authModalOpen) return null

    const switchMode = (nextMode) => {
        setError('')
        setSuccessMsg('')
        setAuthModalMode(nextMode)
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
            if (authModalMode === 'login') {
                await login({ identifier, password })
                showToast('Welcome back! Logged in successfully.')
                closeAuthModal()
            } else if (authModalMode === 'register') {
                await register({ name, phone, email, password, address })
                showToast('Account created! Welcome.')
                closeAuthModal()
            } else if (authModalMode === 'forgot') {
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
                    setAuthModalMode('login')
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

    const slide = BENEFIT_SLIDES[slideIdx]

    return (
        <div
            onClick={closeAuthModal}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden bg-white shadow-2xl relative my-auto md:min-h-[420px]"
            >
                {/* Close Button */}
                <button
                    type="button"
                    onClick={closeAuthModal}
                    className="absolute top-3.5 right-3.5 z-20 h-8 w-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition"
                    title="Close"
                >
                    <CloseIcon className="h-4 w-4" />
                </button>

                {/* Left Carousel Panel (Tata 1mg style) */}
                <div className="hidden md:flex md:col-span-5 bg-slate-50/70 border-r border-slate-100 p-7 flex-col items-center justify-center text-center gap-4">
                    <div className="transition-all duration-300">{slide.icon}</div>
                    <div className="space-y-1.5 max-w-[230px]">
                        <h3 className="text-base font-extrabold text-slate-800">{slide.title}</h3>
                        <p className="text-[11.5px] text-slate-500 leading-relaxed">{slide.desc}</p>
                    </div>
                    <div className="flex items-center gap-1.5 pt-2">
                        {BENEFIT_SLIDES.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => setSlideIdx(idx)}
                                className={`h-1.5 rounded-full transition-all ${
                                    idx === slideIdx ? 'w-4 bg-teal-600' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                                }`}
                                title={`Slide ${idx + 1}`}
                            />
                        ))}
                    </div>
                </div>

                {/* Right Clean Form Panel */}
                <div className="md:col-span-7 p-5 sm:p-8 flex flex-col justify-between gap-4 max-h-[85vh] overflow-y-auto">
                    <div className="space-y-4">
                        {/* Heading */}
                        <div className="space-y-1 pr-8">
                            {authModalMode === 'forgot' && (
                                <button
                                    type="button"
                                    onClick={() => switchMode('login')}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline mb-1"
                                >
                                    <ArrowLeftIcon className="h-3 w-3" />
                                    <span>Back to Login</span>
                                </button>
                            )}
                            <h2 className="text-xl font-extrabold text-slate-900">
                                {authModalMode === 'login'
                                    ? 'Login'
                                    : authModalMode === 'register'
                                    ? 'Sign Up'
                                    : 'Reset Password'}
                            </h2>
                            <p className="text-[11.5px] text-slate-500">
                                {authModalMode === 'login'
                                    ? 'Get access to your orders, lab tests & prescriptions'
                                    : authModalMode === 'register'
                                    ? `Create your ${storeInfo.name} account in seconds`
                                    : `Step ${resetStep} of 2 — Verify OTP to set a new password`}
                            </p>
                        </div>

                        {error && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
                                {error}
                            </div>
                        )}

                        {successMsg && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 font-medium space-y-1">
                                <p>{successMsg}</p>
                                {demoOtpHint && authModalMode === 'forgot' && resetStep === 2 && (
                                    <p className="font-mono text-[11px] bg-white/80 inline-block px-2 py-0.5 rounded border border-emerald-200">
                                        Verification OTP: <strong>{demoOtpHint}</strong>
                                    </p>
                                )}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {authModalMode === 'login' && (
                                <>
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-medium text-slate-500 block">
                                            Enter your mobile number or email
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            autoComplete="username"
                                            placeholder="e.g. 9876543210 or email@example.com"
                                            value={identifier}
                                            onChange={(e) => setIdentifier(e.target.value)}
                                            className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[11px] font-medium text-slate-500">Password</label>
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
                                                placeholder="Enter password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 pr-8 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                                            />
                                            <EyeToggle show={showPassword} onToggle={() => setShowPassword((s) => !s)} />
                                        </div>
                                    </div>
                                </>
                            )}

                            {authModalMode === 'register' && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-0.5">
                                            <label className="text-[11px] font-medium text-slate-500">Full Name *</label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Your full name"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                                            />
                                        </div>
                                        <div className="space-y-0.5">
                                            <label className="text-[11px] font-medium text-slate-500">Phone Number *</label>
                                            <input
                                                type="tel"
                                                required
                                                placeholder="10-digit mobile"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                                className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 outline-none transition"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-0.5">
                                            <label className="text-[11px] font-medium text-slate-500">Email (Optional)</label>
                                            <input
                                                type="email"
                                                placeholder="you@example.com"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                                            />
                                        </div>
                                        <div className="space-y-0.5">
                                            <label className="text-[11px] font-medium text-slate-500">Password (min 6 chars) *</label>
                                            <div className="relative">
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    required
                                                    minLength={6}
                                                    placeholder="Create password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 pr-8 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                                                />
                                                <EyeToggle show={showPassword} onToggle={() => setShowPassword((s) => !s)} />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-0.5">
                                        <label className="text-[11px] font-medium text-slate-500">Delivery Address</label>
                                        <input
                                            type="text"
                                            placeholder="House/Flat No, Street, Landmark, Pincode"
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition"
                                        />
                                    </div>
                                </>
                            )}

                            {authModalMode === 'forgot' && (
                                <>
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-medium text-slate-500">
                                            Registered Phone Number or Email *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            disabled={resetStep === 2}
                                            placeholder="e.g. 9876543210 or email@example.com"
                                            value={identifier}
                                            onChange={(e) => setIdentifier(e.target.value)}
                                            className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition disabled:text-slate-400"
                                        />
                                    </div>
                                    {resetStep === 2 && (
                                        <>
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[11px] font-medium text-slate-500">6-Digit OTP *</label>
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
                                                    className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 text-sm font-mono tracking-widest text-slate-900 outline-none transition"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[11px] font-medium text-slate-500">New Password (min 6 chars) *</label>
                                                <div className="relative">
                                                    <input
                                                        type={showNewPassword ? 'text' : 'password'}
                                                        required
                                                        minLength={6}
                                                        placeholder="Enter new password"
                                                        value={newPassword}
                                                        onChange={(e) => setNewPassword(e.target.value)}
                                                        className="w-full border-b-2 border-slate-200 focus:border-teal-600 bg-transparent py-1.5 pr-8 text-sm text-slate-900 outline-none transition"
                                                    />
                                                    <EyeToggle show={showNewPassword} onToggle={() => setShowNewPassword((s) => !s)} />
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn-primary w-full py-2.5 text-xs font-bold uppercase tracking-wide rounded-lg"
                            >
                                {loading
                                    ? 'Please wait...'
                                    : authModalMode === 'login'
                                    ? 'Login'
                                    : authModalMode === 'register'
                                    ? 'Create Account'
                                    : resetStep === 1
                                    ? 'Send OTP'
                                    : 'Reset Password'}
                            </button>
                        </form>
                    </div>

                    {/* Footer Switcher (Tata 1mg style) */}
                    <div className="pt-2 text-center space-y-1.5 text-[11.5px] text-slate-500">
                        {authModalMode === 'login' ? (
                            <p>
                                New on {storeInfo.name}?{' '}
                                <button
                                    type="button"
                                    onClick={() => switchMode('register')}
                                    className="font-bold text-teal-700 hover:underline"
                                >
                                    Sign Up
                                </button>
                            </p>
                        ) : (
                            <p>
                                Have an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => switchMode('login')}
                                    className="font-bold text-teal-700 hover:underline"
                                >
                                    Login
                                </button>
                            </p>
                        )}
                        {(storeInfo.phone || storeInfo.email) && (
                            <div className="space-y-1.5">
                                <p className="text-[11px]">
                                    Need Help?{' '}
                                    <button
                                        type="button"
                                        onClick={() => setShowHelp((h) => !h)}
                                        className="font-semibold text-teal-700 hover:underline"
                                    >
                                        Get in touch
                                    </button>
                                </p>
                                {showHelp && (
                                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-700 flex flex-wrap items-center justify-center gap-2">
                                        {storeInfo.phone && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    navigator.clipboard?.writeText(storeInfo.phone)
                                                    showToast(`Helpline ${storeInfo.phone} copied!`)
                                                }}
                                                className="font-mono font-semibold text-teal-800 bg-white border border-slate-200 px-2 py-0.5 rounded-md hover:border-teal-300"
                                                title="Copy Helpline Number"
                                            >
                                                📞 {storeInfo.phone} (Copy)
                                            </button>
                                        )}
                                        {storeInfo.phone && (
                                            <a
                                                href={`https://wa.me/${String(storeInfo.phone).replace(/\D/g, '').length === 10 ? `91${String(storeInfo.phone).replace(/\D/g, '')}` : String(storeInfo.phone).replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${storeInfo.name}, I need help with my account.`)}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md hover:bg-emerald-100"
                                            >
                                                WhatsApp Support
                                            </a>
                                        )}
                                        {storeInfo.email && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    navigator.clipboard?.writeText(storeInfo.email)
                                                    showToast(`Email ${storeInfo.email} copied!`)
                                                }}
                                                className="font-medium text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md hover:border-teal-300"
                                            >
                                                ✉ {storeInfo.email}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
