import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { PortfolioTimelineChart } from '@/components/portfolio-timeline-chart'
import { PortfolioAllocationChart } from '@/components/portfolio-allocation-chart'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const point = (date: string, value: number, real: number | null = null) => ({ as_of_date: date, total_value: value, real_return_annualized: real })

function expectFiniteGeometry(container: HTMLElement) {
    for (const element of container.querySelectorAll('path, circle, line, svg')) {
        for (const attribute of ['d', 'cx', 'cy', 'x1', 'x2', 'y1', 'y2', 'viewBox']) {
            expect(element.getAttribute(attribute) ?? '').not.toMatch(/NaN|Infinity/)
        }
    }
}

describe('Portfolio timeline', () => {
    it('distinguishes no history from a recorded zero', () => {
        const { rerender } = render(<PortfolioTimelineChart data={[]} />)
        expect(screen.getByText(/No snapshots yet/)).toBeInTheDocument()
        expect(screen.queryByRole('img')).not.toBeInTheDocument()
        rerender(<PortfolioTimelineChart data={[point('2026-01-01', 0)]} />)
        expect(screen.getByText(/One snapshot is available/, { selector: 'p' })).toBeInTheDocument()
        expect(screen.getByRole('img')).toHaveAccessibleName(/Portfolio value over time/)
        fireEvent.click(screen.getByText(/View snapshot data/))
        expect(within(screen.getByRole('table')).getByText('₹0')).toBeInTheDocument()
    })

    it.each([
        [point('2026-01-01', 0), point('2026-02-01', 0)],
        [point('2026-01-01', 100), point('2026-01-01', 200)],
        [point('2026-01-01', 100)],
        [point('2026-01-01', 100), point('2026-02-01', 100)],
    ])('renders finite geometry for edge history %j', (...data) => {
        const { container } = render(<PortfolioTimelineChart data={data} />)
        expectFiniteGeometry(container)
    })

    it('does not draw a trend for equal dates and retains every exact observation', () => {
        const { container } = render(<PortfolioTimelineChart data={[point('2026-01-01', 123456.78, -0.0123), point('2026-01-01', 0)]} />)
        expect(screen.getByText(/Snapshots share one date/, { selector: 'p' })).toBeInTheDocument()
        expect(container.querySelector('path')).toBeNull()
        fireEvent.click(screen.getByText(/View snapshot data/))
        const table = screen.getByRole('table')
        expect(within(table).getByText('₹1,23,456.78')).toBeInTheDocument()
        expect(within(table).getByText('-1.23%')).toBeInTheDocument()
        expect(within(table).getByText('—')).toBeInTheDocument()
        expect(within(table).getAllByText('2026-01-01')).toHaveLength(2)
    })

    it('thins dense date labels, resizes without scaling down text, and disconnects', () => {
        let resize: ResizeObserverCallback = () => { }
        const disconnect = vi.fn()
        vi.stubGlobal('ResizeObserver', class {
            constructor(callback: ResizeObserverCallback) { resize = callback }
            observe = vi.fn()
            disconnect = disconnect
        })
        const data = Array.from({ length: 28 }, (_, i) => point(`2026-01-${String(i + 1).padStart(2, '0')}`, i * 100))
        const { container, unmount } = render(<PortfolioTimelineChart data={data} />)
        act(() => resize([{ contentRect: { width: 280 } } as ResizeObserverEntry], {} as ResizeObserver))
        expect(screen.getByRole('img')).toHaveAttribute('viewBox', '0 0 280 240')
        expect(container.querySelectorAll('svg text')).toHaveLength(5)
        expect(container.querySelectorAll('circle')).toHaveLength(28)
        expectFiniteGeometry(container)
        unmount()
        expect(disconnect).toHaveBeenCalledOnce()
    })
})

describe('Portfolio allocation', () => {
    it('distinguishes empty data and all-zero categories', () => {
        const { rerender } = render(<PortfolioAllocationChart buckets={[]} totalValue={0} />)
        expect(screen.getByText('No allocation data available.')).toBeInTheDocument()
        rerender(<PortfolioAllocationChart buckets={[{ bucket: 'Debt', value: 0, weight: 0, holdingCount: 1 }]} totalValue={0} />)
        expect(screen.getByText(/Total value is zero/)).toBeInTheDocument()
        expect(screen.queryByRole('img')).not.toBeInTheDocument()
        expect(within(screen.getByRole('table')).getByText('₹0')).toBeInTheDocument()
    })

    it('renders a full circle for one 100% category and retains precise values', () => {
        const { container } = render(<PortfolioAllocationChart buckets={[{ bucket: 'Debt', value: 123456.78, weight: 1, holdingCount: 3 }]} totalValue={123456.78} />)
        expect(screen.getByRole('img')).toHaveAccessibleName('Portfolio allocation by category')
        expect(container.querySelector('svg > circle')).toHaveAttribute('r', '98')
        expect(container.querySelector('path')).toBeNull()
        const table = within(screen.getByRole('table'))
        expect(table.getByText('₹1,23,456.78')).toBeInTheDocument()
        expect(table.getByText('100.0%')).toBeInTheDocument()
        expect(table.getByText('3')).toBeInTheDocument()
        expectFiniteGeometry(container)
    })

    it('keeps full category names, zero categories, source weights and ordering without mutating props', () => {
        const buckets = [
            { bucket: 'Uncategorized', value: 0, weight: 0, holdingCount: 1 },
            { bucket: 'Equity - Multi/ Flexi/ Focused', value: 25, weight: 0.25, holdingCount: 2 },
            { bucket: 'Debt', value: 75, weight: 0.75, holdingCount: 3 },
        ]
        const { container } = render(<PortfolioAllocationChart buckets={buckets} totalValue={100} />)
        const names = screen.getAllByRole('rowheader').map((cell) => cell.textContent)
        expect(names).toEqual(['Debt', 'Equity - Multi/ Flexi/ Focused', 'Uncategorized'])
        expect(buckets[0].bucket).toBe('Uncategorized')
        expect(screen.getByText('25.0%')).toBeInTheDocument()
        expect(container.querySelectorAll('path')).toHaveLength(2)
        expectFiniteGeometry(container)
    })
})
