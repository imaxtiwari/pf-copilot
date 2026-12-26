"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import type { WorkspaceState } from "@/lib/contracts/agent-events";
import { AgentCard } from "@/components/agent-card";
import { ActivityFeed } from "@/components/activity-feed";
import { CopilotStatusPill, type CopilotPresentationStatus } from "@/components/copilot-status";

type AgentActivityPanelProps = {
    state: WorkspaceState;
    expanded?: boolean;
    onToggleExpand?: () => void;
    /** Overrides only the presentation, never the observed agent state. */
    presentationStatus?: CopilotPresentationStatus;
};

export function AgentActivityPanel({
    state,
    expanded = true,
    onToggleExpand,
    presentationStatus,
}: AgentActivityPanelProps) {
    const workingAgents = state.agents
        .filter((a) => a.status === "working")
        .slice(0, 3);

    // Portfolio may supply this runtime state although the shared contract omits it.
    const runtimeStatus: string = state.copilotStatus;
    const status = presentationStatus ?? (runtimeStatus === "partial-error" ? "partial-error" : state.copilotStatus);
    const interrupted = status === "error" || status === "partial-error";
    const summary = status === "error"
        ? "The connection was interrupted. Analysis completion is not confirmed; any activity below is the last observed state."
        : status === "partial-error"
            ? "Some analysis is unavailable. Available results and the last observed agent states are shown below; the overall analysis is incomplete."
            : state.summary;
    const previous = useRef({ status, agents: state.agents, ids: new Set(state.activity.map((item) => item.id)) });
    const [announcement, setAnnouncement] = useState("");

    useEffect(() => {
        const changes: string[] = [];
        if (previous.current.status !== status) changes.push(`Copilot: ${status === "partial-error" ? "Partial results" : status === "error" ? "Connection interrupted" : status}.`);
        const changedAgents = state.agents.filter((agent) => previous.current.agents.find((old) => old.name === agent.name)?.status !== agent.status);
        if (changedAgents.length) changes.push(changedAgents.map((agent) => `${agent.name}: ${agent.status}`).join(". "));
        const added = state.activity.filter((item) => !previous.current.ids.has(item.id));
        if (added.length) {
            const latest = added[added.length - 1];
            changes.push(`${added.length} new activity update${added.length === 1 ? "" : "s"}. ${latest.agent}: ${latest.message.slice(0, 180)}`);
        }
        previous.current = { status, agents: state.agents, ids: new Set(state.activity.map((item) => item.id)) };
        if (changes.length) setAnnouncement(changes.join(" "));
    }, [status, state.agents, state.activity]);

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col rounded-2xl border border-hairline bg-canvas shadow-sm">
            <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</p>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline p-4">
                <div className="min-w-0 flex-1 basis-48">
                    <h2 className="font-editorial text-xl font-semibold text-primary">
                        AI Workspace
                    </h2>
                    <p className={`mt-2 text-sm leading-relaxed [overflow-wrap:anywhere] ${status === "error" ? "text-error" : status === "partial-error" ? "text-warning" : "text-secondary"}`}>
                        {summary}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <CopilotStatusPill status={status} announce={false} />
                    {onToggleExpand && (
                        <button
                            type="button"
                            onClick={onToggleExpand}
                            className="flex min-h-10 min-w-10 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-subtle"
                            aria-label={expanded ? "Collapse panel" : "Expand panel"}
                            aria-expanded={expanded}
                        >
                            {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
                        </button>
                    )}
                </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {!expanded && !interrupted && workingAgents.length > 0 && (
                    <div
                        className="text-sm text-primary"
                        aria-label={`Working now: ${workingAgents.map((a) => a.name).join(", ")}`}
                    >
                        <span className="font-medium">Working now:</span>{" "}
                        {workingAgents.map((a) => a.name).join(", ")}
                    </div>
                )}

                {state.agents.map((agent) => (
                    <AgentCard
                        key={agent.name}
                        agent={agent}
                        defaultExpanded={expanded && agent.status === "working"}
                    />
                ))}

                {expanded && (
                    <div className="pt-2" data-testid="activity-section">
                        <h3 className="mb-3 text-lg font-semibold text-primary">
                            Activity
                        </h3>
                        <ActivityFeed items={state.activity} announce={false} />
                    </div>
                )}
            </div>

            {state.agents.length === 0 && !interrupted && (
                <div className="flex flex-1 items-center justify-center p-6 text-center">
                    <p className="text-sm text-secondary">
                        Your AI team is standing by. Send a message to start the analysis.
                    </p>
                </div>
            )}
        </div>
    );
}
