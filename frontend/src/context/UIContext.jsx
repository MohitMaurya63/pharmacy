import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

const UIContext = createContext(null)

const TOAST_STYLES = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
    info: 'border-sky-200 bg-sky-50 text-sky-800',
}

const TOAST_ICON_BG = {
    success: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white',
    warning: 'bg-amber-500 text-white',
    info: 'bg-sky-600 text-white',
}

export function UIProvider({ children }) {
    const [toasts, setToasts] = useState([])
    const [confirmState, setConfirmState] = useState(null)
    const resolverRef = useRef(null)
    const nextIdRef = useRef(1)

    const dismissToast = useCallback((id) => {
        setToasts((prev) => prev.filter((item) => item.id !== id))
    }, [])

    const pushToast = useCallback(
        (type, message) => {
            if (!message) return
            const id = nextIdRef.current++
            setToasts((prev) => [...prev.slice(-3), { id, type, message }])
            window.setTimeout(() => {
                dismissToast(id)
            }, 3500)
        },
        [dismissToast]
    )

    const toast = useMemo(
        () => ({
            success: (msg) => pushToast('success', msg),
            error: (msg) => pushToast('error', msg),
            warning: (msg) => pushToast('warning', msg),
            info: (msg) => pushToast('info', msg),
        }),
        [pushToast]
    )

    const confirm = useCallback(
        ({ title = 'Confirm Action', message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger' }) =>
            new Promise((resolve) => {
                resolverRef.current = resolve
                setConfirmState({ title, message, confirmLabel, cancelLabel, tone })
            }),
        []
    )

    const resolveConfirm = useCallback((accepted) => {
        const resolver = resolverRef.current
        resolverRef.current = null
        setConfirmState(null)
        if (resolver) resolver(accepted)
    }, [])

    useEffect(() => {
        if (!confirmState) return
        const handleEsc = (e) => {
            if (e.key === 'Escape') resolveConfirm(false)
        }
        window.addEventListener('keydown', handleEsc)
        return () => window.removeEventListener('keydown', handleEsc)
    }, [confirmState, resolveConfirm])

    const confirmBtnClass =
        confirmState?.tone === 'warning'
            ? 'btn-warning'
            : confirmState?.tone === 'primary'
                ? 'btn-primary'
                : 'btn-danger'

    return (
        <UIContext.Provider value={{ toast, confirm }}>
            {children}

            {/* Global Toast Stack */}
            {toasts.length > 0 && (
                <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
                    {toasts.map((item) => (
                        <div
                            key={item.id}
                            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-medium ${TOAST_STYLES[item.type] || TOAST_STYLES.info}`}
                        >
                            <span
                                className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${TOAST_ICON_BG[item.type] || TOAST_ICON_BG.info}`}
                            >
                                {item.type === 'success' ? '✓' : item.type === 'error' ? '!' : 'i'}
                            </span>
                            <span className="flex-1 leading-snug">{item.message}</span>
                            <button
                                type="button"
                                onClick={() => dismissToast(item.id)}
                                className="opacity-60 hover:opacity-100 text-xs font-bold px-1"
                                aria-label="Dismiss"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Global Confirm Dialog */}
            {confirmState && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
                    onClick={() => resolveConfirm(false)}
                >
                    <div
                        className="surface-card max-w-md w-full p-5 space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div>
                            <p className="field-label">Please Confirm</p>
                            <h3 className="section-title text-lg text-slate-900 mt-0.5">{confirmState.title}</h3>
                            <p className="text-xs sm:text-sm text-slate-600 mt-1.5">{confirmState.message}</p>
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => resolveConfirm(false)}
                                className="btn-secondary"
                            >
                                {confirmState.cancelLabel}
                            </button>
                            <button
                                type="button"
                                onClick={() => resolveConfirm(true)}
                                className={confirmBtnClass}
                            >
                                {confirmState.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </UIContext.Provider>
    )
}

export function useUI() {
    const context = useContext(UIContext)
    if (!context) {
        throw new Error('useUI must be used within a UIProvider')
    }
    return context
}
