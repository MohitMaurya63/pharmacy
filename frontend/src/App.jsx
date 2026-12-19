import React, { Suspense, lazy, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { SettingsProvider } from './context/SettingsContext'
import { UIProvider } from './context/UIContext'

// Lazy-loaded Pages (Route Code-Splitting)
const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Medicines = lazy(() => import('./pages/Medicines'))
const LabTests = lazy(() => import('./pages/LabTests'))
const Categories = lazy(() => import('./pages/Categories'))
const POSBilling = lazy(() => import('./pages/POSBilling'))
const Sales = lazy(() => import('./pages/Sales'))
const Purchases = lazy(() => import('./pages/Purchases'))
const Suppliers = lazy(() => import('./pages/Suppliers'))
const Customers = lazy(() => import('./pages/Customers'))
const Reports = lazy(() => import('./pages/Reports'))
const Users = lazy(() => import('./pages/Users'))
const Settings = lazy(() => import('./pages/Settings'))
const OnlineOrders = lazy(() => import('./pages/OnlineOrders'))
const NotFound = lazy(() => import('./pages/NotFound'))

// Components
import Navbar from './components/common/Navbar'
import Sidebar from './components/common/Sidebar'
import CommandPalette from './components/common/CommandPalette'
import { AppBootSkeleton, PageSkeleton } from './components/common/Skeleton'
import ErrorBoundary from './components/common/ErrorBoundary'

function ProtectedRoute({ children }) {
    const { user, loading } = useAuth()

    if (loading) {
        return <AppBootSkeleton />
    }

    if (!user) {
        return <Navigate to="/login" replace />
    }

    return <>{children}</>
}

function Layout({ children }) {
    const location = useLocation()
    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

    return (
        <div className="flex flex-col min-h-screen">
            <Navbar onToggleSidebar={() => setSidebarOpen(true)} />
            <CommandPalette />
            <div className="flex flex-1 min-w-0">
                <Sidebar
                    collapsed={sidebarCollapsed}
                    mobileOpen={sidebarOpen}
                    onClose={() => setSidebarOpen(false)}
                    onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
                />
                <main
                    className={`flex-1 min-w-0 flex flex-col min-h-[calc(100vh-3rem)] transition-all duration-200 ${sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-52'
                        }`}
                >
                    <div key={location.pathname} className="flex-1 min-w-0 animate-page-enter">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    )
}

function AppContent() {
    const { user, loading } = useAuth()

    return (
        <Suspense fallback={<PageSkeleton />}>
            <Routes>
                <Route path="/welcome" element={<Landing />} />
                <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
                <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
                <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <ForgotPassword />} />
                <Route path="/reset-password/:token" element={user ? <Navigate to="/" replace /> : <ResetPassword />} />

                <Route
                    path="/"
                    element={
                        loading ? (
                            <AppBootSkeleton />
                        ) : user ? (
                            <Layout>
                                <Dashboard />
                            </Layout>
                        ) : (
                            <Landing />
                        )
                    }
                />
            <Route
                path="/medicines"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Medicines />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/lab-tests"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <LabTests />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/online-orders"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <OnlineOrders />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/categories"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Categories />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/pos"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <POSBilling />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/sales"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Sales />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/purchases"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Purchases />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/suppliers"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Suppliers />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/customers"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Customers />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/reports"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Reports />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/users"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Users />
                        </Layout>
                    </ProtectedRoute>
                }
            />
            <Route
                path="/settings"
                element={
                    <ProtectedRoute>
                        <Layout>
                            <Settings />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
    )
}

export default function App() {
    return (
        <ErrorBoundary>
            <Router>
                <AuthProvider>
                    <SettingsProvider>
                        <UIProvider>
                            <AppContent />
                        </UIProvider>
                    </SettingsProvider>
                </AuthProvider>
            </Router>
        </ErrorBoundary>
    )
}
