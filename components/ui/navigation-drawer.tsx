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
    const dialogRef = useRef<HTMLDialogElement>(null)
    const closeButtonRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        if (!open) return
        const dialog = dialogRef.current
        const previouslyFocused = document.activeElement as HTMLElement | null
        const overflow = document.body.style.overflow
        dialog?.showModal()
        closeButtonRef.current?.focus()
        document.body.style.overflow = 'hidden'
        return () => {
            dialog?.close()
            document.body.style.overflow = overflow
            if (previouslyFocused?.isConnected) previouslyFocused.focus()
        }
    }, [open])

    // Do not leave an invisible modal (and inert page) after crossing to the rail.
    useEffect(() => {
        if (!open) return
        const media = window.matchMedia('(min-width: 1280px)')
        const closeOnDesktop = () => { if (media.matches) onClose() }
        closeOnDesktop()
        media.addEventListener('change', closeOnDesktop)
        return () => media.removeEventListener('change', closeOnDesktop)
    }, [open, onClose])

    if (!open) return null

    return (
        <dialog
            ref={dialogRef}
            aria-modal="true"
            aria-label="Navigation"
            onCancel={(event) => { event.preventDefault(); onClose() }}
            onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }}
            onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
            className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-primary backdrop:bg-black/40"
        >
            <div className="absolute right-0 top-0 h-full w-72 max-w-[85vw] overflow-y-auto bg-surface shadow-floating">
                <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
                    <span className="font-editorial text-lg font-semibold text-primary">{brand}</span>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close navigation"
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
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
        </dialog>
    )
}

export { isActiveRoute, longestActiveIndex }
