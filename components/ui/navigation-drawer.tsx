'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

export type NavItem = {
    label: string
    href: string
}

type NavigationDrawerProps = {
    items: NavItem[]
    open: boolean
    onClose: () => void
    brand: React.ReactNode
}

function isActiveRoute(pathname: string, href: string): boolean {
    if (pathname === href) return true
    if (href !== '/' && pathname.startsWith(href + '/')) return true
    return false
}

function longestActiveIndex(items: NavItem[], pathname: string): number {
    let best = -1
    let bestLength = -1
    items.forEach((item, index) => {
        if (isActiveRoute(pathname, item.href) && item.href.length > bestLength) {
            best = index
            bestLength = item.href.length
        }
    })
    return best
}

export function NavigationDrawer({ items, open, onClose, brand }: NavigationDrawerProps) {
    const pathname = usePathname()
    const closeButtonRef = useRef<HTMLButtonElement>(null)
    const previouslyFocusedRef = useRef<HTMLElement | null>(null)

    useEffect(() => {
        if (open) {
            previouslyFocusedRef.current = document.activeElement as HTMLElement
            document.body.style.overflow = 'hidden'
            const timer = setTimeout(() => closeButtonRef.current?.focus(), 0)
            return () => {
                clearTimeout(timer)
                document.body.style.overflow = ''
            }
        }
        return undefined
    }, [open])

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape' && open) {
                onClose()
            }
        }
        document.addEventListener('keydown', handleKeyDown)
        return () => document.removeEventListener('keydown', handleKeyDown)
    }, [open, onClose])

    useEffect(() => {
        return () => {
            if (previouslyFocusedRef.current && typeof previouslyFocusedRef.current.focus === 'function') {
                previouslyFocusedRef.current.focus()
            }
        }
    }, [])

    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <div
                className="absolute inset-0 bg-primary-ink/40 backdrop-blur-sm"
                aria-hidden="true"
                onClick={onClose}
            />
            <div className="absolute right-0 top-0 h-full w-72 max-w-[85vw] bg-surface shadow-floating">
                <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
                    <span className="font-editorial text-lg font-semibold text-primary">{brand}</span>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close navigation"
                        className="rounded-md p-2 text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>
                <nav aria-label="Primary" className="p-3">
                    <ul className="space-y-1">
                        {items.map(({ label, href }, index) => {
                            const active = index === longestActiveIndex(items, pathname)
                            return (
                                <li key={href}>
                                    <Link
                                        href={href}
                                        onClick={onClose}
                                        aria-current={active ? 'page' : undefined}
                                        className={`block rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${active
                                            ? 'bg-forest-subtle text-forest'
                                            : 'text-secondary hover:bg-subtle hover:text-primary'
                                            }`}
                                    >
                                        {label}
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                </nav>
            </div>
        </div>
    )
}

export { isActiveRoute, longestActiveIndex }
