'use client'

import { ReactNode, useEffect, useRef, useState } from 'react'
import { PanelRightClose, PanelRightOpen } from 'lucide-react'

type AIWorkspaceShellProps = {
    children: ReactNode
    panel: ReactNode
}

export function AIWorkspaceShell({ children, panel }: AIWorkspaceShellProps) {
    const [panelOpen, setPanelOpen] = useState(false)
    const [desktop, setDesktop] = useState(false)
    const shellRef = useRef<HTMLDivElement>(null)
    const dialogRef = useRef<HTMLDialogElement>(null)
    const openButtonRef = useRef<HTMLButtonElement>(null)
    const closeButtonRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        const media = window.matchMedia('(min-width: 1280px)')
        const update = () => setDesktop(media.matches)
        update()
        media.addEventListener('change', update)
        return () => media.removeEventListener('change', update)
    }, [])

    // Use the actual navigation placement instead of assuming a fixed header height.
    useEffect(() => {
        const shell = shellRef.current
        if (!shell) return
        const measure = () => {
            const top = Math.max(0, shell.getBoundingClientRect().top + window.scrollY)
            shell.style.setProperty('--workspace-top', `${top}px`)
        }
        measure()
        const observer = new ResizeObserver(measure)
        const header = document.querySelector('body > header, body > nav, header')
        if (header) observer.observe(header)
        window.addEventListener('resize', measure)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', measure)
        }
    }, [])

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (!panelOpen) {
            if (dialog.open) dialog.close()
            return
        }
        // One persistent tree changes presentation at the breakpoint. Native modal
        // dialogs provide focus containment and make background controls inert.
        if (dialog.open) dialog.close()
        if (desktop) dialog.show()
        else dialog.showModal()
        closeButtonRef.current?.focus()
        if (!desktop) {
            const overflow = document.body.style.overflow
            document.body.style.overflow = 'hidden'
            return () => { document.body.style.overflow = overflow }
        }
    }, [panelOpen, desktop])

    function closePanel() {
        dialogRef.current?.close()
        setPanelOpen(false)
        openButtonRef.current?.focus()
    }

    return (
        <div ref={shellRef} className="flex h-[calc(100dvh-var(--workspace-top,0px))] min-h-[24rem] min-w-0 gap-3 overflow-hidden bg-canvas p-3 sm:gap-4 sm:p-4">
            <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-sm">
                <div className="flex shrink-0 justify-end border-b border-hairline bg-surface px-3 py-1">
                    <button
                        ref={openButtonRef}
                        type="button"
                        onClick={() => setPanelOpen((open) => !open)}
                        aria-label={panelOpen ? 'Hide AI workspace' : 'Show AI workspace'}
                        aria-controls="chat-analysis"
                        aria-expanded={panelOpen}
                        className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-forest transition-colors hover:bg-subtle"
                    >
                        <PanelRightOpen size={18} aria-hidden="true" />
                        Analysis
                    </button>
                </div>
                {children}
            </main>

            <dialog
                ref={dialogRef}
                id="chat-analysis"
                aria-label="AI workspace"
                aria-modal={panelOpen && !desktop ? true : undefined}
                onCancel={(event) => { event.preventDefault(); closePanel() }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') { event.preventDefault(); closePanel() }
                }}
                onClick={(event) => { if (event.target === event.currentTarget && !desktop) closePanel() }}
                className={desktop
                    ? 'static m-0 h-full max-h-none w-80 max-w-none shrink-0 rounded-2xl border border-hairline bg-surface p-0 text-primary shadow-sm'
                    : 'fixed inset-0 m-auto h-[90dvh] max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-2xl border border-hairline bg-surface p-0 text-primary shadow-floating backdrop:bg-black/40'}
            >
                <div className="flex h-full min-h-0 flex-col">
                    <div className="flex shrink-0 items-center justify-between border-b border-hairline px-4 py-2">
                        <span className="text-sm font-semibold text-primary">Analysis</span>
                        <button ref={closeButtonRef} type="button" onClick={closePanel} aria-label="Close AI workspace" className="flex min-h-10 min-w-10 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-subtle">
                            <PanelRightClose size={18} aria-hidden="true" />
                        </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-auto p-3">{panel}</div>
                </div>
            </dialog>
        </div>
    )
}
