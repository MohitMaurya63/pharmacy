import React from 'react'

export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props)
        this.state = { hasError: false, message: '' }
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, message: error?.message || 'Unexpected storefront error' }
    }

    componentDidCatch(error, info) {
        console.error('Storefront ErrorBoundary caught:', error, info)
    }

    render() {
        if (!this.state.hasError) {
            return this.props.children
        }

        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 shadow-lg p-6 text-center space-y-4">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center font-extrabold text-base">
                        Rx
                    </div>
                    <div className="space-y-1.5">
                        <h1 className="text-lg font-bold text-slate-900">Unable to display this page</h1>
                        <p className="text-xs text-slate-500 leading-relaxed">
                            Please refresh the store or return to the home page.
                        </p>
                    </div>
                    <div className="flex items-center justify-center gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={() => window.location.assign('/')}
                            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                            Home
                        </button>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition"
                        >
                            Refresh Store
                        </button>
                    </div>
                </div>
            </div>
        )
    }
}
