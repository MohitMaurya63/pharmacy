import React from 'react'

export function SearchIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
        </svg>
    )
}

export function UploadIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
    )
}

export function PackageIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16.5 9.4 7.55 4.24" />
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <polyline points="3.29 7 12 12 20.71 7" />
            <line x1="12" y1="22" x2="12" y2="12" />
        </svg>
    )
}

export function CartIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="8" cy="21" r="1" />
            <circle cx="19" cy="21" r="1" />
            <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
        </svg>
    )
}

export function PlusIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
    )
}

export function MinusIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
    )
}

export function HomeIcon({ className = 'h-4 w-4' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
    )
}

export function ArrowLeftIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
        </svg>
    )
}

export function CloseIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    )
}

export function CheckIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
        </svg>
    )
}

export function TruckIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
            <path d="M15 18H9" />
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
            <circle cx="17" cy="18" r="2" />
            <circle cx="7" cy="18" r="2" />
        </svg>
    )
}

export function StoreIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
            <path d="M2 7h20" />
        </svg>
    )
}

export function FlaskIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 2v7.31" />
            <path d="M14 9.3V1.99" />
            <path d="M8.5 2h7" />
            <path d="M14 9.3a6.5 6.5 0 1 1-4 0" />
            <path d="M5.52 16h12.96" />
        </svg>
    )
}

export function UserIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
        </svg>
    )
}

export function HeartIcon({ className = 'h-3.5 w-3.5', filled = false }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
    )
}

export function LogOutIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
    )
}

export function ShieldIcon({ className = 'h-4 w-4' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="m9 12 2 2 4-4" />
        </svg>
    )
}

export function ClockIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
        </svg>
    )
}

export function MapPinIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
        </svg>
    )
}

export function PhoneIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
    )
}

export function ShareIcon({ className = 'h-3.5 w-3.5' }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
    )
}

export function MedicineTypeIcon({ name = '', category = '', packType = '', className = 'h-9 w-9' }) {
    const text = `${name} ${category} ${packType}`.toLowerCase()

    // 1. Inhaler
    if (/inhaler|rotacap|respule/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <rect x="20" y="7" width="12" height="19" rx="3" fill="#0EA5E9" />
                <rect x="22" y="10" width="8" height="4" rx="1" fill="#BAE6FD" />
                <path d="M18 22h16v11a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4v-3a8 8 0 0 1 8-8Z" fill="#0284C7" />
                <rect x="11" y="29" width="7" height="6" rx="1.5" fill="#E0F2FE" />
            </svg>
        )
    }
    // 2. Syrup / Bottle / Liquid / Tonic / Jar
    if (/syrup|bottle|suspension|liquid|tonic|solution|lotion|jar|oil|wash/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <rect x="19" y="5" width="10" height="5" rx="1.5" fill="#F59E0B" />
                <path d="M18 10h12l4 7v22a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V17l4-7Z" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.8" />
                <rect x="16" y="21" width="16" height="12" rx="2" fill="#FFFFFF" stroke="#14B8A6" strokeWidth="1.2" />
                <path d="M24 24v6M21 27h6" stroke="#0D9488" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
        )
    }
    // 3. Cream / Gel / Ointment / Tube
    if (/gel|cream|ointment|balm|tube/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <rect x="14" y="7" width="20" height="4" rx="1.5" fill="#6366F1" />
                <path d="M15 11h18l-2.5 24h-13L15 11Z" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="1.7" />
                <rect x="20" y="35" width="8" height="6" rx="1.5" fill="#4F46E5" />
                <path d="M21 22h6M24 19v6" stroke="#4338CA" strokeWidth="2" strokeLinecap="round" />
            </svg>
        )
    }
    // 4. Eye / Ear / Nasal Drops
    if (/drop|eye|ear|nasal/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <path d="M24 7c5.5 7.5 10 14 10 20a10 10 0 1 1-20 0c0-6 4.5-12.5 10-20Z" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
                <path d="M19.5 28a4.5 4.5 0 0 0 4.5 4.5" stroke="#0369A1" strokeWidth="2" strokeLinecap="round" />
                <circle cx="27" cy="24" r="2" fill="#38BDF8" />
            </svg>
        )
    }
    // 5. Injection / Syringe / Vial
    if (/inj|vial|ampoule|syringe|pen/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <path d="M17 13l17 17-5 5-17-17 5-5Z" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.7" />
                <path d="M31.5 32.5L39 40M13 9l5 5M15 11l-4 4M21 21l3-3M24 24l3-3" stroke="#BE123C" strokeWidth="2" strokeLinecap="round" />
            </svg>
        )
    }
    // 6. Sachet / Powder / ORS / Strip / Capsule / Tablet
    if (/capsule/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <g transform="rotate(-35 24 24)">
                    <rect x="10" y="16" width="28" height="16" rx="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
                    <path d="M24 16h6a8 8 0 0 1 0 16h-6V16Z" fill="#0D9488" />
                </g>
            </svg>
        )
    }
    if (/tablet|strip/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <rect x="10" y="7" width="28" height="34" rx="4" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.7" />
                <circle cx="18" cy="15" r="3.2" fill="#14B8A6" />
                <circle cx="30" cy="15" r="3.2" fill="#14B8A6" />
                <circle cx="18" cy="24" r="3.2" fill="#14B8A6" />
                <circle cx="30" cy="24" r="3.2" fill="#14B8A6" />
                <circle cx="18" cy="33" r="3.2" fill="#14B8A6" />
                <circle cx="30" cy="33" r="3.2" fill="#14B8A6" />
            </svg>
        )
    }
    // 7. Default First-Aid / Device / Healthcare Pack
    return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
            <rect x="9" y="14" width="30" height="24" rx="5" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.8" />
            <path d="M18 14v-3.5A2.5 2.5 0 0 1 20.5 8h7A2.5 2.5 0 0 1 30 10.5V14" stroke="#0D9488" strokeWidth="1.8" />
            <path d="M24 21v10M19 26h10" stroke="#0F766E" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
    )
}
