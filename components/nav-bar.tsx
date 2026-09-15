'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Menu } from 'lucide-react'
import { NavigationDrawer, longestActiveIndex, type NavItem } from '@/components/ui/navigation-drawer'

const NAV_LINKS: NavItem[] = [
  { label: 'Onboarding', href: '/onboarding' },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'Upload CAS', href: '/portfolio/upload' },
  { label: 'Chat', href: '/chat' },
] as const

export default function NavBar() {
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Mobile / tablet top bar */}
      <header className="border-b border-hairline bg-surface xl:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="font-editorial text-lg font-semibold text-primary hover:text-forest"
            aria-label="PF Copilot home"
          >
            PF Copilot
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Desktop rail */}
      <nav
        aria-label="Primary"
        className="fixed left-0 top-0 hidden h-dvh w-0 flex-col overflow-hidden border-r border-hairline bg-surface xl:flex xl:w-56"
      >
        <div className="border-b border-hairline px-4 py-4">
          <Link
            href="/"
            className="block font-editorial text-lg font-semibold text-primary hover:text-forest"
            aria-label="PF Copilot home"
          >
            PF Copilot
          </Link>
        </div>
        <ul className="flex flex-col gap-1 p-2">
          {NAV_LINKS.map(({ label, href }, index) => {
            const active = index === longestActiveIndex(NAV_LINKS, pathname)
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${active
                    ? 'bg-forest-subtle text-forest'
                    : 'text-secondary hover:bg-subtle hover:text-primary'
                    }`}
                >
                  {active ? (
                    <span
                      className="absolute left-0 top-1/2 hidden h-5 w-1 -translate-y-1/2 rounded-r bg-forest xl:block"
                      aria-hidden="true"
                    />
                  ) : null}
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <NavigationDrawer
        items={NAV_LINKS}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        brand="PF Copilot"
      />
    </>
  )
}
