import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PortfolioPage from '@/app/portfolio/page'
import { useRouter } from 'next/navigation'

process.env.DATABASE_URL = 'postgres://localhost:5432/test'

const mockState = vi.hoisted(() => ({
    db: {
        select: vi.fn(),
        execute: vi.fn(),
        query: {
            userProfile: { findFirst: vi.fn() },
            portfolioInsights: { findFirst: vi.fn() },
        },
        insert: vi.fn(),
    },
    getLatestInsight: vi.fn(),
    getAllocationForUser: vi.fn(),
}))

vi.mock('@/lib/db', () => ({ db: mockState.db }))
vi.mock('@/lib/portfolio/insights', () => ({ getLatestInsight: mockState.getLatestInsight }))
vi.mock('@/lib/portfolio/get-allocation', () => ({ getAllocationForUser: mockState.getAllocationForUser }))

vi.mock('@/lib/auth/user', () => ({
    getCurrentUser: vi.fn().mockResolvedValue({ userId: 'user-123', isNew: false }),
}))

vi.mock('next/navigation', () => ({
    useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

function mockHoldingRows(rows: Array<{
    schemeCode: string | null
    schemeName: string
    units: string
    nav: string
    marketValue: string
}>) {
    const chain = {
        from: vi.fn(() => chain),
        where: vi.fn(() => chain),
        orderBy: vi.fn(() => Promise.resolve(rows)),
    }
    mockState.db.select.mockReturnValueOnce(chain)
}

function mockSnapshots(rows: Array<{ asOfDate: string; totalValue: string; realReturnAnnualized: string | null }>) {
    const chain = {
        from: vi.fn(() => chain),
        where: vi.fn(() => chain),
        orderBy: vi.fn(() => Promise.resolve(rows)),
    }
    mockState.db.select.mockReturnValueOnce(chain)
}

function mockFactsheetReturns(rows: Array<{ scheme_code: string; chunk_text: string; factsheet_date: string }>) {
    mockState.db.execute.mockResolvedValue({ rows })
}

const expectedAgents = [
    'Portfolio Analyst',
    'Inflation Analyst',
    'Performance Analyst',
    'Risk Analyst',
    'Copilot',
]

describe('PortfolioPage compact AI Workspace', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mockState.db.query.userProfile.findFirst.mockResolvedValue({
            age: 35,
            inflationRate: '0.069',
            inflationConfidence: 'medium',
        })
        mockState.getLatestInsight.mockResolvedValue({
            id: 'insight-1',
            userId: 'user-123',
            casUploadId: null,
            template: 'personal_inflation_vs_cpi',
            title: 'Your personal inflation rate',
            body: 'Your personal inflation rate is 6.90%, 0.90% above the latest RBI/CPI estimate.',
            data: {},
            generatedAt: new Date().toISOString(),
        })
        mockState.getAllocationForUser.mockResolvedValue({
            ok: true,
            data: {
                buckets: [
                    { bucket: 'Equity - Large Cap', value: 500000, weight: 0.5, holdingCount: 1 },
                    { bucket: 'Debt', value: 500000, weight: 0.5, holdingCount: 1 },
                ],
                totalValue: 1000000,
                topHoldings: [],
                unknownWeight: 0,
            },
        })
    })

    afterEach(() => {
        cleanup()
    })

    it('renders the compact AgentActivityPanel with all expected agent names', async () => {
        mockHoldingRows([
            {
                schemeCode: 'SC001',
                schemeName: 'Test Large Cap Fund',
                units: '100',
                nav: '5000',
                marketValue: '500000',
            },
            {
                schemeCode: 'SC002',
                schemeName: 'Test Debt Fund',
                units: '100',
                nav: '5000',
                marketValue: '500000',
            },
        ])
        mockFactsheetReturns([
            { scheme_code: 'SC001', chunk_text: '1 year return 12%', factsheet_date: '2026-07-01' },
            { scheme_code: 'SC002', chunk_text: '1 year return 7%', factsheet_date: '2026-07-01' },
        ])
        mockSnapshots([])

        const Page = await PortfolioPage()
        render(Page)

        expect(screen.getByTestId('portfolio-workspace-panel')).toBeInTheDocument()

        for (const agent of expectedAgents) {
            expect(screen.getByText(agent)).toBeInTheDocument()
        }

        expect(screen.queryByTestId('activity-section')).not.toBeInTheDocument()
    })

    it('uses value-weighted coverage in the workspace', async () => {
        mockHoldingRows([
            { schemeCode: 'SC001', schemeName: 'Covered Fund', units: '1', nav: '100', marketValue: '900000' },
            { schemeCode: 'SC002', schemeName: 'Uncovered Fund', units: '1', nav: '100', marketValue: '100000' },
        ])
        mockFactsheetReturns([
            { scheme_code: 'SC001', chunk_text: '1 year return 12%', factsheet_date: '2026-07-01' },
        ])
        mockSnapshots([])

        render(await PortfolioPage())

        const panel = screen.getByTestId('portfolio-workspace-panel')
        fireEvent.click(within(panel).getByRole('button', { name: 'Performance Analyst card, Complete' }))
        expect(within(panel).getByText('90%')).toBeInTheDocument()
        expect(within(panel).queryByText('50%')).not.toBeInTheDocument()
    })

    it('renders the compact panel even when there is no insight', async () => {
        mockState.getLatestInsight.mockResolvedValue(null)
        mockHoldingRows([
            {
                schemeCode: 'SC001',
                schemeName: 'Test Large Cap Fund',
                units: '100',
                nav: '5000',
                marketValue: '500000',
            },
        ])
        mockFactsheetReturns([])
        mockSnapshots([])

        const Page = await PortfolioPage()
        render(Page)

        expect(screen.getByTestId('portfolio-workspace-panel')).toBeInTheDocument()

        for (const agent of expectedAgents) {
            expect(screen.getByText(agent)).toBeInTheDocument()
        }
    })
    it('keeps portfolio identity and returns before insight and the secondary workspace', async () => {
        mockHoldingRows([{ schemeCode: 'SC001', schemeName: 'Test Fund', units: '1', nav: '100', marketValue: '100' }])
        mockFactsheetReturns([])
        mockSnapshots([])
        render(await PortfolioPage())
        const title = screen.getByRole('heading', { name: 'Portfolio', level: 1 })
        const returns = screen.getByRole('region', { name: 'Returns and purchasing power' })
        const insight = screen.getByTestId('insight-card')
        const panel = screen.getByTestId('portfolio-workspace-panel')
        expect(title.compareDocumentPosition(returns) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(returns.compareDocumentPosition(insight) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(insight.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(screen.getByRole('link', { name: 'Update CAS' })).toHaveAttribute('href', '/portfolio/upload')
        expect(screen.getByRole('link', { name: 'Equity →' })).toHaveAttribute('href', '/portfolio/equity')
        expect(screen.getAllByRole('main')).toHaveLength(1)
    })

    it('keeps equity discoverable with no mutual-fund holdings', async () => {
        mockHoldingRows([])
        render(await PortfolioPage())
        expect(screen.getByText('No holdings yet')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Equity →' })).toHaveAttribute('href', '/portfolio/equity')
        expect(screen.getByRole('link', { name: 'Upload CAS PDF →' })).toHaveAttribute('href', '/portfolio/upload')
        expect(mockState.getAllocationForUser).not.toHaveBeenCalled()
    })

    it('exposes partial failures with reload recovery, retains holdings and hides fallback zero exposure', async () => {
        mockHoldingRows([{ schemeCode: 'SC001', schemeName: 'Retained Fund', units: '1', nav: '100', marketValue: '100' }])
        mockFactsheetReturns([])
        mockSnapshots([])
        mockState.getLatestInsight.mockRejectedValue(new Error('private database detail'))
        mockState.getAllocationForUser.mockRejectedValue(new Error('private database detail'))
        render(await PortfolioPage())
        expect(screen.getByText('Portfolio insight unavailable')).toBeInTheDocument()
        expect(screen.getByText('Allocation unavailable')).toBeInTheDocument()
        expect(screen.getByRole('rowheader', { name: 'Retained Fund' })).toBeInTheDocument()
        expect(screen.getAllByRole('link', { name: 'Reload portfolio to retry' })).toHaveLength(2)
        expect(screen.queryByText('0.0%')).not.toBeInTheDocument()
        expect(screen.queryByText(/private database detail/)).not.toBeInTheDocument()
        expect(screen.queryByText('No portfolio insight is available yet.')).not.toBeInTheDocument()
        expect(screen.getByTestId('portfolio-workspace-panel')).toHaveTextContent('Portfolio partially available')
    })

    it('preserves low confidence, missing coverage and stale-source safeguards', async () => {
        mockHoldingRows([{ schemeCode: 'SC001', schemeName: 'Stale Fund', units: '1', nav: '100', marketValue: '100' }])
        mockFactsheetReturns([{ scheme_code: 'SC001', chunk_text: '1 year return 12%', factsheet_date: '2020-01-01' }])
        mockSnapshots([{ asOfDate: '2026-01-01', totalValue: '100', realReturnAnnualized: '0.02' }])
        mockState.db.query.userProfile.findFirst.mockResolvedValue({ age: 35, inflationRate: '0.069', inflationConfidence: 'low' })
        render(await PortfolioPage())
        expect(screen.getByTestId('freshness-warning')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Complete onboarding →' })).toHaveAttribute('href', '/onboarding')
        expect(screen.getByText(/Reference equity band/)).toBeInTheDocument()
        expect(screen.getByText(/not your personal cost-basis return/)).toBeInTheDocument()
        expect(screen.getByText('2.00%', { selector: 'span' })).toBeInTheDocument()
    })

    it('renders the portfolio insight as an interactive RecommendationCard', async () => {
        const push = vi.fn()
        vi.mocked(useRouter).mockReturnValue({ push } as unknown as ReturnType<typeof useRouter>)
        mockHoldingRows([{
            schemeCode: 'SC001',
            schemeName: 'Test Large Cap Fund',
            units: '100',
            nav: '5000',
            marketValue: '500000',
        }])
        mockFactsheetReturns([{ scheme_code: 'SC001', chunk_text: '1 year return 12%', factsheet_date: '2026-07-01' }])
        mockSnapshots([])

        const user = userEvent.setup()
        render(await PortfolioPage())

        const insight = screen.getByTestId('insight-card')
        expect(insight).toBeInTheDocument()
        expect(within(insight).getByRole('heading', { name: /your personal inflation rate/i })).toBeInTheDocument()
        expect(within(insight).getByText(/educational insight, not investment advice/i)).toBeInTheDocument()
        expect(within(insight).getByRole('button', { name: /ask about this in chat/i })).toBeInTheDocument()

        await user.click(within(insight).getByRole('button', { name: /ask about this in chat/i }))
        expect(push).toHaveBeenCalledWith('/chat')
    })
})
