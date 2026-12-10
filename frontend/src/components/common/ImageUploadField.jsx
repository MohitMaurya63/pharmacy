import React, { useRef, useState } from 'react'
import { uploadAPI, resolveMediaUrl } from '../../services/api'

export default function ImageUploadField({
    label,
    hint,
    folder = 'medicines',
    value = '',
    onChange,
    shape = 'square', // 'square' | 'circle'
    compact = false,
}) {
    const inputRef = useRef(null)
    const [uploading, setUploading] = useState(false)
    const [error, setError] = useState('')

    const handleFileSelect = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        setError('')

        if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
            setError('Only PNG, JPG, JPEG, or WEBP images allowed')
            e.target.value = ''
            return
        }
        if (file.size > 3 * 1024 * 1024) {
            setError('Image must be under 3 MB')
            e.target.value = ''
            return
        }

        try {
            setUploading(true)
            const { data } = await uploadAPI.upload(folder, file)
            if (onChange) onChange(data.url)
        } catch (err) {
            setError(err.response?.data?.message || 'Upload failed')
        } finally {
            setUploading(false)
            e.target.value = ''
        }
    }

    const previewSrc = resolveMediaUrl(value)
    const boxSize = compact ? 'h-12 w-12' : 'h-16 w-16'
    const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl'

    return (
        <div className="space-y-1">
            {label && <label className="field-label">{label}</label>}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/50 p-2.5">
                <div
                    className={`${boxSize} ${radiusClass} border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0`}
                >
                    {previewSrc ? (
                        <img src={previewSrc} alt={label || 'Preview'} className="h-full w-full object-cover" />
                    ) : (
                        <svg
                            className="w-5 h-5 text-slate-300"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={1.8}
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                            />
                        </svg>
                    )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <input
                            ref={inputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp"
                            onChange={handleFileSelect}
                            className="hidden"
                        />
                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => inputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-200 hover:border-teal-300 hover:bg-teal-50/50 text-slate-700 hover:text-teal-800 transition disabled:opacity-60"
                        >
                            {uploading ? 'Uploading...' : previewSrc ? 'Change Photo' : 'Upload Photo'}
                        </button>
                        {previewSrc && (
                            <button
                                type="button"
                                disabled={uploading}
                                onClick={() => onChange && onChange('')}
                                className="px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                            >
                                Remove
                            </button>
                        )}
                    </div>
                    {hint && <p className="text-[10px] text-slate-400 truncate">{hint}</p>}
                    {error && <p className="text-[10px] font-medium text-rose-600">{error}</p>}
                </div>
            </div>
        </div>
    )
}
