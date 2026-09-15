import { useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AIWorkspaceShell } from '@/components/ai-workspace-shell'

afterEach(() => { cleanup(); vi.restoreAllMocks(); document.body.style.overflow = '' })

function viewport(desktop = false) {
    let change: (() => void) | undefined
    const media = {
        matches: desktop,
        addEventListener: vi.fn((_event, listener) => { change = listener }),
        removeEventListener: vi.fn(),
    }
    vi.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList)
    return (wide: boolean) => act(async () => { media.matches = wide; change?.() })
}

describe('AI workspace shell', () => {
    it('keeps one mounted tree closed by default and leaves the composer unobstructed', async () => {
        viewport()
        const mount = vi.fn()
        function Panel() {
            useEffect(mount, [])
            return <button>Evidence detail</button>
        }
        render(<AIWorkspaceShell panel={<Panel />}><textarea aria-label="Question" /></AIWorkspaceShell>)
        expect(screen.getAllByRole('main')).toHaveLength(1)
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Evidence detail' })).not.toBeInTheDocument()
        expect(screen.getByRole('textbox')).toBeVisible()
        expect(mount).toHaveBeenCalledTimes(1)
        const user = userEvent.setup()
        await user.click(screen.getByRole('button', { name: 'Show AI workspace' }))
        expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
        expect(screen.getAllByRole('button', { name: 'Evidence detail' })).toHaveLength(1)
        expect(screen.getByRole('button', { name: 'Close AI workspace' })).toHaveFocus()
        expect(document.body.style.overflow).toBe('hidden')
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Show AI workspace' })).toHaveFocus()
        expect(mount).toHaveBeenCalledTimes(1)
        expect(document.body.style.overflow).toBe('')
    })

    it('changes to a non-modal desktop panel without remounting or duplicating its content', async () => {
        const resize = viewport()
        const user = userEvent.setup()
        const { container } = render(<AIWorkspaceShell panel={<input aria-label="Evidence notes" />}><p>Conversation</p></AIWorkspaceShell>)
        await user.click(screen.getByRole('button', { name: 'Show AI workspace' }))
        const input = screen.getByRole('textbox')
        await user.type(input, 'Retained')
        await resize(true)
        expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-modal')
        expect(screen.getByRole('textbox')).toBe(input)
        expect(input).toHaveValue('Retained')
        expect(container.querySelectorAll('dialog')).toHaveLength(1)
        expect(document.body.style.overflow).toBe('')
        await user.click(screen.getByRole('button', { name: 'Hide AI workspace' }))
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Show AI workspace' }))
        await user.click(screen.getByRole('button', { name: 'Close AI workspace' }))
        expect(screen.getByRole('button', { name: 'Show AI workspace' })).toHaveFocus()
    })

    it('handles native cancel and restores body scrolling when unmounted open', async () => {
        viewport()
        const user = userEvent.setup()
        const { unmount } = render(<AIWorkspaceShell panel={<p>Activity</p>}><p>Conversation</p></AIWorkspaceShell>)
        await user.click(screen.getByRole('button', { name: 'Show AI workspace' }))
        fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
        expect(screen.getByRole('button', { name: 'Show AI workspace' })).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Show AI workspace' }))
        unmount()
        expect(document.body.style.overflow).toBe('')
    })
})
