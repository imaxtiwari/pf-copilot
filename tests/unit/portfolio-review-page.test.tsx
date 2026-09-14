import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import ReviewPage from '@/app/portfolio/review/page'

const mockPush = vi.fn()
const mockRouter = { push: mockPush }
vi.mock('next/navigation', () => ({
    useRouter: () => mockRouter,
    useSearchParams: () => mockSearchParams,
}))
let queryOverrides: Record<string, string | null> = {}
const mockSearchParams = {
    get: (key: string) => {
        const params: Record<string, string> = {
            extraction: encodeURIComponent(
                JSON.stringify({
                    source: 'NSDL',
                    as_of_date: '2024-03-31',
                    total_value_reported: 105000.5,
                    holdings: [
                        { folio_number: '123', scheme_name: 'ABC Fund', units: 100, nav: 10.5, market_value: 1050 },
                        { folio_number: '456', scheme_name: 'XYZ Fund', units: 50, nav: 20, market_value: 1000.5 },
                    ],
                })
            ),
            thumbnails: encodeURIComponent(JSON.stringify([])),
            confidence: encodeURIComponent(
                JSON.stringify({
                    source: 'text',
                    dateConfidence: 'high',
                    mathCheckConfidence: 'medium',
                    schemeMatchConfidence: 'low',
                    overallConfidence: 'low',
                })
            ),
            unmatched: encodeURIComponent(JSON.stringify(['Unknown Scheme'])),
            hash: encodeURIComponent('abc123'),
        }
        return key in queryOverrides ? queryOverrides[key] : params[key] ?? null
    },
}

describe('ReviewPage', () => {
    beforeEach(() => {
        queryOverrides = {}
        vi.stubGlobal('fetch', vi.fn())
    })

    afterEach(() => {
        cleanup()
        vi.clearAllTimers()
        vi.unstubAllGlobals()
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    it('renders metadata, editable table, and confidence badges', async () => {
        render(<ReviewPage />)
        await waitFor(() => expect(screen.getByRole('heading', { name: /review cas extraction/i })).toBeInTheDocument())
        expect(screen.getByText('NSDL')).toBeInTheDocument()
        expect(screen.getByText('2024-03-31')).toBeInTheDocument()
        expect(screen.getByText('Unknown Scheme')).toBeInTheDocument()
        expect(screen.getAllByRole('textbox').length).toBeGreaterThanOrEqual(4)
    })

    it('updates holding values and recalculates computed total', async () => {
        render(<ReviewPage />)
        await waitFor(() => expect(screen.getByRole('heading', { name: /review cas extraction/i })).toBeInTheDocument())

        const valueInputs = screen.getAllByLabelText(/value \d/i)
        fireEvent.change(valueInputs[0], { target: { value: '2000' } })

        await waitFor(() =>
            expect(screen.getByText('Computed total:').closest('div')).toHaveTextContent('3,000.5')
        )
    })

    it('shows math warning when units × nav differs from value', async () => {
        render(<ReviewPage />)
        await waitFor(() => expect(screen.getByRole('heading', { name: /review cas extraction/i })).toBeInTheDocument())

        const unitsInputs = screen.getAllByLabelText(/units \d/i)
        fireEvent.change(unitsInputs[0], { target: { value: '999' } })

        await waitFor(() => expect(screen.getByText(/expected ~₹/i)).toBeInTheDocument())
    })

    it('confirms and redirects on success', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({
            json: async () => ({ ok: true, data: { holdings_count: 2 } }),
        } as Response)

        render(<ReviewPage />)
        await waitFor(() => expect(screen.getByRole('heading', { name: /review cas extraction/i })).toBeInTheDocument())

        fireEvent.click(screen.getByRole('button', { name: /confirm & save/i }))
        await waitFor(() => expect(screen.getByText(/holdings saved/i)).toBeInTheDocument())

        await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/portfolio'), { timeout: 2500 })
    })

    it('retains edits after confirmation failure', async () => {
        vi.mocked(fetch).mockRejectedValueOnce(new Error('network'))

        render(<ReviewPage />)
        await waitFor(() => expect(screen.getByRole('heading', { name: /review cas extraction/i })).toBeInTheDocument())

        const valueInputs = screen.getAllByLabelText(/value \d/i)
        fireEvent.change(valueInputs[0], { target: { value: '2500' } })

        fireEvent.click(screen.getByRole('button', { name: /confirm & save/i }))
        await waitFor(() => expect(screen.getByText(/network error/i)).toBeInTheDocument())

        expect(screen.getByLabelText('Value 1')).toHaveValue(2500)
    })

    it('prevents duplicate submission while saving', async () => {
        let resolve: (value: Response) => void = () => { }
        vi.mocked(fetch).mockImplementationOnce(
            () =>
                new Promise((res) => {
                    resolve = res
                })
        )

        render(<ReviewPage />)
        await waitFor(() => expect(screen.getByRole('heading', { name: /review cas extraction/i })).toBeInTheDocument())

        const button = screen.getByRole('button', { name: /confirm & save/i })
        fireEvent.click(button)
        fireEvent.click(button)

        expect(fetch).toHaveBeenCalledTimes(1)
        await act(async () => resolve({ json: async () => ({ ok: true, data: { holdings_count: 2 } }) } as Response))
    })

    it.each([null, '%', '{}', 'null'])('recovers from missing or malformed extraction %s', async (value) => {
        queryOverrides = { extraction: value }
        render(<ReviewPage />)
        expect(await screen.findByRole('alert')).toHaveTextContent(/review session data/i)
        expect(screen.getByRole('link', { name: 'Back to upload' })).toHaveAttribute('href', '/portfolio/upload')
        expect(screen.queryByRole('button', { name: /confirm/i })).not.toBeInTheDocument()
        expect(fetch).not.toHaveBeenCalled()
    })

    it('shows an explicit empty extraction without offering confirmation', async () => {
        const extraction = JSON.parse(decodeURIComponent(mockSearchParams.get('extraction')!))
        queryOverrides = { extraction: encodeURIComponent(JSON.stringify({ ...extraction, holdings: [] })) }
        render(<ReviewPage />)
        expect(await screen.findByText(/No holdings were extracted/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /confirm/i })).toBeDisabled()
    })

    it('renders previews, scrolling, associated math warnings and cancellation', async () => {
        queryOverrides = { thumbnails: encodeURIComponent(JSON.stringify(['data:image/png;base64,c3ludGhldGlj'])) }
        render(<ReviewPage />)
        expect(await screen.findByRole('img', { name: 'Page 1' })).toBeInTheDocument()
        expect(screen.getByRole('region', { name: 'Editable holdings table' })).toHaveAttribute('tabindex', '0')
        fireEvent.change(screen.getByLabelText('Units 1'), { target: { value: '999' } })
        for (const label of ['Units 1', 'NAV 1', 'Value 1']) {
            expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/Expected ~₹/)
        }
        expect(screen.getByText(/differs from reported total/)).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/portfolio/upload')
    })

    it('retains every edited field after server rejection and retries the exact payload', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({ json: async () => ({ ok: false, error: { message: 'Validation failed' } }) } as Response)
            .mockResolvedValueOnce({ json: async () => ({ ok: true, data: { holdings_count: 2 } }) } as Response)
        render(<ReviewPage />)
        await screen.findByLabelText('Scheme 1')
        for (const [label, value] of [['Scheme 1', 'Edited Fund'], ['Folio 1', 'edited-folio'], ['Units 1', '200'], ['NAV 1', '12'], ['Value 1', '2400']]) {
            fireEvent.change(screen.getByLabelText(label), { target: { value } })
        }
        fireEvent.click(screen.getByRole('button', { name: /confirm/i }))
        expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed')
        expect(screen.getByLabelText('Scheme 1')).toHaveValue('Edited Fund')
        expect(screen.getByLabelText('Value 1')).toHaveValue(2400)
        fireEvent.click(screen.getByRole('button', { name: /confirm/i }))
        await screen.findByText('Holdings saved')
        const first = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string)
        expect(first).toMatchObject({ source: 'NSDL', as_of_date: '2024-03-31', total_value_reported: 105000.5, hash: 'abc123' })
        expect(first.holdings[0]).toEqual({ scheme_name: 'Edited Fund', folio_number: 'edited-folio', units: 200, nav: 12, market_value: 2400 })
        expect(vi.mocked(fetch).mock.calls[1][1]!.body).toBe(vi.mocked(fetch).mock.calls[0][1]!.body)
    })

})
