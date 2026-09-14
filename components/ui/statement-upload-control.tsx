'use client'

import { useRef, type ChangeEvent, type ReactNode } from 'react'
import { Upload, FileText } from 'lucide-react'
import { LoadingIndicator } from './loading-indicator'

export type UploadStatus = 'idle' | 'uploading' | 'success' | 'error'

type StatementUploadControlProps = {
    id: string
    label: string
    description: string
    accept?: string
    maxSizeBytes?: number
    status: UploadStatus
    pendingLabel?: string
    errorId?: string
    onFileSelect: (file: File) => void
    onValidationError?: (message: string) => void
    children?: ReactNode
}

export function StatementUploadControl({
    id,
    label,
    description,
    accept = 'application/pdf',
    maxSizeBytes = 10 * 1024 * 1024,
    status,
    pendingLabel = 'Processing statement…',
    errorId,
    onFileSelect,
    onValidationError,
    children,
}: StatementUploadControlProps) {
    const inputRef = useRef<HTMLInputElement>(null)

    function handleClick() {
        inputRef.current?.click()
    }

    function handleChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file || status === 'uploading') return

        if (accept && !accept.split(',').some((type) => file.type === type.trim())) {
            onValidationError?.('Only PDF files are accepted.')
            resetInput()
            return
        }

        if (file.size > maxSizeBytes) {
            onValidationError?.(`File must be under ${formatSize(maxSizeBytes)}.`)
            resetInput()
            return
        }

        onFileSelect(file)
        resetInput()
    }

    function resetInput() {
        if (inputRef.current) inputRef.current.value = ''
    }

    return (
        <div className="rounded-2xl border border-hairline bg-surface p-5 md:p-6">
            <div className="mb-4">
                <h2 className="font-editorial text-lg text-primary">{label}</h2>
                <p id={`${id}-description`} className="text-sm text-secondary">{description}</p>
            </div>

            <button
                type="button"
                onClick={handleClick}
                aria-label={`Click to select PDF — ${label}`}
                aria-describedby={[`${id}-description`, errorId].filter(Boolean).join(' ')}
                disabled={status === 'uploading'}
                aria-controls={id}
                className="group flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-control bg-canvas px-6 py-8 transition-colors hover:border-forest hover:bg-forest-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:items-start sm:px-8 sm:py-6"
            >
                {status === 'uploading' ? (
                    <span>{pendingLabel}</span>
                ) : (
                    <>
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface text-forest shadow-sm">
                            <Upload size={20} aria-hidden="true" />
                        </span>
                        <span className="text-center sm:text-left">
                            <span className="block text-sm font-semibold text-primary group-hover:text-forest">
                                Click to select PDF
                            </span>
                            <span className="mt-0.5 block text-xs text-secondary">
                                PDF only, max {formatSize(maxSizeBytes)}
                            </span>
                        </span>
                    </>
                )}
            </button>

            {status === 'uploading' && <LoadingIndicator label={pendingLabel} />}
            <input
                id={id}
                ref={inputRef}
                type="file"
                accept={accept}
                onChange={handleChange}
                disabled={status === 'uploading'}
                hidden
                aria-describedby={errorId}
                aria-invalid={!!errorId}
                aria-label={`${label} file input`}
            />

            {children}
        </div>
    )
}

export function SelectedFilePreview({ name, size }: { name: string; size?: number }) {
    return (
        <div className="mt-4 flex min-w-0 items-center gap-3 rounded-lg border border-hairline bg-subtle px-3 py-2">
            <FileText size={18} className="shrink-0 text-secondary" aria-hidden="true" />
            <span className="min-w-0 break-all text-sm text-primary">{name}</span>
            {size != null && <span className="text-xs text-secondary">{formatSize(size)}</span>}
        </div>
    )
}

function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
