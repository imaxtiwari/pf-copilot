'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, useCallback } from 'react'
import { Menu, ChevronLeft, ChevronRight, User, Briefcase, Upload, MessageSquare, Search } from 'lucide-react'
import { NavigationDrawer, longestActiveIndex, type NavItem } from '@/components/ui/navigation-drawer'
import { CommandSearch, type SearchItem } from '@/components/ui/command-search'

const ICONS = {
  Onboarding: User,
  Portfolio: Briefcase,
  'Upload CAS': Upload,
  Chat: MessageSquare,
} as const

const NAV_LINKS: NavItem[] = [
  { label: 'Onboarding', href: '/onboarding' },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'Upload CAS', href: '/portfolio/upload' },
  { label: 'Chat', href: '/chat' },
] as const

const SEARCH_ITEMS: SearchItem[] = [
  { id: 'home', label: 'Home', shortcut: 'H' },
  ...NAV_LINKS.map((item) => ({ id: item.href, label: item.label, href: item.href })),
]

export default function NavBar() {
  const pathname = usePathname()
  const router = useRouter()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    document.documentElement.style.setProperty('--nav-rail-width', collapsed ? '4rem' : '14rem')
  }, [collapsed])

  const openSearch = useCallback(() => setSearchOpen(true), [])
  const closeSearch = useCallback(() => setSearchOpen(false), [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
      if (event.key === 'Escape' && searchOpen) {
        event.preventDefault()
        closeSearch()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [searchOpen, closeSearch])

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
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              <Search size={20} aria-hidden="true" />
            </button>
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
        </div>
      </header>

      {/* Command palette */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[15vh] backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) closeSearch() }}
        >
          <div className="w-full max-w-lg">
            <CommandSearch
              items={SEARCH_ITEMS}
              placeholder="Search pages and actions…"
              onSelect={(item) => {
                closeSearch()
                if (item.href) router.push(item.href)
              }}
            />
          </div>
        </div>
      )}

      {/* Desktop rail */}
      <nav
        aria-label="Primary"
        className="fixed left-0 top-0 hidden h-dvh flex-col overflow-hidden border-r border-hairline bg-surface transition-rail xl:flex xl:w-[var(--nav-rail-width,14rem)]"
      >
        <div className="flex h-[3.75rem] items-center justify-between border-b border-hairline px-3">
          <Link
            href="/"
            className={`block font-editorial text-lg font-semibold text-primary transition-opacity duration-base hover:text-forest ${collapsed ? 'sr-only' : ''}`}
            aria-label="PF Copilot home"
          >
            PF Copilot
          </Link>
          <div className={`flex items-center ${collapsed ? 'mx-auto' : 'gap-1'}`}>
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search"
              className={`flex min-h-10 min-w-10 items-center justify-center rounded-md text-secondary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${collapsed ? 'mx-auto' : ''}`}
            >
              <Search size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-pressed={collapsed}
              className={`flex min-h-10 min-w-10 items-center justify-center rounded-md text-secondary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${collapsed ? 'mx-auto' : ''}`}
            >
              {collapsed ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronLeft size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <ul className="flex flex-1 flex-col gap-1 p-2">
          {NAV_LINKS.map(({ label, href }, index) => {
            const active = index === longestActiveIndex(NAV_LINKS, pathname)
            const Icon = ICONS[label as keyof typeof ICONS]
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={label}
                  data-tooltip={label}
                  className={`tooltip group relative flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${active
                    ? 'bg-forest-subtle text-forest'
                    : 'text-secondary hover:bg-subtle hover:text-primary'
                    } ${collapsed ? 'justify-center' : 'gap-3'}`}
                >
                  {active ? (
                    <span
                      className="absolute left-0 top-1/2 hidden h-5 w-1 -translate-y-1/2 rounded-r bg-forest transition-all duration-base xl:block"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
                    <Icon size={18} aria-hidden="true" strokeWidth={1.75} />
                  </span>
                  <span className={`transition-opacity duration-base ${collapsed ? 'sr-only' : ''}`}>{label}</span>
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
