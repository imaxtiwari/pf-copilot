"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { PanelRightClose, PanelRightOpen } from "lucide-react";

type AIWorkspaceShellProps = {
    children: ReactNode;
    panel: ReactNode;
};

export function AIWorkspaceShell({ children, panel }: AIWorkspaceShellProps) {
    const [panelOpen, setPanelOpen] = useState(false);
    const openButtonRef = useRef<HTMLButtonElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (panelOpen) {
            const timer = setTimeout(() => closeButtonRef.current?.focus(), 0);
            return () => clearTimeout(timer);
        }
        return undefined;
    }, [panelOpen]);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape" && panelOpen) {
                setPanelOpen(false);
                openButtonRef.current?.focus();
            }
        }
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [panelOpen]);

    return (
        <div className="relative flex h-[calc(100dvh-3.5rem)] flex-col gap-4 overflow-hidden p-3 md:h-[calc(100dvh-var(--space-4))] md:flex-row md:p-4">
            <main className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-hairline bg-surface shadow-sm">
                {children}
            </main>

            {/* Desktop side panel */}
            <aside
                aria-hidden={!panelOpen}
                className={`hidden h-full shrink-0 transition-all duration-300 ease-out md:block ${panelOpen ? "w-80 lg:w-96 opacity-100" : "w-0 overflow-hidden opacity-0"
                    }`}
            >
                <div className="flex h-full flex-col rounded-xl border border-hairline bg-surface shadow-sm">
                    <div className="flex items-center justify-between border-b border-hairline px-3 py-2">
                        <span className="text-sm font-semibold text-primary">Workspace</span>
                        <button
                            ref={closeButtonRef}
                            type="button"
                            onClick={() => setPanelOpen(false)}
                            className="rounded-md p-1.5 text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                            aria-label="Hide AI workspace"
                        >
                            <PanelRightClose size={18} aria-hidden="true" />
                        </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-auto p-3">
                        {panel}
                    </div>
                </div>
            </aside>

            {/* Desktop toggle */}
            {!panelOpen ? (
                <button
                    ref={openButtonRef}
                    type="button"
                    onClick={() => setPanelOpen(true)}
                    className="absolute right-4 top-4 hidden rounded-md border border-hairline bg-surface p-2 text-secondary shadow-sm hover:bg-subtle md:block"
                    aria-label="Show AI workspace"
                >
                    <PanelRightOpen size={18} aria-hidden="true" />
                </button>
            ) : null}

            {/* Mobile drawer */}
            {panelOpen ? (
                <div
                    className="fixed inset-0 z-50 md:hidden"
                    role="dialog"
                    aria-modal="true"
                    aria-label="AI workspace"
                >
                    <div
                        className="absolute inset-0 bg-primary-ink/40 backdrop-blur-sm"
                        aria-hidden="true"
                        onClick={() => setPanelOpen(false)}
                    />
                    <div className="absolute bottom-0 left-0 right-0 max-h-[80dvh] rounded-t-2xl border-t border-hairline bg-surface shadow-floating">
                        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
                            <span className="text-sm font-semibold text-primary">Workspace</span>
                            <button
                                ref={closeButtonRef}
                                type="button"
                                onClick={() => setPanelOpen(false)}
                                className="rounded-md p-2 text-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                                aria-label="Close AI workspace"
                            >
                                <PanelRightClose size={18} aria-hidden="true" />
                            </button>
                        </div>
                        <div className="max-h-[60dvh] overflow-auto p-4">
                            {panel}
                        </div>
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => setPanelOpen(true)}
                    className="fixed bottom-4 right-4 z-40 rounded-full bg-forest p-3 text-forest-contrast shadow-md hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest md:hidden"
                    aria-label="Show AI workspace"
                >
                    <PanelRightOpen size={20} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
