"use client";

import type { CopilotStatus } from "@/lib/contracts/agent-events";

import { Loader2, CheckCircle2, Search, ShieldCheck, Sparkles, AlertTriangle } from "lucide-react";

// Presentation-only states; the shared event contract remains unchanged.
export type CopilotPresentationStatus = CopilotStatus | "partial-error" | "error";

const STATUS_CONFIG: Record<
    CopilotPresentationStatus,
    { label: string; dotClass: string; icon: React.ReactNode }
> = {
    analysing: { label: "Analysing", dotClass: "text-forest", icon: <Loader2 size={14} className="motion-safe:animate-spin" aria-hidden="true" /> },
    researching: { label: "Researching", dotClass: "text-forest", icon: <Search size={14} aria-hidden="true" /> },
    "cross-checking": {
        label: "Cross-checking",
        dotClass: "text-forest",
        icon: <ShieldCheck size={14} aria-hidden="true" />,
    },
    synthesizing: {
        label: "Synthesizing",
        dotClass: "text-forest",
        icon: <Sparkles size={14} aria-hidden="true" />,
    },
    complete: { label: "Complete", dotClass: "text-forest", icon: <CheckCircle2 size={14} aria-hidden="true" /> },
    "partial-error": { label: "Partial results", dotClass: "text-warning", icon: <AlertTriangle size={14} aria-hidden="true" /> },
    error: { label: "Connection interrupted", dotClass: "text-error", icon: <AlertTriangle size={14} aria-hidden="true" /> },
};

type CopilotStatusProps = {
    status: CopilotPresentationStatus;
    announce?: boolean;
};

export function CopilotStatusPill({ status, announce = true }: CopilotStatusProps) {
    const config = STATUS_CONFIG[status];
    return (
        <div
            className={`inline-flex items-center gap-2 rounded-md border border-hairline px-3 py-1.5 text-sm font-medium ${status === "partial-error" ? "bg-warning text-warning" : status === "error" ? "bg-error text-error" : "bg-surface text-primary"}`}
            aria-live={announce ? "polite" : undefined}
            aria-label={`Copilot status: ${config.label}`}
        >
            <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center ${config.dotClass}`}
                aria-hidden="true"
            >
                {config.icon}
            </span>
            {config.label}
        </div>
    );
}
