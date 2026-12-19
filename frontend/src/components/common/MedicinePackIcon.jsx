import React from 'react'

export default function MedicinePackIcon({
    name = '',
    category = '',
    packType = '',
    itemType = 'medicine',
    className = 'h-6 w-6',
}) {
    const text = `${name} ${category} ${packType}`.toLowerCase()

    if (itemType === 'service' || /lab|test|checkup|cbc|thyroid|lipid|urine|sugar|bp\b|ecg/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <path d="M18 8h12M21 8v10l-9 17a4 4 0 0 0 3.5 6h17a4 4 0 0 0 3.5-6l-9-17V8" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15 31h18l2 4a2.5 2.5 0 0 1-2.2 3.5H15.2A2.5 2.5 0 0 1 13 35l2-4Z" fill="#818CF8" />
            </svg>
        )
    }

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

    if (/drop|eye|ear|nasal/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <path d="M24 7c5.5 7.5 10 14 10 20a10 10 0 1 1-20 0c0-6 4.5-12.5 10-20Z" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
                <path d="M19.5 28a4.5 4.5 0 0 0 4.5 4.5" stroke="#0369A1" strokeWidth="2" strokeLinecap="round" />
                <circle cx="27" cy="24" r="2" fill="#38BDF8" />
            </svg>
        )
    }

    if (/inj|vial|ampoule|syringe|pen/.test(text)) {
        return (
            <svg viewBox="0 0 48 48" className={className} fill="none">
                <path d="M17 13l17 17-5 5-17-17 5-5Z" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.7" />
                <path d="M31.5 32.5L39 40M13 9l5 5M15 11l-4 4M21 21l3-3M24 24l3-3" stroke="#BE123C" strokeWidth="2" strokeLinecap="round" />
            </svg>
        )
    }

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

    return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
            <rect x="9" y="14" width="30" height="24" rx="5" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.8" />
            <path d="M18 14v-3.5A2.5 2.5 0 0 1 20.5 8h7A2.5 2.5 0 0 1 30 10.5V14" stroke="#0D9488" strokeWidth="1.8" />
            <path d="M24 21v10M19 26h10" stroke="#0F766E" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
    )
}
