"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { AgentState } from "@/lib/contracts/agent-events";
import { AgentAvatar } from "@/components/agent-avatar";
import { EvidenceChip } from "@/components/evidence-chip";

const STATUS_STYLES: Record<
    AgentState["status"],
    { label: string; badge: string }
> = {
    working: {
        label: "Working",
        badge:
            "bg-forest-subtle text-forest",
    },
    complete: {
        label: "Complete",
        badge:
            "bg-subtle text-primary",
    },
    queued: {
        label: "Queued",
        badge:
            "bg-subtle text-secondary",
    },
    waiting: {
        label: "Waiting",
        badge:
            "bg-warning text-warning",
    },
    idle: {
        label: "Idle",
        badge:
            "bg-subtle text-secondary",
    },
};

type AgentCardProps = {
    agent: AgentState;
    defaultExpanded?: boolean;
};

export function AgentCard({ agent, defaultExpanded = false }: AgentCardProps) {
    const [expanded, setExpanded] = useState(defaultExpanded);
    const detailsId = useId();
    const statusStyle = STATUS_STYLES[agent.status];
    const progress = typeof agent.progress === "number" && Number.isFinite(agent.progress)
        && agent.progress >= 0 && agent.progress <= 100 ? agent.progress : undefined;

    return (
        <div
            className={`min-w-0 rounded-lg border bg-surface p-3 ${agent.status === "working"
                ? "border-forest"
                : "border-hairline"
                }`}
        >
            <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="flex min-h-11 w-full items-start gap-2 rounded-md text-left"
                aria-expanded={expanded}
                aria-controls={detailsId}
                aria-label={`${agent.name} card, ${statusStyle.label}`}
                data-agent-card={agent.name}
            >
                <AgentAvatar name={agent.name} size="sm" />
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-primary [overflow-wrap:anywhere]">
                            {agent.name}
                        </span>
                        <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${statusStyle.badge}`}
                        >
                            {statusStyle.label}
                        </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-secondary [overflow-wrap:anywhere]">
                        {agent.currentTask}
                    </p>
                    {progress !== undefined && (
                        <span className="mt-2 block text-xs tabular-nums text-secondary">
                            Reported progress: {progress}%
                            <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                                <span className="block h-full rounded-full bg-forest" style={{ width: `${progress}%` }} />
                            </span>
                        </span>
                    )}
                </div>
                <span className="mt-1 shrink-0 text-secondary">
                    {expanded ? (
                        <ChevronDown size={16} aria-hidden="true" />
                    ) : (
                        <ChevronRight size={16} aria-hidden="true" />
                    )}
                </span>
            </button>

            <div id={detailsId} hidden={!expanded}>
                {expanded && <div className="overflow-hidden">
                    <div className="pt-3">
                        {agent.evidence.length > 0 && (
                            <div data-testid="agent-evidence" className="mb-3 flex flex-wrap gap-1.5">
                                {agent.evidence.map((e, i) => (
                                    <EvidenceChip key={`${e.label}-${i}`} evidence={e} />
                                ))}
                            </div>
                        )}
                        <div data-testid="agent-next-step" className="rounded-md bg-subtle p-3 text-sm text-secondary [overflow-wrap:anywhere]">
                            <span className="font-semibold">Next:</span> {agent.nextStep}
                        </div>
                    </div>
                </div>}
            </div>
        </div>
    );
}
