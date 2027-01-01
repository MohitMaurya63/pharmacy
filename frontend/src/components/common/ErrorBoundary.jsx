import React from 'react'

export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props)
        this.state = { hasError: false, message: '' }
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, message: error?.message || 'Unexpected application error' }
    }

    componentDidCatch(error, info) {
        console.error('POS ErrorBoundary caught:', error, info)
        const msg = String(error?.message || '')
        if (/Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg)) {
            try {
                if (!sessionStorage.getItem('pos_chunk_reload')) {
                    sessionStorage.setItem('pos_chunk_reload', '1')
                    window.location.reload()
                }
            } catch {
                window.location.reload()
            }
        }
    }

    render() {
        if (!this.state.hasError) {
            return this.props.children
        }

        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 shadow-lg p-6 text-center space-y-4">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center font-extrabold text-lg">
                        !
                    </div>
                    <div className="space-y-1.5">
                        <h1 className="text-lg font-bold text-slate-900">Something went wrong</h1>
                        <p className="text-xs text-slate-500 leading-relaxed">
                            An unexpected error occurred in the Pharmacy POS interface. Reloading usually resolves it.
                        </p>
                        {this.state.message && (
                            <p className="text-[11px] font-mono text-rose-600 bg-rose-50 rounded-lg px-3 py-1.5 break-words">
                                {this.state.message}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center justify-center gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={() => window.location.assign('/dashboard')}
                            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                            Go to Dashboard
                        </button>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition"
                        >
                            Reload Page
                        </button>
                    </div>
                </div>
            </div>
        )
    }
}
