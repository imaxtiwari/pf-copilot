import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatPage from '@/app/chat/page'
import { subscribeToChatStream, type ChatStreamCallbacks, type ChatStreamData } from '@/lib/sse-client'

vi.mock('@/lib/sse-client', () => ({ subscribeToChatStream: vi.fn() }))
const subscribe = vi.mocked(subscribeToChatStream)
const fetchMock = vi.fn()
let callbacks: ChatStreamCallbacks
let close = vi.fn<() => void>()
const result: ChatStreamData = {
    assistant_message: 'A grounded explanation.', tool_traces: [], citations: [],
    model_version: 'test', refusal_reason: null, request_id: 'request-1',
}
const history = (messages: unknown[] = []) => ({ ok: true, json: async () => ({ ok: true, data: { messages } }) })

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset().mockResolvedValue(history())
    subscribe.mockReset()
    close = vi.fn()
    subscribe.mockImplementation((_url, _body, handlers) => { callbacks = handlers; return close })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

async function ready() {
    const view = render(<ChatPage />)
    await screen.findByRole('heading', { name: 'Ask me about your portfolio' })
    return view
}
async function send(text = 'Explain my portfolio') {
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: 'Your question' }), text)
    await user.click(screen.getByRole('button', { name: 'Send' }))
    return user
}

describe('Chat interactions', () => {
    it('distinguishes history loading, failures and empty history with a read-only retry', async () => {
        let resolve!: (value: unknown) => void
        fetchMock.mockReturnValueOnce(new Promise((done) => { resolve = done }))
        render(<ChatPage />)
        expect(screen.getByText('Loading conversation…')).toBeVisible()
        expect(screen.queryByText('Ask me about your portfolio')).not.toBeInTheDocument()
        const user = userEvent.setup()
        await user.type(screen.getByRole('textbox'), 'Retained draft')
        expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
        await act(async () => resolve({ ok: false, json: async () => ({ ok: false, error: { message: 'private-db-host' } }) }))
        expect(screen.getByRole('alert')).toHaveTextContent('Conversation history is unavailable')
        expect(screen.queryByText(/private-db-host/)).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Retry history' }))
        await screen.findByText('Ask me about your portfolio')
        expect(screen.getByRole('textbox')).toHaveValue('Retained draft')
        expect(subscribe).not.toHaveBeenCalled()
        expect(fetchMock).toHaveBeenCalledTimes(2)
        expect(fetchMock.mock.calls.every(([url]) => url === '/api/chat')).toBe(true)
    })

    it('exposes history network rejection rather than an empty conversation', async () => {
        fetchMock.mockRejectedValueOnce(new Error('technical detail'))
        render(<ChatPage />)
        expect(await screen.findByRole('alert')).toHaveTextContent('history is unavailable')
        expect(screen.queryByText('Ask me about your portfolio')).not.toBeInTheDocument()
    })

    it('preserves language payloads, multiline Enter behavior and composition guards', async () => {
        await ready()
        const user = userEvent.setup()
        const input = screen.getByRole('textbox', { name: 'Your question' })
        expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.change(input, { target: { value: 'मेरे portfolio' } })
        expect(screen.getByRole('button', { name: 'Hindi-English' })).toHaveAttribute('aria-pressed', 'true')
        fireEvent.compositionStart(input)
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.compositionEnd(input)
        fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
        fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
        expect(subscribe).not.toHaveBeenCalled()
        await user.click(input)
        await user.keyboard('{Shift>}{Enter}{/Shift}details')
        expect(input).toHaveValue('मेरे portfolio\ndetails')
        await user.click(screen.getByRole('button', { name: 'English' }))
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.keyDown(input, { key: 'Enter' })
        expect(subscribe).toHaveBeenCalledTimes(1)
        expect(subscribe.mock.calls[0].slice(0, 2)).toEqual(['/api/chat/stream', { message: 'मेरे portfolio\ndetails', language: 'en' }])
        expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
        expect(input).toHaveAttribute('readonly')
        expect(screen.getByText('Waiting for the response…')).toBeVisible()
    })

    it('shows only observed agent activity and preserves completed observations on transport failure', async () => {
        await ready()
        const user = await send()
        await user.click(screen.getByRole('button', { name: 'Show AI workspace' }))
        expect(screen.getByText('Awaiting activity')).toBeVisible()
        expect(screen.queryByRole('button', { name: 'Portfolio Analyst card, Working' })).not.toBeInTheDocument()
        const base = { agent: 'Portfolio Analyst' as const, timestamp: new Date('2026-01-01') }
        await act(async () => {
            callbacks.onEvent?.({ ...base, id: 'start', type: 'agent_started', task: 'Reading holdings' })
            callbacks.onEvent?.({ ...base, id: 'finding', type: 'finding_created', finding: 'Three holdings observed', evidence: [{ label: 'Holdings', value: '3' }] })
            callbacks.onEvent?.({ ...base, id: 'done', type: 'agent_completed', summary: 'Holdings read' })
            callbacks.onEvent?.({ ...base, id: 'done', type: 'agent_completed', summary: 'Holdings read' })
        })
        const observed = screen.getByRole('button', { name: 'Portfolio Analyst card, Complete' })
        expect(observed).toBeVisible()
        await act(async () => callbacks.onError?.({ code: 'NETWORK_ERROR', message: 'secret internal service' }))
        expect(screen.getByRole('button', { name: 'Portfolio Analyst card, Complete' })).toBeVisible()
        expect(screen.getByLabelText('Copilot status: Connection interrupted')).toBeVisible()
        expect(screen.queryByText(/secret internal/)).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Close AI workspace' }))
        expect(screen.getByRole('alert')).toHaveTextContent('may already have been saved')
        expect(screen.getByRole('alert')).toHaveTextContent('Nothing will be resent automatically')
        expect(screen.getByRole('textbox')).toHaveValue('Explain my portfolio')
        expect(close).toHaveBeenCalledTimes(1)
        expect(subscribe).toHaveBeenCalledTimes(1)
        expect(within(screen.getByRole('region', { name: 'Conversation' })).queryByText('A grounded explanation.')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Send' }))
        expect(subscribe).toHaveBeenCalledTimes(2)
    })

    it('retains the exact failed draft on synchronous subscription failure without fake completion', async () => {
        subscribe.mockImplementationOnce(() => { throw new Error('internal') })
        await ready()
        fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Explain\nthis  ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Send' }))
        expect(screen.getByRole('textbox')).toHaveValue('  Explain\nthis  ')
        expect(screen.getByRole('alert')).toHaveTextContent('interrupted')
        expect(screen.queryByLabelText('Copilot status: Complete')).not.toBeInTheDocument()
    })

    it('renders final refusal and full citation metadata without changing focus or fabricating token streaming', async () => {
        await ready()
        const user = await send()
        const link = screen.getByRole('link', { name: 'Audit log' })
        link.focus()
        expect(screen.queryByText('A grounded explanation.')).not.toBeInTheDocument()
        await act(async () => callbacks.onComplete?.({
            ...result,
            assistant_message: 'I cannot provide an ungrounded numeric answer.', refusal_reason: 'no_grounding',
            citations: [{ chunk_id: 'full-source-identifier', section: 'Portfolio composition and expense ratio', factsheet_date: '2020-01-02' }],
        }))
        expect(link).toHaveFocus()
        expect(screen.getByText('I cannot provide an ungrounded numeric answer.')).toBeVisible()
        expect(screen.getByText('full-source-identifier')).toBeVisible()
        expect(screen.getByText('Portfolio composition and expense ratio')).toBeVisible()
        expect(screen.getByText('2020-01-02')).toHaveAttribute('datetime', '2020-01-02')
        expect(screen.getByText(/Some cited factsheets are older than 7 days/)).toBeVisible()
        expect(screen.getByText(/Educational only · Not financial advice/)).toBeVisible()
        expect(close).toHaveBeenCalledTimes(1)
        await user.click(screen.getByRole('textbox'))
        expect(screen.getByRole('textbox')).toHaveValue('')
    })

    it('does not hijack history scrolling and offers a latest-content action', async () => {
        await ready()
        const thread = screen.getByRole('region', { name: 'Conversation' })
        Object.defineProperties(thread, { scrollHeight: { configurable: true, value: 2000 }, clientHeight: { configurable: true, value: 400 } })
        thread.scrollTop = 100
        fireEvent.scroll(thread)
        await send()
        expect(thread.scrollTop).toBe(100)
        await act(async () => callbacks.onComplete?.(result))
        expect(thread.scrollTop).toBe(100)
        fireEvent.click(screen.getByRole('button', { name: /Jump to latest/ }))
        expect(thread.scrollTop).toBe(2000)
        expect(screen.queryByRole('button', { name: /Jump to latest/ })).not.toBeInTheDocument()
    })

    it('follows the end without smooth motion when already near it', async () => {
        await ready()
        const thread = screen.getByRole('region', { name: 'Conversation' })
        Object.defineProperties(thread, { scrollHeight: { configurable: true, value: 2000 }, clientHeight: { configurable: true, value: 400 } })
        thread.scrollTop = 1550
        fireEvent.scroll(thread)
        await send()
        expect(thread.scrollTop).toBe(2000)
        expect(screen.queryByRole('button', { name: /Jump to latest/ })).not.toBeInTheDocument()
    })

    it('closes the active stream and aborts history on unmount; ignores stale callbacks', async () => {
        const view = await ready()
        await send()
        const oldCallbacks = callbacks
        const signal = fetchMock.mock.calls[0][1].signal as AbortSignal
        view.unmount()
        expect(close).toHaveBeenCalledTimes(1)
        expect(signal.aborted).toBe(true)
        await act(async () => oldCallbacks.onComplete?.(result))
        expect(screen.queryByText(result.assistant_message)).not.toBeInTheDocument()
    })

    it('ignores duplicate terminal events and callbacks from an older request', async () => {
        await ready()
        await send()
        const old = callbacks
        await act(async () => { old.onComplete?.(result); old.onComplete?.(result); old.onError?.({ code: 'late', message: 'late' }) })
        expect(screen.getAllByText(result.assistant_message)).toHaveLength(1)
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        await send('A second question')
        await act(async () => old.onComplete?.({ ...result, assistant_message: 'Stale response' }))
        expect(screen.queryByText('Stale response')).not.toBeInTheDocument()
        await waitFor(() => expect(screen.getByText('Waiting for the response…')).toBeVisible())
    })

    it('shows selection actions when assistant text is highlighted and populates a follow-up prompt', async () => {
        const user = userEvent.setup()
        await ready()
        await send()
        await act(async () => callbacks.onComplete?.({ ...result, assistant_message: 'You hold three funds.' }))
        const assistantContent = screen.getByText('You hold three funds.')
        await user.tripleClick(assistantContent)
        document.dispatchEvent(new Event('selectionchange'))

        expect(screen.getByRole('button', { name: /^explain$/i })).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /^shorten$/i }))
        expect(screen.getByRole('textbox')).toHaveValue('Shorten this: "You hold three funds."')
    })

    it('shows educational follow-up suggestions after an assistant response', async () => {
        const user = userEvent.setup()
        await ready()
        await send()
        await act(async () => callbacks.onComplete?.(result))
        expect(screen.getByRole('heading', { name: /want to explore further/i })).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /show data sources/i }))
        expect(screen.getByRole('textbox')).toHaveValue('Show me the data sources for your last answer.')
    })
})
