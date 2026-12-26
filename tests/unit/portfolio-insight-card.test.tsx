import { describe, expect, it, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { PortfolioInsightCard } from '@/components/portfolio-insight-card'

afterEach(() => {
  cleanup()
})

describe('PortfolioInsightCard', () => {
  it('renders title, body and generated date', () => {
    render(
      <PortfolioInsightCard
        title="Your personal inflation rate"
        body="Your personal inflation rate is 6.90%."
        generatedAt="2026-12-26T10:30:00.000Z"
      />,
    )

    const section = screen.getByLabelText('Portfolio insight')
    expect(section).toHaveAttribute('data-testid', 'insight-card')
    expect(screen.getByRole('heading', { name: 'Your personal inflation rate', level: 2 })).toBeInTheDocument()
    expect(screen.getByText('Your personal inflation rate is 6.90%.')).toBeInTheDocument()
    expect(screen.getByText(/Generated/)).toBeInTheDocument()
    expect(screen.getByText('26 Dec 2026')).toHaveAttribute('datetime', '2026-12-26T10:30:00.000Z')
    expect(screen.getByText(/educational purposes only/)).toBeInTheDocument()
  })

  it('renders without a generated date', () => {
    render(
      <PortfolioInsightCard
        title="Mid and small-cap exposure"
        body="15.00% of your portfolio is in mid or small-cap funds."
      />,
    )

    expect(screen.getByRole('heading', { name: 'Mid and small-cap exposure' })).toBeInTheDocument()
    expect(screen.queryByText(/Generated/)).not.toBeInTheDocument()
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
    expect(within(section).queryByText(/Generated/)).not.toBeInTheDocument()
  })
})
