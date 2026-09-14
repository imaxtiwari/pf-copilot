import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { SipTracker, type SIPAdherenceReportProps } from '@/components/sip-tracker'
import { ComparisonReport, type ComparisonReportData } from '@/components/comparison-report'
import { DriftReport, type DriftReportProps } from '@/components/drift-report'

afterEach(cleanup)
const sip: SIPAdherenceReportProps['data'] = {
    recommendedSIPs: [], detectedSIPs: [],
    adherenceByFund: [
        { schemeName: 'A complete long scheme name direct growth plan', recommended: 12000, actual: 9000, status: 'UNDER_INVESTING' },
        { schemeName: 'Undetected fund', recommended: 3000, actual: 0, status: 'UNDETECTED' },
    ],
    overallAdherenceScore: 60, monthlyShortfall: 6000, projectedCorpusImpact: 123456,
    projectionDetails: { goalName: 'Education', targetYear: 2040 },
    alerts: [{ type: 'AMOUNT_SHORT', schemeName: 'Example', message: 'Detected contribution differs from supplied target.', urgency: 'MEDIUM' }],
}
const comparison: ComparisonReportData = {
    overlapAnalysis: { overlapPercentage: 0.5, sharedFunds: ['Shared'], newFunds: ['Scenario-only fund'], exitFunds: ['Current-only fund'] },
    costAnalysis: { currentWeightedExpenseRatio: 0.01, recommendedWeightedExpenseRatio: 0.008, annualSavingsEstimate: 123456 },
    returnAnalysis: { currentPortfolio3YrReturn: 0.06, recommendedPortfolio3YrReturn: 0.04, alphaVsBenchmark: -2 },
    consolidationInsight: 'Supplied portfolios differ in composition.',
    switchingCost: { estimatedExitLoad: 1000, shortTermCapitalGainsTaxEstimate: 2000, longTermCapitalGainsTaxEstimate: 3000, qualitativeFriction: 'Transaction dates affect estimates.' },
}
const drift: DriftReportProps['data'] = {
    uploadedAt: '2026-02-01', previousUploadAt: '2026-01-01', daysBetweenUploads: 31,
    changes: { newPositions: [], exitedPositions: [], increased: [], decreased: [], unchanged: [] },
    portfolioReturn: { nominalReturn: 0, periodDays: 31, annualizedReturn: 0 },
    sipDetection: [{ schemeName: 'Detected fund', estimatedMonthlyAmount: 12000, confidence: 'LOW' }],
    driftFromRecommendation: { allocationDrift: [{ schemeName: 'Scenario fund', recommendedWeight: 50, currentWeight: 40, drift: -10 }], rebalancingNeeded: true, rebalancingUrgency: 'HIGH' },
}

describe('Dormant financial report presentation (props only)', () => {
    it('preserves SIP numbers, full names, status and unknown-vs-zero without advice', () => {
        const { container } = render(<SipTracker data={sip} />)
        const table = within(screen.getByRole('table', { name: /SIP targets/ }))
        expect(table.getByRole('rowheader', { name: sip.adherenceByFund[0].schemeName })).toBeInTheDocument()
        expect(table.getByText('₹12,000')).toBeInTheDocument()
        expect(table.getByText('₹9,000')).toBeInTheDocument()
        expect(table.getByText('Below target')).toBeInTheDocument()
        expect(table.getByText('—')).toBeInTheDocument()
        expect(screen.getByText('₹1,23,456')).toBeInTheDocument()
        expect(screen.getByText('₹6,000')).toBeInTheDocument()
        expect(screen.getByText(/Source priority: MEDIUM/)).toBeInTheDocument()
        expect(container).not.toHaveTextContent(/Action Step|Required Actions|will be|recommended/)
    })

    it('does not turn zero shortfall into a guaranteed goal or invent empty contributions', () => {
        render(<SipTracker data={{ ...sip, monthlyShortfall: 0, adherenceByFund: [], alerts: [] }} />)
        expect(screen.getByText('No reported monthly shortfall')).toBeInTheDocument()
        expect(screen.getByText('No SIP contribution data available.')).toBeInTheDocument()
        expect(screen.getByText('No report observations.')).toBeInTheDocument()
        expect(screen.getByText(/not forecasts or guarantees/)).toBeInTheDocument()
        expect(screen.queryByText(/Goal On Track|fully on course/)).not.toBeInTheDocument()
    })

    it('preserves comparison estimates and negative sign with neutral scenario labels', () => {
        const { container } = render(<ComparisonReport data={comparison} />)
        expect(screen.getByText('-2.00%')).toBeInTheDocument()
        expect(screen.getByText('₹1,23,456')).toBeInTheDocument()
        expect(screen.getByText('Scenario-only fund')).toBeInTheDocument()
        expect(screen.getByText('Current-only fund')).toBeInTheDocument()
        expect(screen.getByText('₹3,000')).toBeInTheDocument()
        expect(container).not.toHaveTextContent(/Recommended|Expected Alpha|Funds to Exit|New Funds to Add|\+-/)
        expect(screen.getByText(/not forecasts or guaranteed outcomes/)).toBeInTheDocument()
    })

    it('retains zero period returns, drift weights and detection confidence without rebalancing instructions', () => {
        const { container } = render(<DriftReport data={drift} />)
        expect(screen.getByText('+0%')).toBeInTheDocument()
        expect(screen.getByText('-10%')).toBeInTheDocument()
        expect(screen.getByText('50%')).toBeInTheDocument()
        expect(screen.getByText('40%')).toBeInTheDocument()
        expect(screen.getByText(/LOW Conf/)).toBeInTheDocument()
        expect(screen.getByText(/YES \(HIGH priority\)/)).toBeInTheDocument()
        expect(screen.getByRole('region', { name: 'Allocation drift' })).toHaveAttribute('tabindex', '0')
        expect(container).not.toHaveTextContent(/Rebalancing needed|Urgency/)
    })
})
