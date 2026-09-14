'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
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
  schemeName: string
  folioNumber: string
  units: string
  nav: string
  marketValue: string
  asOfDate: string
  source: string
}

type UploadState =
  | { status: 'idle' }
  | { status: 'uploading' }
  | { status: 'success'; holdingsCount: number; unmatched: string[]; fromCache?: boolean }
  | { status: 'error'; message: string; details?: unknown }

export default function PortfolioUploadPage() {
  const router = useRouter()
  const [holdings, setHoldings] = useState<Holding[]>([])
  const [loadingHoldings, setLoadingHoldings] = useState(true)
  const [holdingsError, setHoldingsError] = useState(false)
  const [upload, setUpload] = useState<UploadState>({ status: 'idle' })
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const pendingRef = useRef(false)
  const [pendingLabel, setPendingLabel] = useState('Processing CAS statement…')

  useEffect(() => {
    fetchHoldings()
  }, [])

  async function fetchHoldings() {
    setLoadingHoldings(true)
    setHoldingsError(false)
    try {
      const res = await fetch('/api/portfolio/holdings')
      const json = await res.json()
      if (json.ok) {
        setHoldings(json.data.holdings)
      } else {
        setHoldingsError(true)
      }
    } catch {
      setHoldingsError(true)
    } finally {
      setLoadingHoldings(false)
    }
  }

  async function handleFileSelect(file: File) {
    if (pendingRef.current) return
    pendingRef.current = true
    setSelectedFile(file)
    setUpload({ status: 'uploading' })

    setPendingLabel('Processing CAS statement…')

    const form = new FormData()
    form.append('file', file)

    try {
      const sessionRes = await fetch('/api/cas/review-session', { method: 'POST', body: form })
      const sessionJson = await sessionRes.json()
      if (!sessionJson.ok) {
        setUpload({
          status: 'error',
          message: sessionJson.error?.message ?? 'Upload failed.',
          details: sessionJson.error?.details,
        })
        pendingRef.current = false
        return
      }

      const { extraction, thumbnails, confidence, unmatched_schemes, hash } = sessionJson.data

      if (confidence.overallConfidence === 'low') {
        const params = new URLSearchParams({
          extraction: encodeURIComponent(JSON.stringify(extraction)),
          thumbnails: encodeURIComponent(JSON.stringify(thumbnails)),
          confidence: encodeURIComponent(JSON.stringify(confidence)),
          unmatched: encodeURIComponent(JSON.stringify(unmatched_schemes ?? [])),
          hash: encodeURIComponent(hash),
        })
        setPendingLabel('Opening statement review…')
        router.push(`/portfolio/review?${params.toString()}`)
        return
      }

      // High/medium confidence: confirm automatically.
      setPendingLabel('Saving extracted holdings…')
      const confirmRes = await fetch('/api/cas/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: extraction.source,
          as_of_date: extraction.as_of_date,
          total_value_reported: extraction.total_value_reported,
          holdings: extraction.holdings,
          hash,
        }),
      })
      const confirmJson = await confirmRes.json()
      if (confirmJson.ok) {
        setUpload({
          status: 'success',
          holdingsCount: confirmJson.data.holdings_count,
          unmatched: unmatched_schemes ?? [],
          fromCache: false,
        })
        fetchHoldings()
      } else {
        setUpload({
          status: 'error',
          message: confirmJson.error?.message ?? 'Upload failed.',
          details: confirmJson.error?.details,
        })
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

  const totalValue = holdings.reduce((s, h) => s + parseFloat(h.marketValue || '0'), 0)
  const uploadStatus: UploadStatus = upload.status === 'uploading' ? 'uploading' : 'idle'

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 md:py-14">
      <PageHeader
        title="Upload CAS"
        subtitle="Import your NSDL or CDSL Consolidated Account Statement to see your mutual-fund holdings."
      >
        <Link
          href="/portfolio"
          className="inline-flex items-center rounded-lg border border-control bg-surface px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          View returns
        </Link>
      </PageHeader>

      <div className="flex flex-col gap-8">
        <StatementUploadControl
          id="cas-upload"
          label="Upload CAS PDF"
          description="NSDL or CDSL Consolidated Account Statement — PDF only, max 10 MB."
          status={uploadStatus}
          pendingLabel={pendingLabel}
          errorId={upload.status === 'error' ? 'cas-upload-error' : undefined}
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
              {upload.unmatched.length > 0 && (
                <p className="mt-1">
                  {upload.unmatched.length} scheme{upload.unmatched.length !== 1 ? 's' : ''} not found in
                  AMFI master: {upload.unmatched.join(', ')}
                </p>
              )}
              <div className="mt-3">
                <Link
                  href="/portfolio"
                  className="inline-flex items-center rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-forest-contrast transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  View real returns
                </Link>
              </div>
            </StatusMessage></div>
          )}

          {upload.status === 'error' && (
            <StatusMessage tone="error" title="Upload failed" className="mt-4">
              <p id="cas-upload-error">{upload.message}</p>
              {Array.isArray(upload.details) && upload.details.length > 0 && (
                <ul className="mt-2 list-inside list-disc text-sm">
                  {(upload.details as string[]).slice(0, 5).map((d, i) => (
                    <li key={i}>{String(d)}</li>
                  ))}
                </ul>
              )}
            </StatusMessage>
          )}
        </StatementUploadControl>

        <section aria-labelledby="holdings-heading" aria-busy={loadingHoldings}>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 id="holdings-heading" className="font-editorial text-lg text-primary">
              Holdings {loadingHoldings || holdingsError ? '' : `(${holdings.length})`}
            </h2>
            {!loadingHoldings && !holdingsError && totalValue > 0 && (
              <span className="text-sm text-secondary">
                Total:{' '}
                <span className="font-semibold tabular-nums text-primary">
                  ₹{totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
              </span>
            )}
          </div>

          {loadingHoldings ? (
            <LoadingIndicator label="Loading holdings…" />
          ) : holdingsError ? (
            <StatusMessage tone="error" title="Could not load holdings">
              <p>Your holdings could not be loaded.</p>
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
              <p className="text-sm text-secondary">No holdings yet. Upload your CAS PDF above.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
              <div className="overflow-x-auto" role="region" aria-label="Mutual fund holdings table" tabIndex={0}>
                <table className="w-full min-w-[40rem] text-sm">
                  <caption className="sr-only">
                    Mutual fund holdings with units, NAV, value, and statement date.
                  </caption>
                  <thead className="bg-subtle text-xs uppercase tracking-wide text-secondary">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-left font-medium">
                        Scheme
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Units
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        NAV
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
                          <div className="font-medium leading-snug text-primary">{h.schemeName}</div>
                          <div className="text-xs text-secondary">{h.folioNumber}</div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-primary">
                          {parseFloat(h.units).toFixed(4)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-primary">
                          {parseFloat(h.nav).toFixed(4)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-primary">
                          {parseFloat(h.marketValue).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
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

      <p className="mt-10 text-xs text-secondary">
        Educational tool only — not investment advice.
      </p>
    </main>
  )
}
