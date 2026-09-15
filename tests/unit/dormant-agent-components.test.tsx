import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ConfidenceTrajectory } from '@/components/confidence-trajectory'
import { GoalHypothesisCard, type GoalHypothesis } from '@/components/goal-hypothesis-card'

// Isolated dormant fixtures: no route consumers or real pipeline requests.
vi.mock('recharts', () => ({
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    LineChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Line: ({ type, isAnimationActive }: { type: string; isAnimationActive: boolean }) => <span data-testid="trajectory-line" data-type={type} data-animated={String(isAnimationActive)} />,
    XAxis: () => null, YAxis: () => null, CartesianGrid: () => null,
    Tooltip: () => null, ReferenceLine: () => null, Dot: () => null,
}))

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const hypothesis: GoalHypothesis = {
    hypothesis_id: 'synthetic-hypothesis', generated_at: '2026-07-26T10:00:00Z',
    corpus_target_lakh: 125, corpus_target_year: 2042, goal_description: 'Education corpus',
    monthly_sip_required_lakh: 0.75, current_monthly_savings_lakh: 0.5,
    required_cagr_pct: 8.25, cagr_feasibility: 'AGGRESSIVE',
    assumed_expenses: { rent_lakh: 0.2, city_tier: 'Tier 1', dependents: 'Two' },
    risk_profile: 'MODERATE', strategy_framework: 'Educational simulation', confidence: 72,
    assumptions: [
        { field: 'Rent', value: '₹20,000 per month', reasoning: 'Estimated from the supplied housing information, not a confirmed expense.' },
        { field: 'Dependents', value: 'Two dependents with education expenses', reasoning: 'Full reasoning about household dependents and the model assumptions.' },
    ],
}
const point = {
    revisionCycle: 4, confidenceScore: 62.345,
    ariaFaults: { CRITICAL: 1, MAJOR: 2, MINOR: 3, OBSERVATION: 4 },
    timestamp: '2026-07-26T10:42:03Z', outcome: 'IN_PROGRESS',
}
function mockTrajectory(trajectory: unknown[]) {
    return vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ trajectory }) }))
}

describe('Dormant confidence trajectory', () => {
    it('distinguishes loading, empty and unavailable states', async () => {
        mockTrajectory([])
        const { rerender } = render(<ConfidenceTrajectory pipelineRunId="empty" />)
        expect(screen.getByRole('status')).toHaveTextContent('Loading confidence trajectory')
        expect(await screen.findByText('No draft data available yet.')).toBeVisible()
        vi.mocked(fetch).mockResolvedValueOnce({ ok: false } as Response)
        rerender(<ConfidenceTrajectory pipelineRunId="unavailable" />)
        expect(await screen.findByRole('alert')).toHaveTextContent('Error loading trajectory')
        expect(screen.queryByText('No draft data available yet.')).not.toBeInTheDocument()
    })

    it('preserves exact confidence, faults, outcomes and timestamps without hover', async () => {
        mockTrajectory([point])
        render(<ConfidenceTrajectory pipelineRunId="synthetic-run" />)
        const table = await screen.findByRole('table')
        expect(within(table).getByRole('cell', { name: '62.345' })).toBeVisible()
        for (const value of ['1', '2', '3', '4', point.timestamp, point.outcome]) {
            expect(within(table).getByRole('cell', { name: value })).toBeVisible()
        }
        expect(screen.getByTestId('trajectory-line')).toHaveAttribute('data-type', 'linear')
        expect(screen.getByTestId('trajectory-line')).toHaveAttribute('data-animated', 'false')
        expect(screen.getByText('Displayed approval reference: 60.')).toBeVisible()
        expect(fetch).toHaveBeenCalledWith('/api/pipeline/synthetic-run/trajectory', expect.objectContaining({ signal: expect.any(AbortSignal) }))
    })

    it.each([
        ['APPROVED', 'Pipeline converged in 3 recorded cycles'],
        ['REVISION', 'Revision requested at cycle 9'],
        ['DEADLOCK', 'Pipeline deadlocked at cycle 9'],
        ['FAILED', 'Pipeline failed at cycle 9'],
        ['IN_PROGRESS', 'Pipeline in progress (Cycle 9)'],
    ])('reports %s truthfully even when confidence falls', async (outcome, summary) => {
        mockTrajectory([{ ...point, revisionCycle: 1, confidenceScore: 80 }, { ...point, confidenceScore: 70 }, { ...point, revisionCycle: 9, confidenceScore: 40, outcome }])
        render(<ConfidenceTrajectory pipelineRunId="outcome" />)
        expect(await screen.findByText(summary)).toBeVisible()
        expect(screen.queryByText(/Pipeline is diverging/)).not.toBeInTheDocument()
    })

    it('ignores stale results after run changes and aborts on unmount', async () => {
        let resolveFirst!: (value: Response) => void
        const pending = new Promise<Response>((resolve) => { resolveFirst = resolve })
        const fetchMock = vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce({ ok: true, json: async () => ({ trajectory: [{ ...point, outcome: 'FAILED' }] }) })
        vi.stubGlobal('fetch', fetchMock)
        const { rerender, unmount } = render(<ConfidenceTrajectory pipelineRunId="first" />)
        const firstSignal = fetchMock.mock.calls[0][1].signal as AbortSignal
        rerender(<ConfidenceTrajectory pipelineRunId="second" />)
        expect(firstSignal.aborted).toBe(true)
        expect(await screen.findByText('Pipeline failed at cycle 4')).toBeVisible()
        await act(async () => { resolveFirst({ ok: true, json: async () => ({ trajectory: [] }) } as unknown as Response) })
        expect(screen.getByText('Pipeline failed at cycle 4')).toBeVisible()
        const secondSignal = fetchMock.mock.calls[1][1].signal as AbortSignal
        unmount()
        expect(secondSignal.aborted).toBe(true)
    })
})

describe('Dormant hypothesis corrections', () => {
    it('retains complete assumptions, figures and a neutral confirmation callback', () => {
        const onConfirm = vi.fn()
        const fetchMock = vi.fn()
        vi.stubGlobal('fetch', fetchMock)
        render(<GoalHypothesisCard hypothesis={hypothesis} pipelineRunId="synthetic" onConfirm={onConfirm} />)
        for (const assumption of hypothesis.assumptions) {
            expect(screen.getByText(assumption.value)).toBeVisible()
            expect(screen.getByText(assumption.reasoning)).toBeVisible()
        }
        for (const value of ['₹125 Lakhs', '2042', '8.3%', '₹0.75L /mo', '₹0.50L /mo', '72%']) {
            expect(screen.getByText(value)).toBeVisible()
        }
        expect(screen.queryByText(/build portfolio/i)).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Confirm assumptions' }))
        expect(onConfirm).toHaveBeenCalledExactlyOnceWith([])
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('preserves saved edits, cancellation, full correction strings and trimmed feedback', async () => {
        const onConfirm = vi.fn()
        render(<GoalHypothesisCard hypothesis={hypothesis} pipelineRunId="synthetic" onConfirm={onConfirm} />)
        fireEvent.click(screen.getByRole('button', { name: 'Edit Rent' }))
        fireEvent.change(screen.getByRole('textbox', { name: 'Value for Rent' }), { target: { value: '₹15,000 per month' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save Rent' }))
        await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Rent' })).toHaveFocus())
        fireEvent.click(screen.getByRole('button', { name: 'Edit Rent' }))
        expect(screen.getByRole('textbox', { name: 'Value for Rent' })).toHaveValue('₹15,000 per month')
        fireEvent.change(screen.getByRole('textbox', { name: 'Value for Rent' }), { target: { value: 'Unsaved correction' } })
        fireEvent.click(screen.getByRole('button', { name: 'Cancel editing Rent' }))
        expect(screen.getByText('₹15,000 per month')).toBeVisible()
        expect(screen.queryByText('Unsaved correction')).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Add additional comments or corrections' }))
        fireEvent.change(screen.getByRole('textbox', { name: 'Additional Comments / Corrections' }), { target: { value: '  Housing is shared.  ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Confirm with corrections' }))
        expect(onConfirm).toHaveBeenCalledExactlyOnceWith([
            'Rent: was "₹20,000 per month", now "₹15,000 per month"', 'User feedback: Housing is shared.',
        ])
    })

    it('keeps existing unchanged/empty edit semantics and clears hidden feedback', async () => {
        const onConfirm = vi.fn()
        render(<GoalHypothesisCard hypothesis={hypothesis} pipelineRunId="synthetic" onConfirm={onConfirm} />)
        fireEvent.click(screen.getByRole('button', { name: 'Edit Rent' }))
        fireEvent.change(screen.getByRole('textbox', { name: 'Value for Rent' }), { target: { value: `  ${hypothesis.assumptions[0].value}  ` } })
        fireEvent.click(screen.getByRole('button', { name: 'Save Rent' }))
        fireEvent.click(screen.getByRole('button', { name: 'Edit Dependents' }))
        fireEvent.change(screen.getByRole('textbox', { name: 'Value for Dependents' }), { target: { value: '' } })
        fireEvent.click(screen.getByRole('button', { name: 'Save Dependents' }))
        fireEvent.click(screen.getByRole('button', { name: 'Add additional comments or corrections' }))
        fireEvent.change(screen.getByRole('textbox', { name: 'Additional Comments / Corrections' }), { target: { value: 'Discard this feedback' } })
        fireEvent.click(screen.getByRole('button', { name: 'Hide' }))
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
        await waitFor(() => expect(screen.getByRole('button', { name: 'Add additional comments or corrections' })).toHaveFocus())
        fireEvent.click(screen.getByRole('button', { name: 'Confirm with corrections' }))
        expect(onConfirm).toHaveBeenCalledExactlyOnceWith([])
        fireEvent.click(screen.getByRole('button', { name: 'Add additional comments or corrections' }))
        expect(screen.getByRole('textbox', { name: 'Additional Comments / Corrections' })).toHaveValue('')
    })
})
