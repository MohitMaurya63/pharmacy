import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function Modal({
    open,
    onClose,
    eyebrow,
    title,
    subtitle,
    headerRight,
    maxWidth = 'max-w-xl',
    children,
}) {
    useEffect(() => {
        if (!open) return
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose?.()
        }
        window.addEventListener('keydown', handleEsc)
        return () => window.removeEventListener('keydown', handleEsc)
    }, [open, onClose])

    if (!open) return null

    const modalNode = (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-modal-backdrop"
            onClick={onClose}
        >
            <div
                className={`surface-card ${maxWidth} w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar animate-modal-panel`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                    <div className="min-w-0">
                        {eyebrow && <p className="field-label">{eyebrow}</p>}
                        {title && <h3 className="section-title text-lg text-slate-900 mt-0.5">{title}</h3>}
                        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {headerRight}
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn-secondary text-xs"
                        >
                            Close
                        </button>
                    </div>
                </div>
                {children}
            </div>
        </div>
    )

    return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode
}
