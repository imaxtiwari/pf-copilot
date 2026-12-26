import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react'
import NavBar from '@/components/nav-bar'
import { usePathname } from 'next/navigation'

vi.mock('next/navigation', () => ({
    usePathname: vi.fn(),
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
})
