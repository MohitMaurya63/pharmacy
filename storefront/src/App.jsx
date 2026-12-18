import React, { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { StoreAuthProvider } from './context/StoreAuthContext'
import AuthModal from './components/AuthModal'
import StorefrontHome from './pages/StorefrontHome'
import ProductDetail from './pages/ProductDetail'
import CustomerAuth from './pages/CustomerAuth'
import CustomerAccount from './pages/CustomerAccount'

function ScrollToTop() {
    const { pathname } = useLocation()
    useEffect(() => {
        window.scrollTo(0, 0)
    }, [pathname])
    return null
}

export default function App() {
    return (
        <StoreAuthProvider>
            <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <ScrollToTop />
                <AuthModal />
                <Routes>
                    <Route path="/" element={<StorefrontHome />} />
                    <Route path="/shop" element={<StorefrontHome />} />
                    <Route path="/product/:id" element={<ProductDetail />} />
                    <Route path="/shop/product/:id" element={<ProductDetail />} />
                    <Route path="/login" element={<CustomerAuth defaultMode="login" />} />
                    <Route path="/register" element={<CustomerAuth defaultMode="register" />} />
                    <Route path="/account" element={<CustomerAccount />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Router>
        </StoreAuthProvider>
    )
}
