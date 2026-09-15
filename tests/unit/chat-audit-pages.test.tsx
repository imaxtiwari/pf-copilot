import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatAuditPage from '@/app/chat/audit/page'
import SafetyAuditPage from '@/app/chat/audit/safety/page'
import { AuditTable } from '@/components/audit-table'

const fetchMock = vi.fn<typeof fetch>()
const timestamp = '2026-08-12T10:30:00.000Z'
const chunkId = 'synthetic/chunk?section=returns&source=' + 'a'.repeat(90)
const requestId = 'request-' + 'r'.repeat(100)
const assistant = {
    id: 'assistant-1', role: 'assistant', content: 'Recorded answer.\nस्रोत का विवरण।', ts: timestamp,
    citations: [{ chunk_id: chunkId, section: 'Returns', factsheet_date: '2026-08-01' }],
    model_version: 'model-version-recorded', refusal_reason: 'contract_violation', request_id: requestId,
}
const userMessage = {
    id: 'user-1', role: 'user', content: 'Explain this source.', ts: timestamp,
    citations: [], model_version: null, refusal_reason: null, request_id: null,
}

function response(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}

function history(messages = [userMessage, assistant], total = messages.length, hasNext = false) {
    return response({ ok: true, data: { messages, pagination: { page: 1, pageSize: 25, total, hasNext } } })
}

function deferred<T>() {
    let resolve!: (value: T) => void
    const promise = new Promise<T>((res) => { resolve = res })
    return { promise, resolve }
}

beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

const flag = {
    id: 'flag-' + 'f'.repeat(100), user_id: 'own-user', message_id: 'message-' + 'm'.repeat(100),
    content: 'Exact flagged message.\nदर्ज संदेश।', label: 'advice', score: 0.876,
    reasoning: 'Recorded classifier reasoning.\nFull second line.', reviewed: false,
    reviewed_by: null, reviewed_at: null, created_at: timestamp,
}

function safety(flags = [flag]) {
    return response({ ok: true, data: { flags, pagination: { page: 1, pageSize: 100, total: flags.length, hasNext: false } } })
}

describe('Dormant audit table', () => {
    it('preserves the optional run URL, log envelope and full metadata in a keyboard-scrollable table', async () => {
        const user = userEvent.setup()
        const payloadHash = 'hash-' + 'h'.repeat(140)
        fetchMock.mockResolvedValueOnce(response({
            logs: [{
                log_id: 'log-1', timestamp, agent_id: 'ORACLE', action_type: 'ORACLE_CROSS_RUN_ANOMALY',
                visualMessage: 'Recorded cross-run anomaly', oracle_confidence: 81.125, payload_hash: payloadHash,
            }, {
                log_id: 'log-2', timestamp, agent_id: 'SOMA', action_type: 'SOURCE_CHECK', payload_hash: 'second-hash',
            }]
        }))
        render(<AuditTable pipelineRunId="synthetic-run" />)
        expect(screen.getByRole('status')).toHaveTextContent('Loading audit trail')
        const table = await screen.findByRole('table', { name: /Audit trail — recorded agent actions/ })
        const region = screen.getByRole('region', { name: 'Audit trail table' })
        expect(region).toHaveAttribute('tabindex', '0')
        await user.tab()
        expect(region).toHaveFocus()
        expect(within(table).getAllByRole('columnheader')).toHaveLength(5)
        expect(within(table).getByRole('rowheader', { name: 'ORACLE' })).toBeVisible()
        expect(within(table).getByText('Recorded cross-run anomaly')).toBeVisible()
        expect(within(table).getByText('81.125')).toBeVisible()
        expect(within(table).getByText('—')).toBeVisible()
        expect(within(table).getByText(payloadHash)).toBeVisible()
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/audit?pipeline_run_id=synthetic-run')
    })

    it('preserves the default URL and distinguishes unavailable logs from an empty result', async () => {
        fetchMock.mockResolvedValueOnce(response({ ok: false }, 404))
        const { unmount } = render(<AuditTable />)
        expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load the audit trail.')
        expect(screen.queryByText('No audit logs found.')).not.toBeInTheDocument()
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/audit')
        unmount()
        fetchMock.mockResolvedValueOnce(response({ logs: [] }))
        render(<AuditTable />)
        expect(await screen.findByText('No audit logs found.')).toBeVisible()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
})

describe('Safety audit', () => {
    it('loads only the existing user-scoped up-to-100 read and renders complete flags without actions', async () => {
        const pending = deferred<Response>()
        fetchMock.mockReturnValueOnce(pending.promise)
        const { container } = render(<SafetyAuditPage />)
        expect(screen.getByRole('status')).toHaveTextContent('Loading safety flags')
        expect(screen.getByRole('region', { name: 'Your safety flags' })).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByText(/read-only record of your own/)).toHaveTextContent('up to 100 flags')
        expect(screen.queryByText('No flags found.')).not.toBeInTheDocument()
        await act(async () => pending.resolve(safety([flag, { ...flag, id: 'borderline-flag', content: 'Borderline content', label: 'borderline', score: 0, reasoning: '' }])))
        expect(await screen.findByText('advice')).toBeVisible()
        expect(screen.getByText('borderline')).toBeVisible()
        expect(screen.getByText('Score: 0.88')).toBeVisible()
        expect(screen.getByText('Score: 0.00')).toBeVisible()
        expect(screen.getByText(/Exact flagged message/).textContent).toBe(flag.content)
        expect(screen.getByText(/Recorded classifier reasoning/).textContent).toBe(flag.reasoning)
        expect(screen.getByText('No reasoning recorded.')).toBeVisible()
        expect(screen.getByText(flag.id)).toBeVisible()
        expect(screen.getAllByText(flag.message_id)).toHaveLength(2)
        expect(container.querySelector('time')).toHaveAttribute('datetime', timestamp)
        expect(screen.getByRole('link', { name: 'Back to chat audit' })).toHaveAttribute('href', '/chat/audit')
        expect(screen.queryByRole('button')).not.toBeInTheDocument()
        expect(screen.getAllByRole('main')).toHaveLength(1)
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/chat/audit/safety?pageSize=100')
    })

    it.each(['envelope', 'network', 'http'] as const)('distinguishes %s failure from empty and retries safely', async (failure) => {
        const user = userEvent.setup()
        if (failure === 'network') fetchMock.mockRejectedValueOnce(new Error('offline'))
        else if (failure === 'http') fetchMock.mockResolvedValueOnce(response({ ok: true, data: { flags: [] } }, 500))
        else fetchMock.mockResolvedValueOnce(response({ ok: false, error: { message: 'Safety unavailable' } }, 503))
        fetchMock.mockResolvedValueOnce(safety([]))
        render(<SafetyAuditPage />)
        expect(await screen.findByRole('alert')).toHaveTextContent('Safety flags unavailable')
        expect(screen.queryByText('No flags found.')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Retry safety flags' }))
        expect(await screen.findByText('No flags found.')).toBeVisible()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(fetchMock).toHaveBeenLastCalledWith('/api/chat/audit/safety?pageSize=100')
    })
})

describe('Chat audit', () => {
    it('distinguishes loading and empty history, retaining navigation', async () => {
        const pending = deferred<Response>()
        fetchMock.mockReturnValueOnce(pending.promise)
        render(<ChatAuditPage />)
        expect(screen.getByRole('status')).toHaveTextContent('Loading audit history, page 1')
        expect(screen.getByRole('region', { name: 'Audited messages' })).toHaveAttribute('aria-busy', 'true')
        expect(screen.queryByText('No messages found.')).not.toBeInTheDocument()
        await act(async () => pending.resolve(history([])))
        expect(await screen.findByText('No messages found.')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Back to chat' })).toHaveAttribute('href', '/chat')
        expect(screen.getByRole('link', { name: 'Safety audit' })).toHaveAttribute('href', '/chat/audit/safety')
        expect(screen.getByRole('link', { name: 'Start a conversation' })).toHaveAttribute('href', '/chat')
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/chat/audit?page=1&pageSize=25')
    })

    it('preserves messages and provenance behind keyboard-accessible traces', async () => {
        const user = userEvent.setup()
        fetchMock.mockResolvedValueOnce(history())
        const { container } = render(<ChatAuditPage />)
        const trace = await screen.findByRole('button', { name: 'Show trace' })
        expect(screen.getByText('Explain this source.')).toBeInTheDocument()
        expect(screen.getByText(/Recorded answer/).textContent).toBe(assistant.content)
        expect(container.querySelector('time')).toHaveAttribute('datetime', timestamp)
        expect(screen.getByText('Model output violated the safety contract.')).toBeInTheDocument()
        expect(trace).toHaveAttribute('aria-expanded', 'false')
        expect(document.getElementById(trace.getAttribute('aria-controls')!)).not.toBeVisible()
        expect(screen.queryByRole('button', { name: chunkId })).not.toBeInTheDocument()
        trace.focus()
        await user.keyboard('{Enter}')
        expect(screen.getByRole('button', { name: 'Hide trace' })).toHaveAttribute('aria-expanded', 'true')
        expect(screen.getByText(requestId)).toBeVisible()
        expect(screen.getByText(assistant.model_version)).toBeVisible()
        expect(screen.getByText(assistant.refusal_reason)).toBeVisible()
        expect(screen.getByText('assistant-1')).toBeVisible()
        expect(screen.getByText('Returns · 2026-08-01')).toBeVisible()
        expect(fetchMock).toHaveBeenCalledTimes(1)
        await user.keyboard(' ')
        expect(screen.queryByRole('button', { name: chunkId })).not.toBeInTheDocument()
    })

    it.each(['envelope', 'network', 'http'] as const)('recovers %s citation failures and caches only successful text', async (failure) => {
        const user = userEvent.setup()
        const chunk = deferred<Response>()
        fetchMock.mockResolvedValueOnce(history()).mockReturnValueOnce(chunk.promise)
        render(<ChatAuditPage />)
        await user.click(await screen.findByRole('button', { name: 'Show trace' }))
        await user.click(screen.getByRole('button', { name: chunkId }))
        expect(within(screen.getByRole('region', { name: 'Audited messages' })).getByRole('status')).toHaveTextContent('Loading citation text…')
        expect(screen.getByText('Loading citation text…')).toBeVisible()
        expect(fetchMock).toHaveBeenLastCalledWith(`/api/chat/audit/chunk?id=${encodeURIComponent(chunkId)}`)
        await act(async () => chunk.resolve(response({ ok: false, error: { message: 'Chunk temporarily unavailable' } }, 503)))
        expect(await screen.findByRole('alert')).toHaveTextContent('Chunk temporarily unavailable')
        if (failure === 'network') fetchMock.mockRejectedValueOnce(new Error('offline'))
        else if (failure === 'http') fetchMock.mockResolvedValueOnce(response({ ok: true, data: { chunkText: 'Do not cache HTTP errors' } }, 500))
        else fetchMock.mockResolvedValueOnce(response({ ok: false, error: { message: 'Still unavailable' } }))
        await user.click(screen.getByRole('button', { name: 'Retry citation text' }))
        expect(await screen.findByRole('alert')).toBeVisible()
        expect(screen.queryByText('Do not cache HTTP errors')).not.toBeInTheDocument()
        fetchMock.mockResolvedValueOnce(response({ ok: true, data: { chunkText: 'Exact source text.\nSecond source line.' } }))
        await user.click(screen.getByRole('button', { name: 'Retry citation text' }))
        expect((await screen.findByText(/Exact source text/)).textContent).toBe('Exact source text.\nSecond source line.')
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: chunkId }))
        expect(screen.getByText(/Exact source text/)).not.toBeVisible()
        await user.click(screen.getByRole('button', { name: chunkId }))
        expect(screen.getByText(/Exact source text/)).toBeVisible()
        expect(fetchMock).toHaveBeenCalledTimes(4)
    })

    it('deduplicates pending citation requests and caches empty source text', async () => {
        const user = userEvent.setup()
        const chunk = deferred<Response>()
        fetchMock.mockResolvedValueOnce(history()).mockReturnValueOnce(chunk.promise)
        render(<ChatAuditPage />)
        await user.click(await screen.findByRole('button', { name: 'Show trace' }))
        const citation = screen.getByRole('button', { name: chunkId })
        await user.click(citation)
        await user.click(citation)
        await user.click(citation)
        expect(fetchMock).toHaveBeenCalledTimes(2)
        await act(async () => chunk.resolve(response({ ok: true, data: { chunkText: '' } })))
        expect(await screen.findByText('No text is available in this citation.')).toBeVisible()
        await user.click(citation)
        await user.click(citation)
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('keeps 25-row paging and retries failed pages without mislabeling retained history', async () => {
        const user = userEvent.setup()
        const pending = deferred<Response>()
        fetchMock.mockResolvedValueOnce(history([userMessage], 26, true)).mockReturnValueOnce(pending.promise)
        render(<ChatAuditPage />)
        const next = await screen.findByRole('button', { name: 'Next' })
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
        await user.click(next)
        expect(next).toBeDisabled()
        expect(screen.getByText('Loading audit history, page 2…')).toBeVisible()
        expect(fetchMock).toHaveBeenLastCalledWith('/api/chat/audit?page=2&pageSize=25')
        await act(async () => pending.resolve(response({ ok: false, error: { message: 'Page unavailable' } }, 500)))
        expect(await screen.findByRole('alert')).toHaveTextContent('Still showing page 1')
        expect(screen.getByText('Page 1 of 2 · 26 messages')).toBeVisible()
        expect(screen.getByText(userMessage.content)).toBeVisible()
        fetchMock.mockResolvedValueOnce(history([assistant], 26, false))
        await user.click(screen.getByRole('button', { name: 'Retry audit history' }))
        expect(await screen.findByText('Page 2 of 2 · 26 messages')).toBeVisible()
        expect(fetchMock).toHaveBeenLastCalledWith('/api/chat/audit?page=2&pageSize=25')
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
        fetchMock.mockResolvedValueOnce(history([userMessage], 26, true))
        await user.click(screen.getByRole('button', { name: 'Previous' }))
        expect(await screen.findByText('Page 1 of 2 · 26 messages')).toBeVisible()
        expect(fetchMock).toHaveBeenLastCalledWith('/api/chat/audit?page=1&pageSize=25')
    })

    it('does not disguise history failure as empty, and retries the same read', async () => {
        const user = userEvent.setup()
        fetchMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(history([]))
        render(<ChatAuditPage />)
        expect(await screen.findByRole('alert')).toHaveTextContent('Network error while loading audit log.')
        expect(screen.queryByText('No messages found.')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Retry audit history' }))
        expect(await screen.findByText('No messages found.')).toBeVisible()
        expect(fetchMock).toHaveBeenLastCalledWith('/api/chat/audit?page=1&pageSize=25')
    })
})
