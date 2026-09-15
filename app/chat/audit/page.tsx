'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'

type Citation = {
    chunk_id: string
    factsheet_date: string
    section: string
    chunkText?: string
}

type AuditMessage = {
    id: string
    role: 'user' | 'assistant'
    content: string
    ts: string
    citations: Citation[]
    model_version: string | null
    refusal_reason: string | null
    request_id: string | null
}

const PAGE_SIZE = 25

const refusalLabels: Record<string, string> = {
    no_factsheet_data: 'No factsheet data available for this query.',
    unknown_scheme_code: 'Unknown scheme code — could not resolve fund.',
    contract_violation: 'Model output violated the safety contract.',
    no_retrieval_result: 'No relevant factsheet chunks were retrieved.',
}

function formatDate(iso: string) {
    const d = new Date(iso)
    return d.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
    })
}

export default function ChatAuditPage() {
    const [messages, setMessages] = useState<AuditMessage[]>([])
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [hasNext, setHasNext] = useState(false)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [expanded, setExpanded] = useState<Record<string, boolean>>({})
    const [chunkCache, setChunkCache] = useState<Record<string, Citation>>({})
    const [chunkLoading, setChunkLoading] = useState<Record<string, boolean>>({})
    const [chunkErrors, setChunkErrors] = useState<Record<string, string | null>>({})
    const pendingChunks = useRef(new Set<string>())
    const [requestedPage, setRequestedPage] = useState(1)

    const load = useCallback(async (p: number) => {
        setRequestedPage(p)
        setLoading(true)
        setError(null)
        try {
            const res = await fetch(`/api/chat/audit?page=${p}&pageSize=${PAGE_SIZE}`)
            const json = (await res.json()) as {
                ok: boolean
                data?: { messages: AuditMessage[]; pagination: { total: number; hasNext: boolean } }
                error?: { message: string }
            }
            if (res.ok && json.ok && json.data) {
                setPage(p)
                setMessages(json.data.messages)
                setTotal(json.data.pagination.total)
                setHasNext(json.data.pagination.hasNext)
            } else {
                setError(json.error?.message ?? 'Failed to load audit log.')
            }
        } catch {
            setError('Network error while loading audit log.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void load(1)
    }, [load])

    async function fetchChunkText(chunkId: string) {
        if (chunkCache[chunkId]?.chunkText !== undefined || pendingChunks.current.has(chunkId)) return
        pendingChunks.current.add(chunkId)
        setChunkLoading((prev) => ({ ...prev, [chunkId]: true }))
        setChunkErrors((prev) => ({ ...prev, [chunkId]: null }))
        try {
            const res = await fetch(`/api/chat/audit/chunk?id=${encodeURIComponent(chunkId)}`)
            const json = (await res.json()) as { ok: boolean; data?: { chunkText: string }; error?: { message: string } }
            if (res.ok && json.ok && typeof json.data?.chunkText === 'string') {
                const chunkText = json.data.chunkText
                setChunkCache((prev) => ({
                    ...prev,
                    [chunkId]: { chunk_id: chunkId, factsheet_date: '', section: '', chunkText },
                }))
            } else {
                setChunkErrors((prev) => ({ ...prev, [chunkId]: json.error?.message ?? 'Unable to load citation text.' }))
            }
        } catch {
            setChunkErrors((prev) => ({ ...prev, [chunkId]: 'Network error while loading citation text.' }))
        } finally {
            pendingChunks.current.delete(chunkId)
            setChunkLoading((prev) => ({ ...prev, [chunkId]: false }))
        }
    }

    function toggleExpanded(id: string) {
        setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
    }

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

    return (
        <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-8">
            <PageHeader
                title="Chat audit"
                subtitle="Your conversation record: citations, model versions, and refusal reasons, preserved as recorded."
            >
                <nav aria-label="Audit navigation" className="flex flex-wrap gap-3">
                    <Link href="/chat" className="inline-flex min-h-11 items-center rounded-lg border border-control bg-surface px-3 text-sm hover:bg-subtle">
                        Back to chat
                    </Link>
                    <Link href="/chat/audit/safety" className="inline-flex min-h-11 items-center px-1 text-sm underline">
                        Safety audit
                    </Link>
                </nav>
            </PageHeader>

            {loading && <div className="mb-4"><LoadingIndicator label={`Loading audit history, page ${requestedPage}…`} /></div>}
            {error && (
                <StatusMessage tone="error" title="Audit history unavailable" className="mb-4">
                    <p className="text-error [overflow-wrap:anywhere]">{error}</p>
                    {messages.length > 0 && <p>Still showing page {page}; the requested page did not load.</p>}
                    <button type="button" onClick={() => void load(requestedPage)} className="mt-2 min-h-11 rounded-lg border border-control bg-surface px-3 text-sm text-primary hover:bg-subtle">
                        Retry audit history
                    </button>
                </StatusMessage>
            )}

            {!loading && !error && messages.length === 0 && (
                <div className="rounded-xl border border-hairline bg-surface p-6">
                    <h2 className="text-xl">No messages found.</h2>
                    <p className="mt-2">Conversations appear here with their available source records.</p>
                    <Link href="/chat" className="mt-3 inline-flex min-h-11 items-center text-sm underline">Start a conversation</Link>
                </div>
            )}

            <section aria-label="Audited messages" aria-busy={loading} className="space-y-4">
                {messages.map((msg) => {
                    const isUser = msg.role === 'user'
                    const expandedId = `trace-${msg.id}`
                    const isExpanded = !!expanded[expandedId]
                    const hasMeta = msg.citations.length > 0 || msg.refusal_reason || msg.model_version || msg.request_id

                    return (
                        <article key={msg.id} className="min-w-0 rounded-xl border border-hairline bg-surface p-4 md:p-6">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <span className={`rounded px-2 py-1 text-xs font-semibold uppercase tracking-wide ${isUser ? 'bg-forest-subtle text-forest' : 'bg-subtle text-secondary'}`}>
                                    {isUser ? 'You' : 'Assistant'}
                                </span>
                                <time dateTime={msg.ts} className="text-sm tabular-nums text-secondary">{formatDate(msg.ts)}</time>
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed text-primary [overflow-wrap:anywhere]">{msg.content}</p>

                            {!isUser && msg.refusal_reason && (
                                <div className="mt-4 rounded-lg border border-hairline bg-warning px-3 py-2 text-sm text-warning [overflow-wrap:anywhere]">
                                    <span className="font-semibold">Refused:</span>{' '}
                                    {refusalLabels[msg.refusal_reason] ?? msg.refusal_reason}
                                </div>
                            )}

                            {!isUser && hasMeta && (
                                <div className="mt-4 border-t border-hairline pt-2">
                                    <button type="button" aria-expanded={isExpanded} aria-controls={expandedId} onClick={() => toggleExpanded(expandedId)} className="min-h-11 text-sm font-medium text-forest underline">
                                        {isExpanded ? 'Hide trace' : 'Show trace'}
                                    </button>
                                    <div id={expandedId} hidden={!isExpanded} className="space-y-4 rounded-lg bg-subtle p-3 text-sm [overflow-wrap:anywhere] md:p-4">
                                        <dl className="space-y-2">
                                            <div><dt className="font-semibold">Message ID</dt><dd className="font-mono">{msg.id}</dd></div>
                                            {msg.model_version && <div><dt className="font-semibold">Model</dt><dd>{msg.model_version}</dd></div>}
                                            {msg.request_id && <div><dt className="font-semibold">Request ID</dt><dd className="font-mono">{msg.request_id}</dd></div>}
                                            {msg.refusal_reason && <div><dt className="font-semibold">Refusal reason</dt><dd className="font-mono">{msg.refusal_reason}</dd></div>}
                                        </dl>
                                        {msg.citations.length > 0 && (
                                            <div>
                                                <p className="mb-2 font-semibold text-primary">Citations</p>
                                                <ul className="space-y-3">
                                                    {msg.citations.map((c, idx) => {
                                                        const citationId = `citation-${msg.id}-${idx}`
                                                        const isOpen = !!expanded[citationId]
                                                        return (
                                                            <li key={`${c.chunk_id}-${idx}`} className="min-w-0 border-t border-hairline pt-2">
                                                                <button
                                                                    type="button"
                                                                    aria-expanded={isOpen}
                                                                    aria-controls={citationId}
                                                                    onClick={() => {
                                                                        toggleExpanded(citationId)
                                                                        if (!isOpen) void fetchChunkText(c.chunk_id)
                                                                    }}
                                                                    className="min-h-11 max-w-full text-left font-mono text-forest underline [overflow-wrap:anywhere]"
                                                                >
                                                                    {c.chunk_id}
                                                                </button>
                                                                <p className="text-secondary">{c.section} · {c.factsheet_date}</p>
                                                                <div id={citationId} hidden={!isOpen} className="mt-2">
                                                                    {chunkLoading[c.chunk_id] && <LoadingIndicator label="Loading citation text…" size="sm" />}
                                                                    {chunkErrors[c.chunk_id] && (
                                                                        <StatusMessage tone="error" title="Citation text unavailable">
                                                                            <p className="text-error">{chunkErrors[c.chunk_id]}</p>
                                                                            <button type="button" onClick={() => void fetchChunkText(c.chunk_id)} className="mt-2 min-h-11 rounded-lg border border-control bg-surface px-3 text-primary hover:bg-subtle">Retry citation text</button>
                                                                        </StatusMessage>
                                                                    )}
                                                                    {chunkCache[c.chunk_id]?.chunkText !== undefined && (
                                                                        <div className="whitespace-pre-wrap rounded-lg border border-hairline bg-surface p-3 text-primary">
                                                                            {chunkCache[c.chunk_id].chunkText || 'No text is available in this citation.'}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </li>
                                                        )
                                                    })}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </article>
                    )
                })}
            </section>

            {(messages.length > 0 || page > 1) && (
                <nav aria-label="Audit pagination" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                    <button type="button" onClick={() => void load(page - 1)} disabled={page <= 1 || loading} className="min-h-11 rounded-lg border border-control bg-surface px-3 text-sm text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                    <span role="status" className="text-sm tabular-nums text-secondary">Page {page} of {totalPages} · {total} messages</span>
                    <button type="button" onClick={() => void load(page + 1)} disabled={!hasNext || loading} className="min-h-11 rounded-lg border border-control bg-surface px-3 text-sm text-primary hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                </nav>
            )}
        </main>
    )
}
