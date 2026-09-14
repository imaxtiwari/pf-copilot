import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StatementUploadControl, SelectedFilePreview } from '@/components/ui/statement-upload-control'

import PortfolioUploadPage from '@/app/portfolio/upload/page'
import EquityPage from '@/app/portfolio/equity/page'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }))

describe('StatementUploadControl', () => {
    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    function createFile(name: string, type: string, size: number): File {
        return new File(['x'.repeat(size)], name, { type })
    }

    it('renders label, description, and keyboard-operable trigger', () => {
        render(
            <StatementUploadControl
                id="test-upload"
                label="Upload statement"
                description="PDF only."
                status="idle"
                onFileSelect={vi.fn()}
            />
        )
        expect(screen.getByText('Upload statement')).toBeInTheDocument()
        expect(screen.getByText('PDF only.')).toBeInTheDocument()
        const trigger = screen.getByRole('button', { name: /click to select pdf/i })
        expect(trigger).toBeInTheDocument()
        expect(trigger).toHaveAttribute('aria-controls', 'test-upload')
    })

    it('opens file dialog on Enter and Space', async () => {
        const user = userEvent.setup()
        render(
            <StatementUploadControl
                id="test-upload"
                label="Upload statement"
                description="PDF only."
                status="idle"
                onFileSelect={vi.fn()}
            />
        )
        const trigger = screen.getByRole('button', { name: /click to select pdf/i })
        const input = document.getElementById('test-upload') as HTMLInputElement
        const clickSpy = vi.spyOn(input, 'click')
        trigger.focus()
        await user.keyboard('{Enter}')
        expect(clickSpy).toHaveBeenCalled()
        await user.keyboard(' ')
        expect(clickSpy).toHaveBeenCalledTimes(2)
    })

    it('accepts a valid PDF and reports validation errors for wrong type or size', async () => {
        const onFileSelect = vi.fn()
        const onValidationError = vi.fn()
        render(
            <StatementUploadControl
                id="test-upload"
                label="Upload statement"
                description="PDF only."
                status="idle"
                onFileSelect={onFileSelect}
                onValidationError={onValidationError}
            />
        )
        const input = document.getElementById('test-upload') as HTMLInputElement

        fireEvent.change(input, { target: { files: [createFile('report.pdf', 'application/pdf', 1024)] } })
        await waitFor(() => expect(onFileSelect).toHaveBeenCalled())
        expect(onValidationError).not.toHaveBeenCalled()

        fireEvent.change(input, { target: { files: [createFile('report.png', 'image/png', 1024)] } })
        await waitFor(() =>
            expect(onValidationError).toHaveBeenCalledWith('Only PDF files are accepted.')
        )

        fireEvent.change(input, { target: { files: [createFile('large.pdf', 'application/pdf', 11 * 1024 * 1024)] } })
        await waitFor(() =>
            expect(onValidationError).toHaveBeenCalledWith('File must be under 10.0 MB.')
        )
    })

        it('shows loading state while uploading', () => {
        render(
            <StatementUploadControl
                id="test-upload"
                label="Upload statement"
                description="PDF only."
                status="uploading"
                onFileSelect={vi.fn()}
            />
        )
        expect(screen.getByRole('status')).toHaveTextContent(/processing statement/i)
        expect(screen.getByRole('button')).toBeDisabled()
    })

    it('renders selected file preview', () => {
        render(<SelectedFilePreview name="statement.pdf" size={1024 * 512} />)
        expect(screen.getByText('statement.pdf')).toBeInTheDocument()
        expect(screen.getByText('512 KB')).toBeInTheDocument()
    })
})

const extraction = {
        source: 'NSDL', as_of_date: '2024-03-31', total_value_reported: 1050,
        holdings: [{ folio_number: '123', scheme_name: 'Example Fund', units: 100, nav: 10.5, market_value: 1050 }],
    }
    const response = (data: unknown) => ({ ok: true, json: async () => ({ ok: true, data }) }) as Response
    const session = (level: string) => ({
        extraction, thumbnails: [], hash: 'synthetic-hash', unmatched_schemes: ['Unknown Scheme'],
        confidence: { source: 'text', dateConfidence: 'high', mathCheckConfidence: 'high', schemeMatchConfidence: level, overallConfidence: level },
    })

    function selectStatement(id: string) {
        fireEvent.change(document.getElementById(id)!, {
            target: { files: [new File(['synthetic'], 'statement.pdf', { type: 'application/pdf' })] },
        })
    }

    describe('Statement upload pages', () => {
        beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
        afterEach(() => {
            cleanup()
            vi.unstubAllGlobals()
            vi.clearAllMocks()
        })

        it.each([['CAS', PortfolioUploadPage], ['equity', EquityPage]] as const)(
            '%s distinguishes unavailable holdings from empty and supports retry', async (_name, Page) => {
                vi.mocked(fetch).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(response({ holdings: [] }))
                render(<Page />)
                expect(screen.getByRole('status')).toHaveTextContent('Loading holdings')
                expect(await screen.findByText('Could not load holdings')).toBeInTheDocument()
                expect(screen.queryByText(/no .*holdings yet/i)).not.toBeInTheDocument()
                fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
                expect(await screen.findByText(/no .*holdings yet/i)).toBeInTheDocument()
            },
        )

        it('routes low-confidence CAS to review without confirming', async () => {
            vi.mocked(fetch).mockResolvedValueOnce(response({ holdings: [] })).mockResolvedValueOnce(response(session('low')))
            render(<PortfolioUploadPage />)
            selectStatement('cas-upload')
            await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1))
            const url = new URL(mockPush.mock.calls[0][0], 'https://example.test')
            expect(url.pathname).toBe('/portfolio/review')
            expect(JSON.parse(decodeURIComponent(url.searchParams.get('extraction')!))).toEqual(extraction)
            expect(decodeURIComponent(url.searchParams.get('hash')!)).toBe('synthetic-hash')
            expect(fetch).toHaveBeenCalledTimes(2)
            expect(screen.queryByText('Holdings imported')).not.toBeInTheDocument()
        })

        it.each(['medium', 'high'])('auto-confirms %s-confidence CAS and refreshes holdings', async (level) => {
            vi.mocked(fetch)
                .mockResolvedValueOnce(response({ holdings: [] }))
                .mockResolvedValueOnce(response(session(level)))
                .mockResolvedValueOnce(response({ holdings_count: 1 }))
                .mockResolvedValueOnce(response({ holdings: [{ id: '1', schemeName: 'Example Fund', folioNumber: '123', units: '100', nav: '10.5', marketValue: '1050', asOfDate: '2024-03-31' }] }))
            render(<PortfolioUploadPage />)
            selectStatement('cas-upload')
            expect(await screen.findByText('Holdings imported')).toBeInTheDocument()
            expect(await screen.findByText('Example Fund')).toBeInTheDocument()
            expect(screen.getByText(/Unknown Scheme/)).toBeInTheDocument()
            expect(screen.getByRole('region', { name: 'Mutual fund holdings table' })).toHaveAttribute('tabindex', '0')
            const [url, init] = vi.mocked(fetch).mock.calls[2]
            expect(url).toBe('/api/cas/confirm')
            expect(JSON.parse(init!.body as string)).toEqual({ ...extraction, hash: 'synthetic-hash' })
            expect(mockPush).not.toHaveBeenCalled()
        })

        it('labels the actual confirmation request and prevents concurrent CAS uploads', async () => {
            vi.mocked(fetch).mockResolvedValueOnce(response({ holdings: [] })).mockResolvedValueOnce(response(session('high')))
                .mockImplementationOnce(() => new Promise(() => { }))
            render(<PortfolioUploadPage />)
            selectStatement('cas-upload')
            await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saving extracted holdings'))
            selectStatement('cas-upload')
            expect(fetch).toHaveBeenCalledTimes(3)
            expect(screen.getByRole('button', { name: /click to select pdf/i })).toBeDisabled()
        })

        it.each([['CAS', PortfolioUploadPage, 'cas-upload'], ['equity', EquityPage, 'demat-upload']] as const)(
            '%s associates PDF validation errors without making an upload request', async (_name, Page, id) => {
                vi.mocked(fetch).mockResolvedValueOnce(response({ holdings: [] }))
                render(<Page />)
                await screen.findByText(/no .*holdings yet/i)
                fireEvent.change(document.getElementById(id)!, { target: { files: [new File(['x'], 'image.png', { type: 'image/png' })] } })
                expect(screen.getByRole('alert')).toHaveTextContent('Only PDF files are accepted.')
                expect(screen.getByRole('button', { name: /click to select pdf/i })).toHaveAttribute('aria-describedby', `${id}-description ${id}-error`)
                expect(fetch).toHaveBeenCalledTimes(1)
            },
        )

        it('retains an actionable failure after rejected automatic confirmation', async () => {
            vi.mocked(fetch).mockResolvedValueOnce(response({ holdings: [] })).mockResolvedValueOnce(response(session('high')))
                .mockResolvedValueOnce({ json: async () => ({ ok: false, error: { message: 'Holdings rejected', details: ['Row mismatch'] } }) } as Response)
            render(<PortfolioUploadPage />)
            selectStatement('cas-upload')
            expect(await screen.findByText('Holdings rejected')).toBeInTheDocument()
            expect(screen.getByText('Row mismatch')).toBeInTheDocument()
            expect(screen.getByRole('button', { name: /click to select pdf/i })).toBeEnabled()
            expect(screen.queryByText('Holdings imported')).not.toBeInTheDocument()
        })

        it('preserves equity cache/count, multipart file, values and refresh', async () => {
            vi.mocked(fetch).mockResolvedValueOnce(response({ holdings: [] }))
                .mockResolvedValueOnce(response({ holdings_count: 1, from_cache: true }))
                .mockResolvedValueOnce(response({ holdings: [{ id: '1', companyName: 'Example Company', isin: 'INE123456789', quantity: '12', price: '50.25', value: '603', asOfDate: '2024-03-31' }] }))
            render(<EquityPage />)
            selectStatement('demat-upload')
            expect(await screen.findByText(/Returned from cache/)).toHaveTextContent('1 holding imported')
            expect(await screen.findByText('INE123456789')).toBeInTheDocument()
            expect(screen.getByText('50.25')).toBeInTheDocument()
            expect(screen.getByRole('link', { name: 'Mutual funds' })).toHaveAttribute('href', '/portfolio')
            expect(screen.getByRole('region', { name: 'Equity holdings table' })).toHaveAttribute('tabindex', '0')
            const [url, init] = vi.mocked(fetch).mock.calls[1]
            expect(url).toBe('/api/demat/ingest')
            expect((init!.body as FormData).get('file')).toBeInstanceOf(File)
        })

        it('allows equity retry after network failure without duplicate requests', async () => {
            vi.mocked(fetch).mockResolvedValueOnce(response({ holdings: [] })).mockRejectedValueOnce(new Error('network'))
                .mockResolvedValueOnce(response({ holdings_count: 1 })).mockResolvedValueOnce(response({ holdings: [] }))
            render(<EquityPage />)
            selectStatement('demat-upload')
            expect(await screen.findByText('Network error. Please try again.')).toBeInTheDocument()
            selectStatement('demat-upload')
            expect(await screen.findByText('Holdings imported')).toBeInTheDocument()
            expect(fetch).toHaveBeenCalledTimes(4)
        })
    })

