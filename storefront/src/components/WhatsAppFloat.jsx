import React, { useEffect, useRef, useState } from 'react'
import { storefrontAPI } from '../services/api'
import { useStoreAuth } from '../context/StoreAuthContext'
import { CloseIcon } from './Icons'

const QUICK_TOPICS = [
    'Order Medicines',
    'Check Medicine Availability',
    'Upload Prescription Help',
    'Track My Order',
]

export default function WhatsAppFloat() {
    const { showToast } = useStoreAuth()
    const [store, setStore] = useState(null)
    const [open, setOpen] = useState(false)
    const [selectedTopic, setSelectedTopic] = useState('')
    const [message, setMessage] = useState('')
    const wrapRef = useRef(null)

    useEffect(() => {
        const load = () => {
            storefrontAPI
                .getCatalog({ limit: 1 })
                .then(({ data }) => {
                    if (data?.store) setStore(data.store)
                })
                .catch(() => {})
        }
        load()
        window.addEventListener('focus', load)
        return () => window.removeEventListener('focus', load)
    }, [])

    useEffect(() => {
        if (!open) return
        const handleOutside = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) {
                setOpen(false)
            }
        }
        const handleEsc = (e) => {
            if (e.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', handleOutside)
        document.addEventListener('keydown', handleEsc)
        return () => {
            document.removeEventListener('mousedown', handleOutside)
            document.removeEventListener('keydown', handleEsc)
        }
    }, [open])

    const rawPhone = String(store?.phone || '').replace(/\D/g, '')
    if (!rawPhone) return null

    const waNumber = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone
    const pharmacyName = store?.pharmacyName || 'Pharmacy'

    const handleSend = (textOverride) => {
        const finalText = String(
            textOverride || message || `Hi ${pharmacyName}, I need help ordering medicines.`
        ).trim()
        const url = `https://wa.me/${waNumber}?text=${encodeURIComponent(finalText)}`
        window.open(url, '_blank', 'noopener,noreferrer')
        setOpen(false)
    }

    return (
        <div ref={wrapRef} className="fixed bottom-20 right-3 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2.5">
            {open && (
                <div className="w-72 sm:w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
                    <div className="bg-[#075E54] text-white px-4 py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{pharmacyName}</p>
                            <p className="text-[10px] text-emerald-200 flex items-center gap-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                                <span>Pharmacist WhatsApp Support</span>
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="h-7 w-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 transition"
                            title="Close"
                        >
                            <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <div className="p-3 bg-[#ECE5DD]/50 space-y-2.5">
                        <div className="rounded-xl rounded-tl-none bg-white border border-slate-200/80 px-3 py-2 text-[11.5px] text-slate-700 shadow-2xs">
                            Hello! How can we help you today? Pick a topic or type your query below:
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {QUICK_TOPICS.map((topic) => {
                                const active = selectedTopic === topic
                                return (
                                    <button
                                        key={topic}
                                        type="button"
                                        onClick={() => {
                                            setSelectedTopic(topic)
                                            setMessage(`Hi ${pharmacyName}, I need help with: ${topic}`)
                                        }}
                                        className={`px-2.5 py-1 rounded-full border text-[10.5px] font-semibold transition ${
                                            active
                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                                : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                                        }`}
                                    >
                                        {topic}
                                    </button>
                                )
                            })}
                        </div>

                        <textarea
                            rows={2}
                            placeholder="Type your medicine name or question... (Enter to send)"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault()
                                    handleSend()
                                }
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                        />

                        <button
                            type="button"
                            onClick={() => handleSend()}
                            className="w-full rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white py-2 text-xs font-bold shadow-sm transition flex items-center justify-center gap-1.5 active:scale-95"
                        >
                            <span>Start WhatsApp Chat →</span>
                        </button>

                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                            <span>Prefer calling?</span>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard?.writeText(store.phone)
                                    showToast(`Helpline ${store.phone} copied!`)
                                }}
                                className="font-mono font-semibold text-emerald-800 hover:underline"
                            >
                                Copy {store.phone}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-label="Chat on WhatsApp"
                className="group flex items-center gap-2"
            >
                {!open && (
                    <span className="hidden sm:block opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 transition-all duration-200 bg-slate-900 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-xl shadow-md whitespace-nowrap pointer-events-none">
                        Chat with {pharmacyName}
                    </span>
                )}
                <span className="relative h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center ring-2 ring-white">
                    {open ? (
                        <CloseIcon className="h-5 w-5" />
                    ) : (
                        <>
                            <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 border-2 border-white animate-pulse" />
                            <svg className="h-5 w-5 sm:h-6 sm:w-6" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.84 11.84 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.88 9.88 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.89-9.88 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
                            </svg>
                        </>
                    )}
                </span>
            </button>
        </div>
    )
}
