import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { authAPI, reportAPI, resolveMediaUrl } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useUI } from '../context/UIContext'
import { formatCurrency } from '../utils/format'
import { ReportKpiCard } from '../components/reports/ReportCharts'
import Pagination from '../components/common/Pagination'
import ModuleStatsGrid, { StatsIcons } from '../components/common/ModuleStatsGrid'
import ImageUploadField from '../components/common/ImageUploadField'
import ActionIcons from '../components/common/ActionIcons'
import { TableSkeleton } from '../components/common/Skeleton'

export default function Users() {
    const { user, login, token } = useAuth()
    const { settings } = useSettings()
    const { toast, confirm } = useUI()
    const [profileForm, setProfileForm] = useState({ name: user?.name || '', avatarUrl: user?.avatarUrl || '', password: '' })
    const [showProfilePassword, setShowProfilePassword] = useState(false)
    const [myStats, setMyStats] = useState(null)
    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')
    const [modalError, setModalError] = useState('')
    const [success, setSuccess] = useState('')
    const [showAddModal, setShowAddModal] = useState(false)
    const [adminTab, setAdminTab] = useState('team')
    const [editingUser, setEditingUser] = useState(null)
    const [editForm, setEditForm] = useState({ name: '', role: 'staff', isActive: true, avatarUrl: '', password: '' })
    const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'staff', avatarUrl: '' })
    const [searchTerm, setSearchTerm] = useState('')
    const [roleFilter, setRoleFilter] = useState('')
    const [statusFilter, setStatusFilter] = useState('')
    const [page, setPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
    const [summary, setSummary] = useState({
        totalUsers: 0,
        activeUsers: 0,
        inactiveUsers: 0,
        adminCount: 0,
        staffCount: 0,
    })

    const isAdmin = user?.role === 'admin'

    useEffect(() => {
        setProfileForm((prev) => ({
            ...prev,
            name: user?.name || '',
            avatarUrl: user?.avatarUrl || '',
        }))
    }, [user?.name, user?.avatarUrl])

    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                setShowAddModal(false)
                setEditingUser(null)
                setModalError('')
            }
        }
        window.addEventListener('keydown', handleEsc)
        return () => window.removeEventListener('keydown', handleEsc)
    }, [])

    useEffect(() => {
        if (!isAdmin) return
        const timer = setTimeout(() => {
            fetchUsers()
        }, 250)
        return () => clearTimeout(timer)
    }, [isAdmin, searchTerm, roleFilter, statusFilter, page, limit])

    useEffect(() => {
        if (!user?._id) return
        let cancelled = false
        reportAPI
            .getStaffPerformance()
            .then((res) => {
                if (cancelled) return
                const list = Array.isArray(res.data?.staff) ? res.data.staff : []
                const mine = list.find((s) => String(s.staffId) === String(user._id)) || null
                setMyStats(mine)
            })
            .catch(() => {})
        return () => {
            cancelled = true
        }
    }, [user?._id])

    const fetchUsers = async () => {
        try {
            setLoading(true)
            const params = { page, limit }
            if (searchTerm.trim()) params.search = searchTerm.trim()
            if (roleFilter) params.role = roleFilter
            if (statusFilter) params.isActive = statusFilter
            const response = await authAPI.getUsers(params)
            setUsers(response.data?.data || [])
            setPagination(response.data?.pagination || { total: 0, totalPages: 1 })
            if (response.data?.summary) {
                setSummary(response.data.summary)
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load staff accounts')
        } finally {
            setLoading(false)
        }
    }

    const openProfileView = () => {
        setProfileForm({ name: user?.name || '', avatarUrl: user?.avatarUrl || '', password: '' })
        setModalError('')
        setAdminTab('profile')
    }

    const openAddModal = () => {
        setNewUser({ name: '', email: '', password: '', role: 'staff', avatarUrl: '' })
        setModalError('')
        setShowAddModal(true)
    }

    const openEditModal = (targetUser) => {
        setEditingUser(targetUser)
        setEditForm({
            name: targetUser.name || '',
            role: targetUser.role || 'staff',
            isActive: Boolean(targetUser.isActive),
            avatarUrl: targetUser.avatarUrl || '',
            password: '',
        })
        setModalError('')
    }

    const handleProfileSubmit = async (e) => {
        e.preventDefault()
        setModalError('')
        setError('')
        setSuccess('')
        try {
            setSubmitting(true)
            const payload = {
                name: profileForm.name.trim(),
                avatarUrl: profileForm.avatarUrl || '',
            }
            if (profileForm.password.trim()) {
                payload.password = profileForm.password
            }
            const { data } = await authAPI.updateProfile(payload)
            login(data, token)
            setProfileForm({ name: data.name, avatarUrl: data.avatarUrl || '', password: '' })
            setSuccess('Profile updated successfully!')
            toast.success('Profile updated successfully!')
            if (isAdmin) fetchUsers()
        } catch (err) {
            setModalError(err.response?.data?.message || 'Failed to update profile')
        } finally {
            setSubmitting(false)
        }
    }

    const handleCreateUser = async (e) => {
        e.preventDefault()
        setModalError('')
        setError('')
        setSuccess('')
        try {
            setSubmitting(true)
            await authAPI.createUser(newUser)
            setNewUser({ name: '', email: '', password: '', role: 'staff', avatarUrl: '' })
            setShowAddModal(false)
            setSuccess('Staff account created!')
            toast.success('Staff account created!')
            fetchUsers()
        } catch (err) {
            setModalError(err.response?.data?.message || 'Failed to create user')
        } finally {
            setSubmitting(false)
        }
    }

    const handleEditUserSubmit = async (e) => {
        e.preventDefault()
        if (!editingUser) return
        setModalError('')
        setError('')
        setSuccess('')
        try {
            setSubmitting(true)
            const payload = {
                name: editForm.name.trim(),
                role: editForm.role,
                isActive: editForm.isActive,
                avatarUrl: editForm.avatarUrl || '',
            }
            if (editForm.password.trim()) {
                payload.password = editForm.password
            }
            await authAPI.updateUser(editingUser._id, payload)
            setSuccess(`Updated ${payload.name}'s account.`)
            toast.success(`Updated ${payload.name}'s account.`)
            setEditingUser(null)
            fetchUsers()
        } catch (err) {
            setModalError(err.response?.data?.message || 'Failed to update staff account')
        } finally {
            setSubmitting(false)
        }
    }

    const handleToggleActive = async (targetUser) => {
        if (targetUser.isActive) {
            const ok = await confirm({
                title: 'Deactivate Team Member',
                message: `Deactivate ${targetUser.name}'s account? They will not be able to sign in until reactivated.`,
                confirmLabel: 'Deactivate',
                tone: 'danger',
            })
            if (!ok) return
        }
        try {
            setError('')
            await authAPI.updateUser(targetUser._id, { isActive: !targetUser.isActive })
            const msg = `${targetUser.name} has been ${targetUser.isActive ? 'deactivated' : 'activated'}.`
            setSuccess(msg)
            toast.success(msg)
            fetchUsers()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update user status'
            setError(msg)
            toast.error(msg)
        }
    }

    const handleRoleChange = async (targetUser, nextRole) => {
        try {
            setError('')
            await authAPI.updateUser(targetUser._id, { role: nextRole })
            const msg = `Updated ${targetUser.name}'s role to ${nextRole}.`
            setSuccess(msg)
            toast.success(msg)
            fetchUsers()
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update user role'
            setError(msg)
            toast.error(msg)
        }
    }

    return (
        <div className="page-shell">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                <div>
                    <h1 className="section-title text-lg sm:text-xl text-slate-900">
                        {isAdmin ? 'Staff & Profile Management' : 'My Profile'}
                    </h1>
                    <p className="text-[11px] text-slate-500">
                        {isAdmin && adminTab === 'profile'
                            ? 'Manage your administrator credentials, security, and store access.'
                            : `Update your account credentials${isAdmin ? ' and manage pharmacy team access.' : '.'}`}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin ? (
                        <>
                            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setAdminTab('team')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                                        adminTab === 'team'
                                            ? 'bg-teal-600 text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    <span>Team Directory</span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] ${
                                            adminTab === 'team'
                                                ? 'bg-white/20 text-white'
                                                : 'bg-white text-slate-600 border border-slate-200/80'
                                        }`}
                                    >
                                        {summary.totalUsers}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={openProfileView}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                        adminTab === 'profile'
                                            ? 'bg-teal-600 text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    My Profile
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={openAddModal}
                                className="btn-primary"
                            >
                                + Add Staff Member
                            </button>
                        </>
                    ) : (
                        <Link to="/pos" className="btn-primary">
                            Open POS Counter →
                        </Link>
                    )}
                </div>
            </div>

            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm">
                    {success}
                </div>
            )}

            {isAdmin && adminTab === 'team' && (
                <ModuleStatsGrid
                    items={[
                        {
                            label: 'Total Accounts',
                            value: summary.totalUsers,
                            sub: 'Registered team profiles',
                            tone: 'slate',
                            icon: StatsIcons.users,
                            active: !roleFilter && !statusFilter && !searchTerm,
                            actionLabel: 'All',
                            onClick: () => {
                                setRoleFilter('')
                                setStatusFilter('')
                                setSearchTerm('')
                                setPage(1)
                            },
                        },
                        {
                            label: 'Active Users',
                            value: summary.activeUsers,
                            sub: `${summary.inactiveUsers} deactivated`,
                            tone: 'teal',
                            icon: StatsIcons.check,
                            active: statusFilter === 'true',
                            onClick: () => {
                                setStatusFilter((prev) => (prev === 'true' ? '' : 'true'))
                                setPage(1)
                            },
                        },
                        {
                            label: 'Administrators',
                            value: summary.adminCount,
                            sub: 'Full system access',
                            tone: 'sky',
                            icon: StatsIcons.grid,
                            active: roleFilter === 'admin',
                            onClick: () => {
                                setRoleFilter((prev) => (prev === 'admin' ? '' : 'admin'))
                                setPage(1)
                            },
                        },
                        {
                            label: 'Staff Members',
                            value: summary.staffCount,
                            sub: 'POS & inventory operators',
                            tone: 'emerald',
                            icon: StatsIcons.users,
                            active: roleFilter === 'staff',
                            onClick: () => {
                                setRoleFilter((prev) => (prev === 'staff' ? '' : 'staff'))
                                setPage(1)
                            },
                        },
                    ]}
                />
            )}

            {(!isAdmin || adminTab === 'profile') && (() => {
                const initials = String(user?.name || 'S')
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0].toUpperCase())
                    .join('')
                const pwdLen = profileForm.password.length
                const pwdStrong = pwdLen >= 8
                const pwdValid = pwdLen >= 6
                const opening = settings?.businessHours?.opening || '09:00'
                const closing = settings?.businessHours?.closing || '21:00'

                return (
                    <div className="animate-report-enter space-y-2">
                        {/* Row 1: Clinical Profile Hero Card */}
                        <div className="surface-card overflow-hidden">
                            <div className="relative h-16 bg-gradient-to-r from-slate-950 via-teal-950 to-emerald-950 px-4 flex items-center justify-end overflow-hidden">
                                <svg className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.08] text-teal-200" xmlns="http://www.w3.org/2000/svg">
                                    <defs>
                                        <pattern id="staff-profile-cross" width="44" height="44" patternUnits="userSpaceOnUse">
                                            <path d="M20 14h4v6h6v4h-6v6h-4v-6h-6v-4h6v-6z" fill="currentColor" />
                                        </pattern>
                                    </defs>
                                    <rect width="100%" height="100%" fill="url(#staff-profile-cross)" />
                                </svg>
                                <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-teal-100">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                    Active Account
                                </span>
                            </div>

                            <div className="px-4 py-3 relative flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="h-14 w-14 -mt-9 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white font-display text-lg font-extrabold flex items-center justify-center ring-4 ring-white shadow-md shrink-0 overflow-hidden">
                                        {user?.avatarUrl ? (
                                            <img
                                                src={resolveMediaUrl(user.avatarUrl)}
                                                alt={user.name}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            initials
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                                                {user?.name}
                                            </h2>
                                            <span
                                                className={`badge text-[10px] ${
                                                    isAdmin ? 'badge-success' : 'badge-info capitalize'
                                                }`}
                                            >
                                                {isAdmin ? 'Administrator' : user?.role || 'staff'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 font-mono truncate">{user?.email}</p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="pill bg-teal-50 text-teal-800 border border-teal-200/70">
                                        {settings?.pharmacyName || 'Pharmacy POS'}
                                    </span>
                                    <span className="pill font-mono">
                                        Shift: {opening}–{closing}
                                    </span>
                                    {isAdmin && (
                                        <Link
                                            to="/settings"
                                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/50 text-teal-700 font-semibold transition"
                                        >
                                            Store Settings →
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Row 2: 4 Live Personal Counter KPI Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                            <ReportKpiCard
                                delay={0}
                                tone="teal"
                                label="My Bills Completed"
                                value={myStats?.billsCount || 0}
                                sub={`Share: ${myStats?.sharePct || 0}% of store`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={40}
                                tone="emerald"
                                label="My Total Collection"
                                value={formatCurrency(myStats?.totalRevenue || 0)}
                                sub={`Cash: ${formatCurrency(myStats?.cash || 0)} • Digital: ${formatCurrency(myStats?.digital || 0)}`}
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={80}
                                tone="sky"
                                label="Avg. Ticket Size"
                                value={formatCurrency(myStats?.avgBillValue || 0)}
                                sub="Per completed bill"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
                                    </svg>
                                }
                            />
                            <ReportKpiCard
                                delay={120}
                                tone="amber"
                                label="Discounts Issued"
                                value={formatCurrency(myStats?.totalDiscount || 0)}
                                sub="Counter discounts"
                                icon={
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                    </svg>
                                }
                            />
                        </div>

                        {/* Row 3: 2-Column Inline Credentials Form + Store & Role Access Card */}
                        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-2">
                            <div className="surface-card p-3 space-y-3">
                                <div>
                                    <h3 className="section-title text-sm sm:text-base text-slate-900">
                                        Account Credentials &amp; Security
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Update your display name or rotate your counter login password.
                                    </p>
                                </div>

                                {modalError && (
                                    <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                                        {modalError}
                                    </div>
                                )}

                                <form onSubmit={handleProfileSubmit} className="space-y-3">
                                    <ImageUploadField
                                        label="Profile Photo"
                                        hint="Shown on your profile & top navbar (PNG, JPG, WEBP • max 3MB)"
                                        folder="avatars"
                                        shape="circle"
                                        compact
                                        value={profileForm.avatarUrl}
                                        onChange={(url) => setProfileForm((p) => ({ ...p, avatarUrl: url }))}
                                    />
                                    <div>
                                        <label className="field-label mb-1">Full Name</label>
                                        <input
                                            type="text"
                                            value={profileForm.name}
                                            onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                                            className="input-field"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="field-label mb-1">Work Email</label>
                                        <input
                                            type="email"
                                            value={user?.email || ''}
                                            readOnly
                                            className="input-field bg-slate-50 text-slate-500 cursor-not-allowed font-mono"
                                        />
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="field-label">New Password (optional)</label>
                                            {pwdLen > 0 && (
                                                <span
                                                    className={`text-[10px] font-semibold ${
                                                        pwdStrong
                                                            ? 'text-emerald-600'
                                                            : pwdValid
                                                                ? 'text-teal-600'
                                                                : 'text-amber-600'
                                                    }`}
                                                >
                                                    {pwdStrong ? 'Strong' : pwdValid ? 'Valid (6+ chars)' : 'Min 6 characters'}
                                                </span>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <input
                                                type={showProfilePassword ? 'text' : 'password'}
                                                value={profileForm.password}
                                                onChange={(e) => setProfileForm((p) => ({ ...p, password: e.target.value }))}
                                                className="input-field pr-16"
                                                placeholder="Leave blank to keep current password"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowProfilePassword((prev) => !prev)}
                                                className="absolute inset-y-0 right-0 px-3 text-[11px] font-semibold text-slate-500 hover:text-teal-700"
                                            >
                                                {showProfilePassword ? 'Hide' : 'Show'}
                                            </button>
                                        </div>
                                        {pwdLen > 0 && (
                                            <div className="grid grid-cols-3 gap-1 mt-1.5">
                                                <div
                                                    className={`h-1 rounded-full ${
                                                        pwdStrong
                                                            ? 'bg-emerald-500'
                                                            : pwdValid
                                                                ? 'bg-teal-500'
                                                                : 'bg-amber-400'
                                                    }`}
                                                />
                                                <div
                                                    className={`h-1 rounded-full ${
                                                        pwdStrong
                                                            ? 'bg-emerald-500'
                                                            : pwdValid
                                                                ? 'bg-teal-500'
                                                                : 'bg-slate-200'
                                                    }`}
                                                />
                                                <div
                                                    className={`h-1 rounded-full ${
                                                        pwdStrong ? 'bg-emerald-500' : 'bg-slate-200'
                                                    }`}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className="pt-1 flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={submitting}
                                            className="btn-primary px-4"
                                        >
                                            {submitting ? 'Saving...' : 'Save Changes'}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            <div className="surface-card p-3 space-y-3">
                                <div>
                                    <h3 className="section-title text-sm sm:text-base text-slate-900">
                                        Assigned Store &amp; Role Access
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Live pharmacy configuration and staff counter permissions.
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 gap-1.5 text-xs">
                                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-2">
                                        <p className="text-[10px] uppercase tracking-wider text-slate-400">Pharmacy</p>
                                        <p className="font-semibold text-slate-800 truncate mt-0.5">
                                            {settings?.pharmacyName || 'Pharmacy POS'}
                                        </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-2">
                                        <p className="text-[10px] uppercase tracking-wider text-slate-400">GSTIN</p>
                                        <p className="font-mono font-semibold text-slate-800 truncate mt-0.5">
                                            {settings?.gstin || 'Not set'}
                                        </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-2">
                                        <p className="text-[10px] uppercase tracking-wider text-slate-400">GST Mode</p>
                                        <p className="font-semibold text-teal-700 mt-0.5">
                                            {settings?.gstMode === 'inclusive' ? 'MRP Inclusive' : 'Exclusive'} ({settings?.defaultGSTRate ?? 18}%)
                                        </p>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-2">
                                        <p className="text-[10px] uppercase tracking-wider text-slate-400">Store Phone</p>
                                        <p className="font-mono font-semibold text-slate-800 truncate mt-0.5">
                                            {settings?.phone || '-'}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Role Permissions
                                    </p>
                                    {(isAdmin
                                        ? [
                                              { label: 'POS Billing, FEFO & Thermal Print', allowed: true },
                                              { label: 'Sales History, Cancel & Partial Returns', allowed: true },
                                              { label: 'Suppliers, Purchases & Stock Intake', allowed: true },
                                              { label: 'Profit Margins & Executive Reports', allowed: true },
                                              { label: 'Staff Accounts & Pharmacy Settings', allowed: true },
                                          ]
                                        : [
                                              { label: 'POS Billing, FEFO & Thermal Print', allowed: true },
                                              { label: 'Sales History & Partial Returns', allowed: true },
                                              { label: 'Customer Directory (Add & Edit)', allowed: true },
                                              { label: 'Inventory, GST & Schedule H1 Reports', allowed: true },
                                              { label: 'Profit Margins, Bill Cancel & Settings', allowed: false },
                                          ]
                                    ).map((perm) => (
                                        <div
                                            key={perm.label}
                                            className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-slate-50/70"
                                        >
                                            <span className="text-slate-700 font-medium">{perm.label}</span>
                                            {isAdmin ? (
                                                <span className="badge badge-success text-[10px]">Full Access</span>
                                            ) : perm.allowed ? (
                                                <span className="badge badge-success text-[10px]">Allowed</span>
                                            ) : (
                                                <span className="pill text-[10px] text-slate-500">Admin Only</span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )
            })()}

            {isAdmin && adminTab === 'team' && (
                <div className="surface-card p-2.5 space-y-2">
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
                        <input
                            type="text"
                            placeholder="Search name or email..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value)
                                setPage(1)
                            }}
                            className="input-field col-span-2 sm:flex-1 sm:min-w-[200px] sm:w-auto"
                        />
                        <select
                            value={roleFilter}
                            onChange={(e) => {
                                setRoleFilter(e.target.value)
                                setPage(1)
                            }}
                            className="input-field w-full sm:w-32 shrink-0"
                        >
                            <option value="">All Roles</option>
                            <option value="admin">Admin</option>
                            <option value="staff">Staff</option>
                        </select>
                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value)
                                setPage(1)
                            }}
                            className="input-field w-full sm:w-32 shrink-0"
                        >
                            <option value="">All Status</option>
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                        </select>
                        {(searchTerm || roleFilter || statusFilter) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchTerm('')
                                    setRoleFilter('')
                                    setStatusFilter('')
                                    setPage(1)
                                }}
                                className="btn-secondary shrink-0"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                    {loading ? (
                        <TableSkeleton rows={6} cols={5} />
                    ) : (
                        <>
                            <div className="lg:hidden space-y-2.5">
                                {users.length === 0 ? (
                                    <div className="py-8 text-center text-sm text-slate-500">
                                        No team members match the current filters.
                                    </div>
                                ) : (
                                    users.map((u) => (
                                        <div key={u._id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    {u.avatarUrl ? (
                                                        <img
                                                            src={resolveMediaUrl(u.avatarUrl)}
                                                            alt={u.name}
                                                            className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
                                                        />
                                                    ) : (
                                                        <span className="h-8 w-8 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-xs font-bold flex items-center justify-center shrink-0">
                                                            {String(u.name || 'U')
                                                                .split(/\s+/)
                                                                .filter(Boolean)
                                                                .slice(0, 2)
                                                                .map((w) => w[0].toUpperCase())
                                                                .join('')}
                                                        </span>
                                                    )}
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="text-sm font-bold text-slate-800 truncate">{u.name}</p>
                                                            {u._id === user?._id && <span className="pill text-[10px]">You</span>}
                                                        </div>
                                                        <p className="text-xs text-slate-500 truncate">{u.email}</p>
                                                    </div>
                                                </div>
                                                <span className={`badge shrink-0 ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                                                    {u.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                                                <select
                                                    value={u.role}
                                                    onChange={(e) => handleRoleChange(u, e.target.value)}
                                                    disabled={u._id === user?._id}
                                                    className="px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200 bg-white disabled:opacity-60"
                                                >
                                                    <option value="staff">Staff</option>
                                                    <option value="admin">Admin</option>
                                                </select>
                                                <div className="flex items-center gap-1.5">
                                                    {u._id !== user?._id ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(u)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 text-xs font-semibold"
                                                            >
                                                                {ActionIcons.edit}
                                                                <span>Edit</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleActive(u)}
                                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold ${
                                                                    u.isActive
                                                                        ? 'border-rose-200 bg-rose-50/70 text-rose-600'
                                                                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-700'
                                                                }`}
                                                            >
                                                                {u.isActive ? 'Deactivate' : 'Activate'}
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={openProfileView}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 text-xs font-semibold"
                                                        >
                                                            {ActionIcons.edit}
                                                            <span>My Profile</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                            <div className="hidden lg:block overflow-x-auto">
                                <table className="w-full">
                                    <thead className="table-head-sticky">
                                        <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                            <th className="text-left py-2.5 px-3">Name</th>
                                            <th className="text-left py-2.5 px-3">Email</th>
                                            <th className="text-left py-2.5 px-3">Role</th>
                                            <th className="text-center py-2.5 px-3">Status</th>
                                            <th className="text-left py-2.5 px-3">Joined</th>
                                            <th className="text-center py-2.5 px-3">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                                                    No team members match the current filters.
                                                </td>
                                            </tr>
                                        ) : (
                                            users.map((u) => (
                                                <tr key={u._id} className="table-row border-b border-slate-100 last:border-b-0">
                                                    <td className="py-2.5 px-3 text-sm font-semibold text-slate-800">
                                                        <div className="flex items-center gap-2">
                                                            {u.avatarUrl ? (
                                                                <img
                                                                    src={resolveMediaUrl(u.avatarUrl)}
                                                                    alt={u.name}
                                                                    className="h-7 w-7 rounded-full object-cover border border-slate-200 shrink-0"
                                                                />
                                                            ) : (
                                                                <span className="h-7 w-7 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                                                                    {String(u.name || 'U')
                                                                        .split(/\s+/)
                                                                        .filter(Boolean)
                                                                        .slice(0, 2)
                                                                        .map((w) => w[0].toUpperCase())
                                                                        .join('')}
                                                                </span>
                                                            )}
                                                            <span>{u.name}</span>
                                                            {u._id === user?._id && (
                                                                <span className="pill text-[10px]">You</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-sm text-slate-600">{u.email}</td>
                                                    <td className="py-2.5 px-3">
                                                        <select
                                                            value={u.role}
                                                            onChange={(e) => handleRoleChange(u, e.target.value)}
                                                            disabled={u._id === user?._id}
                                                            className="px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200 bg-white disabled:opacity-60"
                                                        >
                                                            <option value="staff">Staff</option>
                                                            <option value="admin">Admin</option>
                                                        </select>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                                                            {u.isActive ? 'Active' : 'Inactive'}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                                                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '-'}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                                        {u._id !== user?._id ? (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditModal(u)}
                                                                    title="Edit User"
                                                                    aria-label="Edit User"
                                                                    className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                                >
                                                                    {ActionIcons.edit}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleToggleActive(u)}
                                                                    title={u.isActive ? 'Deactivate User' : 'Activate User'}
                                                                    aria-label={u.isActive ? 'Deactivate User' : 'Activate User'}
                                                                    className={`inline-flex items-center justify-center p-1.5 rounded-md border ${
                                                                        u.isActive
                                                                            ? 'border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100'
                                                                            : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100'
                                                                    }`}
                                                                >
                                                                    {u.isActive ? ActionIcons.cancel : ActionIcons.check}
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={openProfileView}
                                                                title="Edit My Profile"
                                                                aria-label="Edit My Profile"
                                                                className="inline-flex items-center justify-center p-1.5 rounded-md border border-teal-200 bg-teal-50/70 text-teal-700 hover:bg-teal-100"
                                                            >
                                                                {ActionIcons.edit}
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <Pagination
                                page={page}
                                totalPages={pagination.totalPages}
                                total={pagination.total}
                                limit={limit}
                                onPageChange={setPage}
                                onLimitChange={(nextLimit) => {
                                    setLimit(nextLimit)
                                    setPage(1)
                                }}
                            />
                        </>
                    )}
                </div>
            )}

            {/* Add Staff Member Modal */}
            {isAdmin && showAddModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
                    onClick={() => setShowAddModal(false)}
                >
                    <div
                        className="surface-card max-w-md w-full p-5 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="field-label">Team Onboarding</p>
                                <h3 className="section-title text-lg text-slate-900 mt-0.5">
                                    Add Staff Member
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowAddModal(false)}
                                className="btn-secondary text-xs"
                            >
                                Close
                            </button>
                        </div>

                        {modalError && (
                            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                                {modalError}
                            </div>
                        )}

                        <form onSubmit={handleCreateUser} className="space-y-3">
                            <ImageUploadField
                                label="Staff Photo (Optional)"
                                hint="PNG, JPG, WEBP • max 3MB"
                                folder="avatars"
                                shape="circle"
                                compact
                                value={newUser.avatarUrl}
                                onChange={(url) => setNewUser((p) => ({ ...p, avatarUrl: url }))}
                            />
                            <div>
                                <label className="field-label mb-1">Full Name *</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Rahul Sharma"
                                    value={newUser.name}
                                    onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div>
                                <label className="field-label mb-1">Email *</label>
                                <input
                                    type="email"
                                    placeholder="staff@pharmacy.com"
                                    value={newUser.email}
                                    onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="field-label mb-1">Password *</label>
                                    <input
                                        type="password"
                                        placeholder="Min 6 characters"
                                        minLength={6}
                                        value={newUser.password}
                                        onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                                        className="input-field"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="field-label mb-1">Role</label>
                                    <select
                                        value={newUser.role}
                                        onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                                        className="input-field"
                                    >
                                        <option value="staff">Staff</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="btn-primary"
                                >
                                    {submitting ? 'Creating...' : 'Create Account'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Staff Member Modal */}
            {isAdmin && editingUser && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
                    onClick={() => setEditingUser(null)}
                >
                    <div
                        className="surface-card max-w-md w-full p-5 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="field-label">Edit Team Account</p>
                                <h3 className="section-title text-lg text-slate-900 mt-0.5">
                                    {editingUser.name}
                                </h3>
                                <p className="text-xs text-slate-500">{editingUser.email}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingUser(null)}
                                className="btn-secondary text-xs"
                            >
                                Close
                            </button>
                        </div>

                        {modalError && (
                            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                                {modalError}
                            </div>
                        )}

                        <form onSubmit={handleEditUserSubmit} className="space-y-3">
                            <ImageUploadField
                                label="Staff Photo"
                                hint="PNG, JPG, WEBP • max 3MB"
                                folder="avatars"
                                shape="circle"
                                compact
                                value={editForm.avatarUrl}
                                onChange={(url) => setEditForm((p) => ({ ...p, avatarUrl: url }))}
                            />
                            <div>
                                <label className="field-label mb-1">Full Name *</label>
                                <input
                                    type="text"
                                    value={editForm.name}
                                    onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                                    className="input-field"
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="field-label mb-1">Role</label>
                                    <select
                                        value={editForm.role}
                                        onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                                        className="input-field"
                                    >
                                        <option value="staff">Staff</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="field-label mb-1">Status</label>
                                    <select
                                        value={editForm.isActive ? 'true' : 'false'}
                                        onChange={(e) =>
                                            setEditForm((p) => ({ ...p, isActive: e.target.value === 'true' }))
                                        }
                                        className="input-field"
                                    >
                                        <option value="true">Active</option>
                                        <option value="false">Inactive</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="field-label mb-1">Reset Password (Optional)</label>
                                <input
                                    type="password"
                                    placeholder="Leave blank to keep current"
                                    minLength={6}
                                    value={editForm.password}
                                    onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
                                    className="input-field"
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="btn-primary"
                                >
                                    {submitting ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
