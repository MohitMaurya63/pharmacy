import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { settingsAPI } from '../services/api'
import { setDefaultCurrency } from '../utils/format'
import { useAuth } from './AuthContext'

const SettingsContext = createContext(null)

export const SettingsProvider = ({ children }) => {
    const { user } = useAuth()
    const [settings, setSettings] = useState({
        pharmacyName: 'Pharmacy POS',
        address: '',
        phone: '',
        email: '',
        gstin: '',
        website: '',
        defaultGSTRate: 18,
        gstMode: 'exclusive',
        currency: 'INR',
        expiryAlertDays: 30,
        defaultReorderLevel: 10,
        invoiceFooterNote: 'Medicines once sold cannot be returned or exchanged.',
        countryCode: '+91',
        businessHours: { opening: '09:00', closing: '21:00' },
        smsEnabled: false,
        emailEnabled: false,
        barcodeEnabled: true,
    })
    const [loading, setLoading] = useState(true)

    const refreshSettings = useCallback(async () => {
        try {
            const response = user
                ? await settingsAPI.getSettings()
                : await settingsAPI.getPharmacyDetails()
            if (response.data) {
                setSettings((prev) => ({ ...prev, ...response.data }))
                if (response.data.currency) {
                    setDefaultCurrency(response.data.currency)
                }
            }
        } catch (err) {
            // Keep defaults if settings endpoint is unavailable
        } finally {
            setLoading(false)
        }
    }, [user])

    useEffect(() => {
        refreshSettings()
    }, [refreshSettings])

    const updateLocalSettings = (next) => {
        setSettings((prev) => ({ ...prev, ...next }))
        if (next?.currency) {
            setDefaultCurrency(next.currency)
        }
    }

    return (
        <SettingsContext.Provider value={{ settings, loading, refreshSettings, updateLocalSettings }}>
            {children}
        </SettingsContext.Provider>
    )
}

export const useSettings = () => {
    const context = useContext(SettingsContext)
    if (!context) {
        throw new Error('useSettings must be used within SettingsProvider')
    }
    return context
}
