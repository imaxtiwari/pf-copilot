import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PortfolioInsightCard } from '@/components/portfolio-insight-card'
import { useRouter } from 'next/navigation'

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

afterEach(() => {
  cleanup()
})

describe('PortfolioInsightCard', () => {
  it('renders the insight as a RecommendationCard with next-step options', () => {
    render(
      <PortfolioInsightCard
        title="Your personal inflation rate"
        body="Your personal inflation rate is 6.90%."
        generatedAt="2026-12-26T10:30:00.000Z"
      />,
    )

    const section = screen.getByLabelText('Portfolio insight')
    expect(section).toHaveAttribute('data-testid', 'insight-card')
    expect(within(section).getByRole('heading', { name: 'Your personal inflation rate' })).toBeInTheDocument()
    expect(within(section).getByText('Your personal inflation rate is 6.90%.')).toBeInTheDocument()
    expect(within(section).getByText(/educational insight, not investment advice/i)).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: /ask about this in chat/i })).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: /review allocation/i })).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: /upload latest cas/i })).toBeInTheDocument()
  })

  it('navigates when an option is selected', async () => {
    const user = userEvent.setup()
    const push = vi.fn()
    vi.mocked(useRouter).mockReturnValue({ push } as unknown as ReturnType<typeof useRouter>)

    render(
      <PortfolioInsightCard
        title="Your personal inflation rate"
        body="Your personal inflation rate is 6.90%."
      />,
    )

    await user.click(screen.getByRole('button', { name: /upload latest cas/i }))
    expect(push).toHaveBeenCalledWith('/portfolio/upload')
  })

  it('keeps mixed-script and long content accessible', () => {
    const body =
      'आपका व्यक्तिगत मुद्रास्फीति दर 6.90% है। This remains educational context, not a recommendation to change funds.'
    render(
      <PortfolioInsightCard
        title="Real return leaders and laggards"
        body={body}
      />,
    )

    const section = screen.getByLabelText('Portfolio insight')
    expect(within(section).getByText(body)).toBeInTheDocument()
  })
})
