import React from 'react'
import { Link } from 'react-router-dom'

export default function NotFound() {
    return (
        <div className="min-h-screen flex items-center justify-center px-4">
            <div className="surface-card p-6 sm:p-8 max-w-md w-full text-center">
                <p className="field-label text-teal-700">Error</p>
                <h1 className="section-title font-mono text-5xl text-slate-900 mt-2">404</h1>
                <p className="text-base font-medium text-slate-700 mt-3">Page not found</p>
                <p className="text-sm text-slate-500 mt-1">
                    The page you're looking for doesn't exist or has been moved.
                </p>
                <Link to="/" className="btn-primary inline-flex mt-5">
                    Go to Dashboard
                </Link>
            </div>
        </div>
    )
}
