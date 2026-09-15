'use client'

import { useEffect, useState, Suspense, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { z } from 'zod'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'

type ConfidenceLevel = 'high' | 'medium' | 'low'

type Confidence = {
    source: 'text' | 'vision'
    dateConfidence: ConfidenceLevel
    mathCheckConfidence: ConfidenceLevel
    schemeMatchConfidence: ConfidenceLevel
    overallConfidence: ConfidenceLevel
}

type HoldingDraft = {
    folio_number: string
    scheme_name: string
    units: number
    nav: number
    market_value: number
    scheme_code?: string | null
}

type Extraction = {
    source: 'NSDL' | 'CDSL'
    as_of_date: string
    total_value_reported: number
    holdings: HoldingDraft[]
}

// Validate transport shape only; the confirmation endpoint remains the financial authority.
const levelSchema = z.enum(['high', 'medium', 'low'])
const sessionSchema = z.object({
    extraction: z.object({
        source: z.enum(['NSDL', 'CDSL']),
        as_of_date: z.string(),
        total_value_reported: z.number(),
        holdings: z.array(z.object({
            folio_number: z.string(), scheme_name: z.string(),
            units: z.number(), nav: z.number(), market_value: z.number(),
            scheme_code: z.string().nullable().optional(),
        }).passthrough()),
    }).passthrough(),
    thumbnails: z.array(z.string()),
    confidence: z.object({
        source: z.enum(['text', 'vision']),
        dateConfidence: levelSchema, mathCheckConfidence: levelSchema,
        schemeMatchConfidence: levelSchema, overallConfidence: levelSchema,
    }),
    unmatched: z.array(z.string()),
    hash: z.string().min(1),
})

type ReviewState =
    | { status: 'loading' }
    | { status: 'ready'; extraction: Extraction; thumbnails: string[]; confidence: Confidence; unmatched: string[]; hash: string }
    | { status: 'saved' }
    | { status: 'error'; message: string }

function confidenceBadge(level: ConfidenceLevel) {
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${level === 'high'
                ? 'bg-forest-subtle text-forest'
                : level === 'medium'
                    ? 'bg-warning-surface text-warning-ink'
                    : 'bg-error-surface text-error-ink'
                }`}
        >
            {level}
        </span>
    )
}

export default function ReviewPage() {
    return (
        <Suspense
            fallback={(
                <main className="mx-auto max-w-6xl px-4 py-10 md:py-14">
                    <LoadingIndicator label="Loading review session…" />
                </main>
            )}
        >
            <ReviewPageInner />
        </Suspense>
    )
}

function ReviewPageInner() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [state, setState] = useState<ReviewState>({ status: 'loading' })
    const pendingRef = useRef(false)
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)

    useEffect(() => {
        if (state.status !== 'saved') return
        const timer = setTimeout(() => router.push('/portfolio'), 1500)
        return () => clearTimeout(timer)
    }, [state.status, router])

    useEffect(() => {
        const extractionParam = searchParams.get('extraction')
        const thumbnailsParam = searchParams.get('thumbnails')
        const confidenceParam = searchParams.get('confidence')
        const unmatchedParam = searchParams.get('unmatched')
        const hashParam = searchParams.get('hash')

        if (!extractionParam || !confidenceParam || !hashParam) {
            setState({ status: 'error', message: 'Missing review session data.' })
            return
        }

        try {
            const session = sessionSchema.parse({
                extraction: JSON.parse(decodeURIComponent(extractionParam)),
                thumbnails: thumbnailsParam ? JSON.parse(decodeURIComponent(thumbnailsParam)) : [],
                confidence: JSON.parse(decodeURIComponent(confidenceParam)),
                unmatched: unmatchedParam ? JSON.parse(decodeURIComponent(unmatchedParam)) : [],
                hash: decodeURIComponent(hashParam),
            })
            setState({ status: 'ready', ...session })
            setSaveError(null)
        } catch {
            setState({ status: 'error', message: 'Invalid review session data.' })
        }
    }, [searchParams])

    function updateHolding(index: number, field: keyof HoldingDraft, value: string) {
        if (state.status !== 'ready' || pendingRef.current) return
        const next = { ...state }
        const holdings = [...next.extraction.holdings]
        const holding = { ...holdings[index] }

        if (field === 'scheme_name' || field === 'folio_number' || field === 'scheme_code') {
            holding[field] = value
        } else {
            const num = parseFloat(value)
            holding[field] = isNaN(num) ? 0 : num
        }

        holdings[index] = holding
        next.extraction = { ...next.extraction, holdings }
        setState(next)
    }

    async function handleConfirm() {
        if (state.status !== 'ready' || pendingRef.current) return
        pendingRef.current = true
        setSaving(true)
        setSaveError(null)

        try {
            const res = await fetch('/api/cas/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: state.extraction.source,
                    as_of_date: state.extraction.as_of_date,
                    total_value_reported: state.extraction.total_value_reported,
                    holdings: state.extraction.holdings,
                    hash: state.hash,
                }),
            })
            const json = await res.json()
            if (json.ok) {
                setState({ status: 'saved' })
            } else {
                setSaveError(json.error?.message ?? 'Could not save holdings.')
            }
        } catch {
            setSaveError('Network error. Please try again.')
        } finally {
            pendingRef.current = false
            setSaving(false)
        }
    }

    if (state.status === 'loading') {
        return (
            <main className="mx-auto max-w-6xl px-4 py-10 md:py-14">
                <LoadingIndicator label="Loading review session…" />
            </main>
        )
    }

    if (state.status === 'saved') {
        return (
            <main className="mx-auto max-w-6xl px-4 py-10 md:py-14">
                <div role="status">
                    <StatusMessage tone="success" title="Holdings saved">
                        Redirecting to portfolio…
                    </StatusMessage>
                </div>
            </main>
        )
    }

    if (state.status === 'error') {
        return (
            <main className="mx-auto max-w-6xl px-4 py-10 md:py-14">
                <StatusMessage tone="error" title="Review session unavailable">
                    {state.message}
                </StatusMessage>
                <div className="mt-4">
                    <Link
                        href="/portfolio/upload"
                        className="inline-flex items-center rounded-lg border border-control bg-surface px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                    >
                        Back to upload
                    </Link>
                </div>
            </main>
        )
    }

    const { extraction, thumbnails, confidence, unmatched } = state
    const computedTotal = extraction.holdings.reduce((s, h) => s + h.market_value, 0)
    const totalMismatch =
        extraction.total_value_reported > 0
            ? Math.abs(computedTotal - extraction.total_value_reported) / extraction.total_value_reported > 0.01
            : false

    return (
        <main className="mx-auto max-w-6xl px-4 py-10 md:py-14">
            <PageHeader
                title="Review CAS extraction"
                subtitle="Please verify the extracted holdings before saving. Extraction confidence and calculation warnings are shown below."
            >
                <div className="text-right">
                    <div className="text-xs text-secondary">Overall confidence</div>
                    {confidenceBadge(confidence.overallConfidence)}
                </div>
            </PageHeader>

            <section aria-labelledby="metadata-heading" className="mb-6 rounded-2xl border border-hairline bg-surface p-4 md:p-5">
                <h2 id="metadata-heading" className="sr-only">
                    Statement metadata
                </h2>
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                        <dt className="text-xs uppercase tracking-wide text-secondary">Source</dt>
                        <dd className="mt-0.5 font-medium text-primary">{extraction.source}</dd>
                        <dd className="text-sm text-secondary">Extraction: {confidence.source}</dd>
                    </div>
                    <div>
                        <dt className="text-xs uppercase tracking-wide text-secondary">As of date</dt>
                        <dd className="mt-0.5 font-medium text-primary">{extraction.as_of_date}</dd>
                        {confidence.dateConfidence !== 'high' && (
                            <dd className="mt-1">{confidenceBadge(confidence.dateConfidence)}</dd>
                        )}
                    </div>
                    <div>
                        <dt className="text-xs uppercase tracking-wide text-secondary">Math check</dt>
                        <dd className="mt-1">{confidenceBadge(confidence.mathCheckConfidence)}</dd>
                    </div>
                    <div>
                        <dt className="text-xs uppercase tracking-wide text-secondary">Scheme match</dt>
                        <dd className="mt-1">{confidenceBadge(confidence.schemeMatchConfidence)}</dd>
                    </div>
                </dl>
                {unmatched.length > 0 && (
                    <div className="mt-4 rounded-lg border border-warning-ink/15 bg-warning-surface px-3 py-2 text-sm text-warning-ink">
                        <strong className="text-primary">Unmatched schemes:</strong>{' '}
                        <span className="break-words">{unmatched.join(', ')}</span>
                    </div>
                )}
            </section>

            <div className="mb-6 grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
                <section aria-labelledby="holdings-heading" className="min-w-0" aria-busy={saving}>
                    <h2 id="holdings-heading" className="mb-3 font-editorial text-lg text-primary">
                        Extracted holdings
                    </h2>
                    <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
                        <div className="relative overflow-x-auto" role="region" aria-label="Editable holdings table" tabIndex={0}>
                            <fieldset disabled={saving} className="min-w-0">
                                <legend className="sr-only">Holding edits</legend>
                                <table className="w-full min-w-[44rem] text-sm">
                                    <caption className="sr-only">
                                        Editable extracted holdings with scheme, folio, units, NAV, and value.
                                    </caption>
                                    <thead className="bg-subtle text-xs uppercase tracking-wide text-secondary">
                                        <tr>
                                            <th scope="col" className="px-3 py-3 text-left font-medium md:px-4">
                                                Scheme
                                            </th>
                                            <th scope="col" className="px-3 py-3 text-left font-medium md:px-4">
                                                Folio
                                            </th>
                                            <th scope="col" className="px-3 py-3 text-right font-medium md:px-4">
                                                Units
                                            </th>
                                            <th scope="col" className="px-3 py-3 text-right font-medium md:px-4">
                                                NAV
                                            </th>
                                            <th scope="col" className="px-3 py-3 text-right font-medium md:px-4">
                                                Value (₹)
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-hairline">
                                        {extraction.holdings.map((h, i) => {
                                            const expected = h.units * h.nav
                                            const diff = Math.abs(expected - h.market_value)
                                            const mathLow = diff > 0.5
                                            const rowId = `holding-${i}`
                                            return (
                                                <tr key={i} className={mathLow ? 'bg-error-surface/40' : ''}>
                                                    <td className="px-3 py-2 md:px-4">
                                                        <label htmlFor={`${rowId}-scheme`} className="sr-only">
                                                            Scheme {i + 1}
                                                        </label>
                                                        <input
                                                            id={`${rowId}-scheme`}
                                                            type="text"
                                                            value={h.scheme_name}
                                                            onChange={(e) => updateHolding(i, 'scheme_name', e.target.value)}
                                                            className="w-full min-w-[12rem] rounded-md border border-control bg-canvas px-2 py-1.5 text-sm text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2 md:px-4">
                                                        <label htmlFor={`${rowId}-folio`} className="sr-only">
                                                            Folio {i + 1}
                                                        </label>
                                                        <input
                                                            id={`${rowId}-folio`}
                                                            type="text"
                                                            value={h.folio_number}
                                                            onChange={(e) => updateHolding(i, 'folio_number', e.target.value)}
                                                            className="w-full min-w-[8rem] rounded-md border border-control bg-canvas px-2 py-1.5 text-sm text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2 md:px-4">
                                                        <label htmlFor={`${rowId}-units`} className="sr-only">
                                                            Units {i + 1}
                                                        </label>
                                                        <input
                                                            id={`${rowId}-units`}
                                                            type="number"
                                                            step="0.0001"
                                                            value={h.units}
                                                            onChange={(e) => updateHolding(i, 'units', e.target.value)}
                                                            aria-describedby={mathLow ? `${rowId}-hint` : undefined}
                                                            className="w-28 rounded-md border border-control bg-canvas px-2 py-1.5 text-right text-sm tabular-nums text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2 md:px-4">
                                                        <label htmlFor={`${rowId}-nav`} className="sr-only">
                                                            NAV {i + 1}
                                                        </label>
                                                        <input
                                                            id={`${rowId}-nav`}
                                                            type="number"
                                                            step="0.0001"
                                                            value={h.nav}
                                                            onChange={(e) => updateHolding(i, 'nav', e.target.value)}
                                                            aria-describedby={mathLow ? `${rowId}-hint` : undefined}
                                                            className="w-28 rounded-md border border-control bg-canvas px-2 py-1.5 text-right text-sm tabular-nums text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2 md:px-4">
                                                        <label htmlFor={`${rowId}-value`} className="sr-only">
                                                            Value {i + 1}
                                                        </label>
                                                        <input
                                                            id={`${rowId}-value`}
                                                            type="number"
                                                            step="0.01"
                                                            value={h.market_value}
                                                            onChange={(e) => updateHolding(i, 'market_value', e.target.value)}
                                                            className={`w-32 rounded-md px-2 py-1.5 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-forest/20 ${mathLow
                                                                ? 'border border-error-ink bg-error-surface text-error-ink'
                                                                : 'border border-control bg-canvas text-primary'
                                                                }`}
                                                            aria-describedby={mathLow ? `${rowId}-hint` : undefined}
                                                        />
                                                        {mathLow && (
                                                            <p id={`${rowId}-hint`} className="mt-1 text-right text-xs text-error-ink">
                                                                Expected ~₹{expected.toFixed(2)}
                                                            </p>
                                                        )}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </fieldset>
                        </div>
                        {extraction.holdings.length === 0 && (
                            <StatusMessage tone="warning">No holdings were extracted. Return to upload to select another statement.</StatusMessage>
                        )}
                        <div className="border-t border-hairline bg-subtle px-3 py-3 text-right text-sm md:px-4" aria-live="polite">
                            <span className="text-secondary">Computed total:</span>{' '}
                            <span className="font-semibold tabular-nums text-primary">
                                ₹{computedTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                            {extraction.total_value_reported > 0 && (
                                <span className="ml-3 text-secondary">
                                    Reported:{' '}
                                    <span className="tabular-nums">
                                        ₹{extraction.total_value_reported.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                    </span>
                                </span>
                            )}
                            {totalMismatch && (
                                <p className="mt-1 text-xs text-error-ink">
                                    Computed total differs from reported total by more than 1%.
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                <aside aria-labelledby="thumbnails-heading" className="lg:max-w-[320px]">
                    <h2 id="thumbnails-heading" className="mb-3 font-editorial text-lg text-primary">
                        PDF pages
                    </h2>
                    {thumbnails.length === 0 ? (
                        <p className="text-sm text-secondary">Thumbnails not available.</p>
                    ) : (
                        <div className="space-y-3">
                            {thumbnails.map((src, i) => (
                                <div key={i} className="overflow-hidden rounded-xl border border-hairline">
                                    <img src={src} alt={`Page ${i + 1}`} className="w-full" />
                                    <div className="bg-subtle px-2 py-1 text-center text-xs text-secondary">Page {i + 1}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </aside>
            </div>

            {saveError && (
                <StatusMessage tone="error" title="Could not save holdings" className="mb-4">
                    {saveError} Your edits are retained for another confirmation attempt.
                </StatusMessage>
            )}
            {saving && <LoadingIndicator label="Saving holdings…" />}
            <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                    onClick={handleConfirm}
                    disabled={saving || extraction.holdings.length === 0}
                    className="inline-flex items-center justify-center rounded-lg bg-forest px-6 py-2.5 text-sm font-semibold text-forest-contrast transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                    Confirm & Save
                </button>
                <Link
                    href="/portfolio/upload"
                    className="inline-flex items-center justify-center rounded-lg border border-control bg-surface px-6 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                    Cancel
                </Link>
            </div>

            <p className="mt-10 text-xs text-secondary">Educational tool only — not investment advice.</p>
        </main>
    )
}
