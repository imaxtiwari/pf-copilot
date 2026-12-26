import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { CommandSearch } from '@/components/ui/command-search'
import { SelectionActions } from '@/components/ui/selection-actions'
import { TaskPlan } from '@/components/ui/task-plan'

afterEach(() => {
    cleanup()
})

describe('PageHeader', () => {
    it('renders title and subtitle', () => {
        render(<PageHeader title="Portfolio" subtitle="Your holdings" />)
        expect(screen.getByRole('heading', { name: /portfolio/i })).toBeInTheDocument()
        expect(screen.getByText(/your holdings/i)).toBeInTheDocument()
    })

    it('renders children in the header actions area', () => {
        render(<PageHeader title="Portfolio"><button>Action</button></PageHeader>)
        expect(screen.getByRole('button', { name: /action/i })).toBeInTheDocument()
    })
})

describe('StatusMessage', () => {
    it.each([
        ['info', 'region'],
        ['success', 'region'],
        ['warning', 'region'],
        ['error', 'alert'],
        ['pending', 'status'],
    ] as const)('uses role %s for tone %s', (tone, expectedRole) => {
        const { container } = render(<StatusMessage tone={tone}>Message</StatusMessage>)
        const root = container.querySelector('[role]')
        expect(root).toHaveAttribute('role', expectedRole)
        expect(root).toHaveTextContent('Message')
    })

    it('renders title and body', () => {
        render(<StatusMessage tone="info" title="Heads up">Details</StatusMessage>)
        expect(screen.getByText(/heads up/i)).toBeInTheDocument()
        expect(screen.getByText(/details/i)).toBeInTheDocument()
    })
})

describe('LoadingIndicator', () => {
    it('announces loading status', () => {
        const { container } = render(<LoadingIndicator label="Parsing PDF…" />)
        expect(container.querySelector('[role="status"]')).toHaveTextContent('Parsing PDF…')
    })

    it('renders shimmer grid by default', () => {
        const { container } = render(<LoadingIndicator label="Thinking…" />)
        const grid = container.querySelector('.inline-grid')
        expect(grid).toBeInTheDocument()
        const cells = grid?.querySelectorAll('[class*="animate-pulse-dot"]') ?? []
        expect(cells.length).toBeGreaterThan(0)
    })

    it('can render the dot variant', () => {
        const { container } = render(<LoadingIndicator label="Loading…" variant="dots" />)
        const dots = container.querySelectorAll('.rounded-full')
        expect(dots.length).toBe(3)
    })
})

describe('CommandSearch', () => {
    const items = [
        { id: '1', label: 'Forecast summer demand' },
        { id: '2', label: 'Find suppliers' },
        { id: '3', label: 'Draft launch plan', shortcut: '⌘K' },
    ]

    it('renders input and all items by default', () => {
        render(<CommandSearch items={items} />)
        expect(screen.getByRole('textbox')).toBeInTheDocument()
        items.forEach((item) => {
            const name = item.shortcut ? `${item.label} ${item.shortcut}` : item.label
            expect(screen.getByRole('option', { name })).toBeInTheDocument()
        })
    })

    it('filters items as the user types', async () => {
        const user = userEvent.setup()
        render(<CommandSearch items={items} />)
        await user.type(screen.getByRole('textbox'), 'suppliers')
        expect(screen.getByRole('option', { name: /find suppliers/i })).toBeInTheDocument()
        expect(screen.queryByRole('option', { name: /forecast/i })).not.toBeInTheDocument()
    })

    it('shows empty state when no items match', async () => {
        const user = userEvent.setup()
        render(<CommandSearch items={items} emptyLabel="Nothing matches." />)
        await user.type(screen.getByRole('textbox'), 'xyz')
        expect(screen.getByRole('status')).toHaveTextContent('Nothing matches.')
    })

    it('calls onSelect when an item is clicked', async () => {
        const user = userEvent.setup()
        const onSelect = vi.fn()
        render(<CommandSearch items={items} onSelect={onSelect} />)
        await user.click(screen.getByRole('option', { name: /draft launch plan/i }))
        expect(onSelect).toHaveBeenCalledWith(items[2])
    })

    it('calls onSelect on Enter with the active item', async () => {
        const user = userEvent.setup()
        const onSelect = vi.fn()
        render(<CommandSearch items={items} onSelect={onSelect} />)
        await user.type(screen.getByRole('textbox'), '{enter}')
        expect(onSelect).toHaveBeenCalledWith(items[0])
    })
})

describe('SelectionActions', () => {
    it('renders the highlighted text and all action buttons', () => {
        render(<SelectionActions text="Pistachio holds the top slot all weekend." />)
        expect(screen.getByText(/pistachio holds the top slot/i)).toBeInTheDocument()
        ;['Explain', 'Improve', 'Shorten', 'Tone', 'Grammar'].forEach((label) => {
            expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
        })
    })

    it('calls onAction with the action id and text', async () => {
        const user = userEvent.setup()
        const onAction = vi.fn()
        const text = 'Churn it first thing Saturday.'
        render(<SelectionActions text={text} onAction={onAction} />)
        await user.click(screen.getByRole('button', { name: /shorten/i }))
        expect(onAction).toHaveBeenCalledWith('shorten', text)
    })
})

describe('TaskPlan', () => {
    const steps = [
        { id: 'a', label: 'Pull last summer sales', status: 'completed' as const },
        { id: 'b', label: 'Compare weekends', status: 'running' as const },
        { id: 'c', label: 'Draft restock order', status: 'paused' as const, detail: 'Send 38 tubs to Frostline Supply.' },
    ]

    it('renders title, status summary, and steps', () => {
        render(<TaskPlan title="Restock pistachio" steps={steps} duration="0:12" />)
        expect(screen.getByRole('heading', { name: /restock pistachio/i })).toBeInTheDocument()
        expect(screen.getByText(/1 of 3 steps · 0:12/i)).toBeInTheDocument()
        steps.forEach((step) => {
            expect(screen.getByText(step.label)).toBeInTheDocument()
        })
    })

    it('calls onRun and onAddStep', async () => {
        const user = userEvent.setup()
        const onRun = vi.fn()
        const onAddStep = vi.fn()
        render(<TaskPlan title="Plan" steps={steps} onRun={onRun} onAddStep={onAddStep} />)
        await user.click(screen.getByRole('button', { name: /run plan/i }))
        await user.click(screen.getByRole('button', { name: /add step/i }))
        expect(onRun).toHaveBeenCalled()
        expect(onAddStep).toHaveBeenCalled()
    })

    it('calls onApproveStep for paused steps', async () => {
        const user = userEvent.setup()
        const onApproveStep = vi.fn()
        render(<TaskPlan title="Plan" steps={steps} onApproveStep={onApproveStep} />)
        await user.click(screen.getByRole('button', { name: /approve/i }))
        expect(onApproveStep).toHaveBeenCalledWith('c')
    })
})
