import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecommendationCard } from '@/components/recommendation-card'

afterEach(() => {
    cleanup()
})

describe('RecommendationCard', () => {
    const baseProps = {
        question: 'Want me to explain this fund?',
        suggestion: 'Nippon India Small Cap Fund is an equity mutual fund focused on small-cap stocks.',
        confidence: 'high' as const,
        options: [
            { id: 'opt-1', label: 'Compare with index', signal: 'positive' as const },
            { id: 'opt-2', label: 'Check risk metrics', signal: 'needs-review' as const },
        ],
    }

    it('renders the question and suggestion', () => {
        render(<RecommendationCard {...baseProps} />)
        expect(screen.getByRole('heading', { name: /want me to explain this fund/i })).toBeInTheDocument()
        expect(screen.getByText(/nippon india small cap fund/i)).toBeInTheDocument()
    })

    it('shows alternatives and confidence meter', () => {
        render(<RecommendationCard {...baseProps} />)
        expect(screen.getByText(/compare with index/i)).toBeInTheDocument()
        expect(screen.getByText(/check risk metrics/i)).toBeInTheDocument()
        expect(screen.getByText(/high confidence/i)).toBeInTheDocument()
    })

    it('renders the educational disclaimer by default', () => {
        render(<RecommendationCard {...baseProps} />)
        expect(screen.getByText(/educational insight, not investment advice/i)).toBeInTheDocument()
        expect(screen.getByText(/sebi-registered advisor/i)).toBeInTheDocument()
    })

    it('calls onAccept and onDismiss', async () => {
        const user = userEvent.setup()
        const onAccept = vi.fn()
        const onDismiss = vi.fn()
        render(<RecommendationCard {...baseProps} onAccept={onAccept} onDismiss={onDismiss} />)
        await user.click(screen.getByRole('button', { name: /accept/i }))
        await user.click(screen.getByRole('button', { name: /dismiss/i }))
        expect(onAccept).toHaveBeenCalled()
        expect(onDismiss).toHaveBeenCalled()
    })

    it('calls onSelectOption when an alternative is chosen', async () => {
        const user = userEvent.setup()
        const onSelectOption = vi.fn()
        render(<RecommendationCard {...baseProps} onSelectOption={onSelectOption} />)
        await user.click(screen.getByRole('button', { name: /compare with index/i }))
        expect(onSelectOption).toHaveBeenCalledWith('opt-1')
    })

    it('does not render action buttons when onAccept is omitted', () => {
        render(<RecommendationCard {...baseProps} />)
        expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument()
    })
})
