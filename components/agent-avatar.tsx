"use client";

import type { AgentName } from "@/lib/contracts/agent-events";

const AGENT_META: Record<
    AgentName,
    { initials: string; title: string }
> = {
    "Portfolio Analyst": {
        initials: "PA",
        title: "Portfolio Analyst",
    },
    "Inflation Analyst": {
        initials: "IA",
        title: "Inflation Analyst",
    },
    "Performance Analyst": {
        initials: "PF",
        title: "Performance Analyst",
    },
    "Fund Research Agent": {
        initials: "FR",
        title: "Fund Research Agent",
    },
    "Risk Analyst": {
        initials: "RA",
        title: "Risk Analyst",
    },
    Copilot: {
        initials: "CP",
        title: "Copilot",
    },
};

type AgentAvatarProps = {
    name: AgentName;
    size?: "sm" | "md" | "lg";
};

const SIZE_CLASSES = {
    sm: "w-8 h-8 text-xs",
    md: "w-9 h-9 text-xs",
    lg: "w-11 h-11 text-sm",
};

export function AgentAvatar({ name, size = "md" }: AgentAvatarProps) {
    const meta = AGENT_META[name];
    return (
        <div
            className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-secondary font-semibold shadow-sm ${SIZE_CLASSES[size]}`}
            title={meta.title}
            aria-label={meta.title}
        >
            {meta.initials}
        </div>
    );
}
