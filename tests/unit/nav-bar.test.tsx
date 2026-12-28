import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NavBar from '@/components/nav-bar'
import { usePathname, useRouter } from 'next/navigation'

vi.mock('next/navigation', () => ({
    usePathname: vi.fn(),
    useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

describe('NavBar', () => {
    beforeEach(() => {
        vi.mocked(usePathname).mockReturnValue('/')
    })

    afterEach(() => {
        cleanup()
        document.documentElement.style.removeProperty('--nav-rail-width')
    })

    it('renders skip link and brand home link', () => {
        render(<NavBar />)
        expect(screen.getByRole('link', { name: /skip to main content/i })).toBeInTheDocument()
        expect(screen.getAllByLabelText(/pf copilot home/i)[0]).toBeInTheDocument()
    })

    it('marks the current page with aria-current', () => {
        vi.mocked(usePathname).mockReturnValue('/portfolio/upload')
        render(<NavBar />)
        const activeLink = document.querySelector('nav a[aria-current="page"]')
        expect(activeLink).toHaveTextContent('Upload CAS')
    })

    it('opens and closes the mobile drawer', () => {
        vi.mocked(usePathname).mockReturnValue('/chat')
        render(<NavBar />)
        const openButton = document.querySelector('header button[aria-label="Open navigation"]') as HTMLButtonElement
        fireEvent.click(openButton)
        expect(screen.getByRole('dialog', { name: /navigation/i })).toBeInTheDocument()
        const closeButton = screen.getByRole('button', { name: /close navigation/i })
        fireEvent.click(closeButton)
        expect(screen.queryByRole('dialog', { name: /navigation/i })).not.toBeInTheDocument()
    })

    it('keeps all primary destinations reachable', () => {
        render(<NavBar />)
        const desktopNav = document.querySelector('nav[aria-label="Primary"]')
        expect(desktopNav?.querySelector('a[href="/onboarding"]')).toBeInTheDocument()
        expect(desktopNav?.querySelector('a[href="/portfolio"]')).toBeInTheDocument()
        expect(desktopNav?.querySelector('a[href="/portfolio/upload"]')).toBeInTheDocument()
        expect(desktopNav?.querySelector('a[href="/chat"]')).toBeInTheDocument()
    })

    it('toggles desktop rail collapse and updates css variable', () => {
        render(<NavBar />)
        const desktopNav = document.querySelector('nav[aria-label="Primary"]') as HTMLElement
        const collapseButton = within(desktopNav).getByRole('button', { name: /collapse navigation/i })
        expect(collapseButton).toBeInTheDocument()
        fireEvent.click(collapseButton)
        expect(within(desktopNav).getByRole('button', { name: /expand navigation/i })).toBeInTheDocument()
        expect(document.documentElement.style.getPropertyValue('--nav-rail-width')).toBe('4rem')
        fireEvent.click(within(desktopNav).getByRole('button', { name: /expand navigation/i }))
        expect(within(desktopNav).getByRole('button', { name: /collapse navigation/i })).toBeInTheDocument()
        expect(document.documentElement.style.getPropertyValue('--nav-rail-width')).toBe('14rem')
    })

    it('preserves accessible labels when rail is collapsed', () => {
        render(<NavBar />)
        const desktopNav = document.querySelector('nav[aria-label="Primary"]') as HTMLElement
        fireEvent.click(within(desktopNav).getByRole('button', { name: /collapse navigation/i }))
        const chatLink = within(desktopNav).getByRole('link', { name: /chat/i })
        expect(chatLink).toHaveAttribute('aria-label', 'Chat')
        expect(chatLink.querySelector('span.sr-only')).toHaveTextContent('Chat')
    })

    it('opens the command palette from the mobile search button', async () => {
        const user = userEvent.setup()
        render(<NavBar />)
        const searchButton = within(screen.getByRole('banner')).getByRole('button', { name: /search/i })
        await user.click(searchButton)
        expect(screen.getByRole('textbox', { name: /search pages and actions/i })).toBeInTheDocument()
        expect(screen.getByRole('option', { name: /portfolio/i })).toBeInTheDocument()
    })

    it('opens the command palette with Cmd+K and closes on Escape', async () => {
        const user = userEvent.setup()
        render(<NavBar />)
        await user.keyboard('{Meta>}k{/Meta}')
        expect(screen.getByRole('textbox', { name: /search pages and actions/i })).toBeInTheDocument()
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('textbox', { name: /search pages and actions/i })).not.toBeInTheDocument()
    })

    it('navigates when a command palette item is selected', async () => {
        const user = userEvent.setup()
        const push = vi.fn()
        vi.mocked(useRouter).mockReturnValue({ push } as unknown as ReturnType<typeof useRouter>)
        render(<NavBar />)
        await user.click(within(screen.getByRole('banner')).getByRole('button', { name: /search/i }))
        await user.click(screen.getByRole('option', { name: /chat/i }))
        expect(push).toHaveBeenCalledWith('/chat')
        expect(screen.queryByRole('textbox', { name: /search pages and actions/i })).not.toBeInTheDocument()
    })
})
