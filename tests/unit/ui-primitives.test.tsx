import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'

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
