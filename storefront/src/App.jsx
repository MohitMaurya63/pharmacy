import React, { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { StoreAuthProvider } from './context/StoreAuthContext'
import AuthModal from './components/AuthModal'
import WhatsAppFloat from './components/WhatsAppFloat'
import StorefrontHome from './pages/StorefrontHome'
import ProductDetail from './pages/ProductDetail'
import CustomerAccount from './pages/CustomerAccount'
import CompliancePage from './pages/CompliancePage'
import ErrorBoundary from './components/ErrorBoundary'

function ScrollToTop() {
    const { pathname } = useLocation()
    useEffect(() => {
        window.scrollTo(0, 0)
    }, [pathname])
    return null
}

function ScrollToTopButton() {
    const [visible, setVisible] = React.useState(false)

    useEffect(() => {
        const onScroll = () => setVisible(window.scrollY > 360)
        onScroll()
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    if (!visible) return null

    return (
        <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll to top"
            title="Back to top"
            className="fixed bottom-[134px] right-3.5 sm:bottom-[82px] sm:right-7 z-30 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200 text-slate-700 shadow-md hover:bg-teal-600 hover:text-white hover:border-teal-600 active:scale-95 transition-all flex items-center justify-center"
        >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 15l-6-6-6 6" />
            </svg>
        </button>
    )
}

export default function App() {
    return (
        <ErrorBoundary>
            <StoreAuthProvider>
            <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <ScrollToTop />
                <ScrollToTopButton />
                <AuthModal />
                <WhatsAppFloat />
                <Routes>
                    <Route path="/" element={<StorefrontHome />} />
                    <Route path="/shop" element={<StorefrontHome />} />
                    <Route path="/product/:id" element={<ProductDetail />} />
                    <Route path="/shop/product/:id" element={<ProductDetail />} />
                    <Route path="/login" element={<Navigate to="/" replace />} />
                    <Route path="/register" element={<Navigate to="/" replace />} />
                    <Route path="/account" element={<CustomerAccount />} />
                    <Route path="/compliance" element={<CompliancePage />} />
                    <Route path="/stock" element={<CompliancePage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Router>
        </StoreAuthProvider>
        </ErrorBoundary>
    )
}
