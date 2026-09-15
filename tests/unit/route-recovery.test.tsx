import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatLoading from '@/app/chat/loading'
import ChatError from '@/app/chat/error'
import PortfolioLoading from '@/app/portfolio/loading'
import PortfolioError from '@/app/portfolio/error'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('Route recovery boundaries', () => {
    it.each([
        ['chat', ChatLoading, 'Loading chat…'],
        ['portfolio', PortfolioLoading, 'Loading holdings and portfolio analysis…'],
    ] as const)('marks %s loading busy with a shared status', (_name, Loading, label) => {
        render(<Loading />)
        expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByRole('status')).toHaveTextContent(label)
        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    })

    it.each([
        ['chat', ChatError],
        ['portfolio', PortfolioError],
    ] as const)('recovers %s only on explicit reset without leaking technical details or sending requests', async (_name, Boundary) => {
        const reset = vi.fn()
        const fetch = vi.fn()
        vi.stubGlobal('fetch', fetch)
        render(<Boundary error={Object.assign(new Error('secret database connection string'), { digest: 'private-digest' })} reset={reset} />)
        expect(screen.getByRole('alert')).toBeVisible()
        expect(screen.queryByText(/secret database|private-digest/)).not.toBeInTheDocument()
        expect(reset).not.toHaveBeenCalled()
        expect(fetch).not.toHaveBeenCalled()
        await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
        expect(reset).toHaveBeenCalledTimes(1)
        expect(fetch).not.toHaveBeenCalled()
    })

    it('explains ambiguous chat persistence and retains portfolio recovery wording', () => {
        const view = render(<ChatError error={new Error()} reset={vi.fn()} />)
        expect(screen.getByRole('alert')).toHaveTextContent('will not resend a message')
        expect(screen.getByRole('alert')).toHaveTextContent('may already have been saved')
        view.unmount()
        render(<PortfolioError error={new Error()} reset={vi.fn()} />)
        expect(screen.getByRole('alert')).toHaveTextContent('not an empty portfolio')
        expect(screen.getByRole('alert')).toHaveTextContent('No upload or confirmation will be resubmitted automatically')
        expect(screen.getByRole('link', { name: /Equity/ })).toHaveAttribute('href', '/portfolio/equity')
    })
})
