'use client'

import Link from 'next/link'
import { useEffect, useState, useRef } from 'react'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import {
    StatementUploadControl,
    SelectedFilePreview,
    type UploadStatus,
} from '@/components/ui/statement-upload-control'

type Holding = {
    id: string
    isin: string
    companyName: string
    quantity: string
    price: string
    value: string
    asOfDate: string
    source: string
}

type UploadState =
    | { status: 'idle' }
    | { status: 'uploading' }
    | { status: 'success'; holdingsCount: number; fromCache?: boolean }
    | { status: 'error'; message: string; details?: unknown }

export default function EquityPage() {
    const [holdings, setHoldings] = useState<Holding[]>([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [upload, setUpload] = useState<UploadState>({ status: 'idle' })
    const [selectedFile, setSelectedFile] = useState<File | null>(null)

    const pendingRef = useRef(false)

    async function fetchHoldings() {
        setLoading(true)
        setLoadError(false)
        try {
            const res = await fetch('/api/portfolio/equity')
            const json = await res.json()
            if (json.ok) {
                setHoldings(json.data.holdings)
            } else {
                setLoadError(true)
            }
        } catch {
            setLoadError(true)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void fetchHoldings()
    }, [])

    async function handleFileSelect(file: File) {
        if (pendingRef.current) return
        pendingRef.current = true
        setSelectedFile(file)
        setUpload({ status: 'uploading' })
        const form = new FormData()
        form.append('file', file)

        try {
            const res = await fetch('/api/demat/ingest', { method: 'POST', body: form })
            const json = await res.json()
            if (json.ok) {
                setUpload({ status: 'success', holdingsCount: json.data.holdings_count, fromCache: json.data.from_cache })
                fetchHoldings()
            } else {
                setUpload({ status: 'error', message: json.error?.message ?? 'Upload failed.', details: json.error?.details })
            }
        } catch {
            setUpload({ status: 'error', message: 'Network error. Please try again.' })
        } finally {
            pendingRef.current = false
            setSelectedFile(null)
        }
    }

    function handleValidationError(message: string) {
        setUpload({ status: 'error', message })
        setSelectedFile(null)
    }

    const totalValue = holdings.reduce((s, h) => s + parseFloat(h.value || '0'), 0)
    const uploadStatus: UploadStatus = upload.status === 'uploading' ? 'uploading' : 'idle'

    return (
        <main className="mx-auto max-w-5xl px-4 py-10 md:py-14">
            <PageHeader
                title="Equity holdings"
                subtitle="Import your NSDL or CDSL demat statement to see your equity holdings."
            >
                <Link
                    href="/portfolio"
                    className="inline-flex items-center rounded-lg border border-control bg-surface px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                    Mutual funds
                </Link>
            </PageHeader>

            <div className="flex flex-col gap-8">
                <StatementUploadControl
                    id="demat-upload"
                    label="Upload demat statement"
                    description="NSDL or CDSL demat account statement — PDF only, max 10 MB."
                    status={uploadStatus}
                    pendingLabel="Processing demat statement…"
                    errorId={upload.status === 'error' ? 'demat-upload-error' : undefined}
                    onFileSelect={handleFileSelect}
                    onValidationError={handleValidationError}
                >
                    {selectedFile && upload.status === 'uploading' && (
                        <SelectedFilePreview name={selectedFile.name} size={selectedFile.size} />
                    )}

                    {upload.status === 'success' && (
                        <div role="status"><StatusMessage tone="success" title="Holdings imported" className="mt-4">
                            <p>
                                {upload.fromCache ? 'Returned from cache — ' : ''}
                                {upload.holdingsCount} holding{upload.holdingsCount !== 1 ? 's' : ''} imported.
                            </p>
                        </StatusMessage></div>
                    )}

                    {upload.status === 'error' && (
                        <StatusMessage tone="error" title="Upload failed" className="mt-4">
                            <p id="demat-upload-error">{upload.message}</p>
                            {Array.isArray(upload.details) && upload.details.length > 0 && (
                                <ul className="mt-2 list-inside list-disc text-sm">
                                    {upload.details.slice(0, 5).map((d, i) => (
                                        <li key={i}>{String(d)}</li>
                                    ))}
                                </ul>
                            )}
                        </StatusMessage>
                    )}
                </StatementUploadControl>

                <section aria-labelledby="equity-holdings-heading" aria-busy={loading}>
                    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                        <h2 id="equity-holdings-heading" className="font-editorial text-lg text-primary">
                            Holdings {loading || loadError ? '' : `(${holdings.length})`}
                        </h2>
                        {!loading && !loadError && totalValue > 0 && (
                            <span className="text-sm text-secondary">
                                Total:{' '}
                                <span className="font-semibold tabular-nums text-primary">
                                    ₹{totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                </span>
                            </span>
                        )}
                    </div>

                    {loading ? (
                        <LoadingIndicator label="Loading holdings…" />
                    ) : loadError ? (
                        <StatusMessage tone="error" title="Could not load holdings">
                            <p>Your equity holdings could not be loaded.</p>
                            <button
                                type="button"
                                onClick={fetchHoldings}
                                className="mt-2 text-sm font-medium underline underline-offset-2 hover:no-underline"
                            >
                                Try again
                            </button>
                        </StatusMessage>
                    ) : holdings.length === 0 ? (
                        <div className="rounded-2xl border border-hairline bg-surface px-4 py-10 text-center">
                            <p className="text-sm text-secondary">No equity holdings yet. Upload your demat statement PDF above.</p>
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
                            <div className="overflow-x-auto" role="region" aria-label="Equity holdings table" tabIndex={0}>
                                <table className="w-full min-w-[40rem] text-sm">
                                    <caption className="sr-only">
                                        Equity holdings with quantity, price, value, and statement date.
                                    </caption>
                                    <thead className="bg-subtle text-xs uppercase tracking-wide text-secondary">
                                        <tr>
                                            <th scope="col" className="px-4 py-3 text-left font-medium">
                                                Company
                                            </th>
                                            <th scope="col" className="px-4 py-3 text-right font-medium">
                                                Quantity
                                            </th>
                                            <th scope="col" className="px-4 py-3 text-right font-medium">
                                                Price
                                            </th>
                                            <th scope="col" className="px-4 py-3 text-right font-medium">
                                                Value (₹)
                                            </th>
                                            <th scope="col" className="px-4 py-3 text-right font-medium">
                                                As of
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-hairline">
                                        {holdings.map((h) => (
                                            <tr key={h.id} className="hover:bg-subtle/50">
                                                <td className="px-4 py-3">
                                                    <div className="font-medium leading-snug text-primary">{h.companyName}</div>
                                                    <div className="text-xs text-secondary">{h.isin}</div>
                                                </td>
                                                <td className="px-4 py-3 text-right tabular-nums text-primary">
                                                    {parseFloat(h.quantity).toLocaleString('en-IN')}
                                                </td>
                                                <td className="px-4 py-3 text-right tabular-nums text-primary">
                                                    {parseFloat(h.price).toFixed(2)}
                                                </td>
                                                <td className="px-4 py-3 text-right tabular-nums font-semibold text-primary">
                                                    {parseFloat(h.value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-4 py-3 text-right text-secondary">{h.asOfDate}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            <div className="mt-8 rounded-xl border border-warning-ink/15 bg-warning-surface px-4 py-3 text-sm text-warning-ink">
                <strong className="text-primary">Educational view only.</strong> These are holdings extracted from your demat
                statement. This page does not recommend buying, selling, or holding any stock.
            </div>

            <p className="mt-8 text-center text-xs text-secondary">
                PF Copilot · Educational tool · Not investment advice
            </p>
        </main>
    )
}
