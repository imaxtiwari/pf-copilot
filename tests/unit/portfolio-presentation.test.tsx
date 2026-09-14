import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import PortfolioLoading from '@/app/portfolio/loading'
import PortfolioError from '@/app/portfolio/error'
import { PortfolioTable } from '@/components/portfolio-table'
import { PortfolioConcentration } from '@/components/portfolio-concentration'
import { RealVsNominal } from '@/components/real-vs-nominal'
import type { PerHoldingResult } from '@/lib/inflation/real-returns'

afterEach(cleanup)
const holdings: PerHoldingResult[] = [
    { scheme_code: '1', scheme_name: 'A long mutual fund scheme name with a complete direct growth plan description', market_value: 1234567, nominal_return_1y: -0.05, real_return_1y: -0.1038, factsheet_date: '2026-01-31' },
    { scheme_code: null, scheme_name: 'Unmapped holding', market_value: 100, nominal_return_1y: null, real_return_1y: null, factsheet_date: null },
]
const portfolio = { total_value: 1234667, weighted_nominal_return_1y: -0.05, weighted_real_return_1y: -0.1038, personal_inflation_rate: 0.06, coverage_ratio: 0.5 }

describe('Portfolio financial presentation', () => {
    it('keeps full names, Indian currency, signs, nulls, dates and total in a captioned table', () => {
        render(<PortfolioTable perHolding={holdings} />)
        const table = screen.getByRole('table', { name: /Holdings: values/ })
        expect(within(table).getByRole('rowheader', { name: holdings[0].scheme_name })).toBeInTheDocument()
        for (const value of ['₹12,34,567', '₹12,34,667', '-5.00%', '-10.38%', '2026-01-31']) {
            expect(within(table).getByText(value)).toBeInTheDocument()
        }
        expect(within(table).getAllByText('—')).toHaveLength(3)
        expect(screen.getByRole('region')).toHaveAttribute('tabindex', '0')
        expect(screen.getByText(/not a zero return/)).toBeInTheDocument()
    })

    it('renders empty and zero-value holdings without fabricated returns or invalid weights', () => {
        const { rerender } = render(<PortfolioTable perHolding={[]} />)
        expect(screen.getByText('No holdings to show.')).toBeInTheDocument()
        rerender(<PortfolioTable perHolding={[{ ...holdings[1], market_value: 0 }]} />)
        expect(screen.getByText('0.0%')).toBeInTheDocument()
        expect(screen.getAllByText('—')).toHaveLength(3)
    })

    it('preserves concentration values and describes zero total honestly', () => {
        const item = { schemeName: holdings[0].scheme_name, schemeCode: '1', marketValue: 1234567, bucket: 'Debt' }
        const { rerender } = render(<PortfolioConcentration holdings={[item]} totalValue={1234567} />)
        expect(screen.getByRole('rowheader', { name: item.schemeName })).toBeInTheDocument()
        expect(screen.getByText('₹12,34,567')).toBeInTheDocument()
        expect(screen.getByText('100.0%')).toBeInTheDocument()
        rerender(<PortfolioConcentration holdings={[{ ...item, marketValue: 0 }]} totalValue={0} />)
        expect(screen.getByText(/concentration weights are not meaningful/)).toBeInTheDocument()
    })

    it('explains Fisher, full-value coverage, confidence, percentage-point differences and exclusions', () => {
        render(<RealVsNominal portfolio={portfolio} perHolding={holdings} inflationConfidence="low" />)
        expect(screen.getByText(/Fisher relationship/)).toHaveTextContent('(1 + nominal return) / (1 + personal inflation) − 1')
        expect(screen.getByText(/full portfolio value as the denominator/)).toHaveTextContent('50.00%')
        expect(screen.getByText('5.38 percentage points')).toBeInTheDocument()
        expect(screen.getByText(/Estimate · low confidence/)).toBeInTheDocument()
        expect(screen.getByText(/default assumptions/)).toBeInTheDocument()
        expect(screen.getByText('Unmapped holding')).toBeInTheDocument()
        expect(screen.getByText('(₹100)')).toBeInTheDocument()
        expect(screen.getByText('-10.38%')).toBeInTheDocument()
    })

    it('does not replace missing returns with zeros', () => {
        render(<RealVsNominal portfolio={{ ...portfolio, weighted_nominal_return_1y: null, weighted_real_return_1y: null, coverage_ratio: 0 }} />)
        expect(screen.getAllByText('—')).toHaveLength(2)
        expect(screen.getByText(/No factsheet return data covers/)).toBeInTheDocument()
    })
})


describe('Portfolio route states', () => {
    it('labels actual loading without showing placeholder balances', () => {
        render(<PortfolioLoading />)
        expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByRole('status')).toHaveTextContent('Loading holdings and portfolio analysis')
        expect(screen.queryByText('₹0')).not.toBeInTheDocument()
    })

    it('offers explicit recovery without leaking technical errors or retrying automatically', () => {
        const reset = vi.fn()
        render(<PortfolioError error={new Error('private database detail')} reset={reset} />)
        expect(screen.getByRole('alert')).toHaveTextContent('not an empty portfolio')
        expect(screen.queryByText(/private database detail/)).not.toBeInTheDocument()
        expect(reset).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
        expect(reset).toHaveBeenCalledOnce()
    })
})
