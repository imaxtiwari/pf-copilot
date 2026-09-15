'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'

type SafetyFlag = {
  id: string
  user_id: string
  message_id: string
  content: string
  label: 'borderline' | 'advice'
  score: number
  reasoning: string | null
  reviewed: boolean
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

type ApiResponse =
  | { ok: true; data: { flags: SafetyFlag[]; pagination: { page: number; pageSize: number; total: number; hasNext: boolean } } }
  | { ok: false; error: { code: string; message: string } }

/**
 * Read-only safety audit of the authenticated user's own unreviewed flags.
 * Ownership and the up-to-100 result limit are enforced by the existing API.
 */
export default function SafetyAuditPage() {
  const [flags, setFlags] = useState<SafetyFlag[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/chat/audit/safety?pageSize=100')
      const data = await res.json() as ApiResponse
      if (!data.ok) {
        setError(data.error.message)
      } else if (!res.ok) {
        setError('Unable to load safety flags.')
      } else {
        setFlags(data.data.flags)
      }
    } catch {
      setError('Network error while loading safety flags.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-8">
      <PageHeader
        title="Safety audit"
        subtitle="A read-only record of your own unreviewed assistant messages flagged as borderline or advice. This view shows up to 100 flags."
      >
        <Link href="/chat/audit" className="inline-flex min-h-11 items-center rounded-lg border border-control bg-surface px-3 text-sm hover:bg-subtle">
          Back to chat audit
        </Link>
      </PageHeader>

      {loading && <div className="mb-4"><LoadingIndicator label="Loading safety flags…" /></div>}
      {error && (
        <StatusMessage tone="error" title="Safety flags unavailable" className="mb-4">
          <p className="text-error [overflow-wrap:anywhere]">{error}</p>
          <button type="button" onClick={() => void load()} className="mt-2 min-h-11 rounded-lg border border-control bg-surface px-3 text-primary hover:bg-subtle">
            Retry safety flags
          </button>
        </StatusMessage>
      )}

      {!loading && !error && flags.length === 0 && (
        <div className="rounded-xl border border-hairline bg-surface p-6">
          <h2 className="text-xl">No flags found.</h2>
          <p className="mt-2">There are no unreviewed safety flags in your record.</p>
        </div>
      )}

      <section aria-label="Your safety flags" aria-busy={loading} className="space-y-4">
        {flags.map((flag) => (
          <article key={flag.id} className="min-w-0 rounded-xl border border-hairline bg-surface p-4 [overflow-wrap:anywhere] md:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className={`rounded px-2 py-1 text-sm font-medium ${flag.label === 'advice' ? 'bg-error text-error' : 'bg-warning text-warning'}`}>
                {flag.label}
              </span>
              <span className="text-sm tabular-nums text-secondary">Score: {flag.score.toFixed(2)}</span>
              <time dateTime={flag.created_at} className="text-sm tabular-nums text-secondary">
                {new Date(flag.created_at).toLocaleString()}
              </time>
            </div>
            <p className="whitespace-pre-wrap text-primary">{flag.content}</p>
            <div className="mt-4 border-t border-hairline pt-4">
              <p className="text-sm font-semibold text-primary">Reasoning</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-secondary">{flag.reasoning || 'No reasoning recorded.'}</p>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="font-semibold">Message ID</dt><dd className="font-mono text-secondary">{flag.message_id}</dd></div>
                <div><dt className="font-semibold">Flag ID</dt><dd className="font-mono text-secondary">{flag.id}</dd></div>
              </dl>
            </div>
          </article>
        ))}
      </section>
    </main>
  )
}
