import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AgentCard } from '@/components/agent-card'
import { ActivityFeed } from '@/components/activity-feed'
import { EvidenceChip } from '@/components/evidence-chip'
import { AgentAvatar } from '@/components/agent-avatar'
import type { ActivityItem, AgentName, AgentState, AgentStatus } from '@/lib/contracts/agent-events'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

const agent: AgentState = {
    name: 'Portfolio Analyst', status: 'working', currentTask: 'Reviewing the supplied holdings',
    evidence: [{ label: 'Source', value: 'Complete official source value', href: '/portfolio' }],
    nextStep: 'Compare sector exposure', progress: 37.5,
}
const first: ActivityItem = { id: '1', agent: 'Copilot', timestamp: new Date('2026-07-26T10:42:03Z'), message: 'Started analysis' }
const second: ActivityItem = { ...first, id: '2', agent: 'Portfolio Analyst', message: 'Loaded holdings', evidence: agent.evidence }

function dimensions(feed: HTMLElement) {
    Object.defineProperties(feed, {
        scrollHeight: { configurable: true, value: 1000 },
        clientHeight: { configurable: true, value: 200 },
    })
}

describe('Evidence and agent disclosures', () => {
    it('removes closed descendants from keyboard navigation and preserves focus on the trigger', async () => {
        const user = userEvent.setup()
        render(<><AgentCard agent={agent} /><button>After card</button></>)
        const trigger = screen.getByRole('button', { name: 'Portfolio Analyst card, Working' })
        expect(screen.queryByRole('link')).not.toBeInTheDocument()
        expect(document.getElementById(trigger.getAttribute('aria-controls')!)).toHaveAttribute('hidden')
        await user.tab()
        expect(trigger).toHaveFocus()
        await user.tab()
        expect(screen.getByRole('button', { name: 'After card' })).toHaveFocus()
        await user.click(trigger)
        expect(screen.getByTestId('agent-next-step')).toBeVisible()
        await user.tab()
        expect(screen.getByRole('link')).toHaveFocus()
        await user.click(trigger)
        expect(trigger).toHaveFocus()
        await user.tab()
        expect(screen.getByRole('button', { name: 'After card' })).toHaveFocus()
    })

    it('keeps full values visible without hover and secures new-tab sources', () => {
        const value = 'OfficialSourceIdentifier'.repeat(20)
        const { container } = render(<EvidenceChip evidence={{ label: 'Source', value, href: 'https://example.com/factsheet' }} />)
        expect(screen.getByText(value)).toBeVisible()
        expect(container.querySelector('[title], .truncate')).toBeNull()
        const link = screen.getByRole('link', { name: /opens in a new tab/ })
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    })

    it.each(['javascript:alert(1)', 'data:text/html,test', 'vbscript:msgbox(1)', 'java\nscript:alert(1)', 'https://[invalid'])('does not activate unsafe source %s', (href) => {
        render(<EvidenceChip evidence={{ label: 'Source', value: 'Preserved value', href }} />)
        expect(screen.queryByRole('link')).not.toBeInTheDocument()
        expect(screen.getByText('Preserved value')).toBeVisible()
    })

    it.each(['working', 'complete', 'queued', 'waiting', 'idle'] as AgentStatus[])('preserves the %s status', (status) => {
        render(<AgentCard agent={{ ...agent, status }} />)
        expect(screen.getByRole('button', { name: `Portfolio Analyst card, ${status[0].toUpperCase()}${status.slice(1)}` })).toBeVisible()
    })

    it('shows only supplied valid progress and never invents completion', () => {
        const { rerender } = render(<AgentCard agent={agent} />)
        expect(screen.getByText('Reported progress: 37.5%')).toBeVisible()
        for (const progress of [undefined, NaN, Infinity, -1, 101]) {
            rerender(<AgentCard agent={{ ...agent, status: 'complete', progress }} />)
            expect(screen.queryByText(/Reported progress:/)).not.toBeInTheDocument()
        }
        rerender(<AgentCard agent={{ ...agent, progress: 0 }} />)
        expect(screen.getByText('Reported progress: 0%')).toBeVisible()
    })

    it.each([
        ['Portfolio Analyst', 'PA'], ['Inflation Analyst', 'IA'], ['Performance Analyst', 'PF'],
        ['Fund Research Agent', 'FR'], ['Risk Analyst', 'RA'], ['Copilot', 'CP'],
    ] as [AgentName, string][])('preserves identity for %s', (name, initials) => {
        render(<AgentAvatar name={name} />)
        expect(screen.getByLabelText(name)).toHaveTextContent(initials)
    })
})

describe('Observed activity', () => {
    it('preserves chronology, timestamp and evidence outside the live region', () => {
        render(<ActivityFeed items={[first, second]} />)
        const list = screen.getByRole('list')
        expect(list.children[0]).toHaveTextContent(first.message)
        expect(list.children[1]).toHaveTextContent(second.message)
        expect(list.querySelector('time')).toHaveAttribute('datetime', first.timestamp.toISOString())
        expect(screen.getByRole('link')).toHaveTextContent('Complete official source value')
        expect(screen.getByRole('status')).toBeEmptyDOMElement()
        expect(list.closest('[aria-live]')).toBeNull()
    })

    it('respects scroll-away, announces only new activity and offers explicit catch-up', () => {
        const { rerender } = render(<ActivityFeed items={[first]} />)
        const feed = screen.getByRole('region', { name: 'Agent activity feed' })
        dimensions(feed)
        feed.scrollTop = 100
        fireEvent.scroll(feed)
        rerender(<ActivityFeed items={[first, second]} />)
        expect(feed.scrollTop).toBe(100)
        expect(screen.getByRole('status')).toHaveTextContent('1 new activity update. Portfolio Analyst: Loaded holdings')
        expect(screen.getByRole('status')).not.toHaveTextContent('Started analysis')
        fireEvent.click(screen.getByRole('button', { name: 'Show 1 new activity update' }))
        expect(feed.scrollTop).toBe(1000)
        expect(feed).toHaveFocus()
        expect(screen.queryByRole('button')).not.toBeInTheDocument()
        rerender(<ActivityFeed items={[{ ...first }, { ...second }]} />)
        expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('follows new events near the end without scrolling ancestors or using motion', () => {
        const pageScroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView')
        const { rerender } = render(<ActivityFeed items={[first]} />)
        const feed = screen.getByRole('region', { name: 'Agent activity feed' })
        dimensions(feed)
        feed.scrollTop = 780
        fireEvent.scroll(feed)
        rerender(<ActivityFeed items={[first, second]} />)
        expect(feed.scrollTop).toBe(1000)
        expect(pageScroll).not.toHaveBeenCalled()
    })

    it('does not move a reader focused on evidence, even near the end', () => {
        const { rerender } = render(<ActivityFeed items={[second]} />)
        const feed = screen.getByRole('region', { name: 'Agent activity feed' })
        dimensions(feed)
        feed.scrollTop = 800
        fireEvent.scroll(feed)
        screen.getByRole('link').focus()
        rerender(<ActivityFeed items={[second, { ...first, id: '3' }]} />)
        expect(feed.scrollTop).toBe(800)
        expect(screen.getByRole('link')).toHaveFocus()
        expect(screen.getByRole('button', { name: 'Show 1 new activity update' })).toBeVisible()
    })
})
