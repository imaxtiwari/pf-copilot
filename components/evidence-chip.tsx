"use client";

import type { Evidence } from "@/lib/contracts/agent-events";

type EvidenceChipProps = {
    evidence: Evidence;
};

export function EvidenceChip({ evidence }: EvidenceChipProps) {
    const content = (
        <>
            <span className="font-medium">{evidence.label}:</span>{" "}
            <span className="tabular-nums">{evidence.value}</span>
        </>
    );
    const classes = "inline-block min-w-0 max-w-full rounded-md border border-hairline bg-subtle px-2 py-1 text-sm leading-relaxed [overflow-wrap:anywhere]";
    // Sources may be relative or HTTP(S), never executable URLs.
    let safeHref: string | undefined;
    if (evidence.href) {
        try {
            const url = new URL(evidence.href, "https://evidence.invalid");
            if (url.protocol === "http:" || url.protocol === "https:") safeHref = evidence.href;
        } catch {
            // Keep the complete evidence readable even when its source URL is invalid.
        }
    }

    if (safeHref) {
        return (
            <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`${classes} min-h-11 text-forest underline decoration-dotted hover:decoration-solid`}
            >
                {content}
                <span className="sr-only"> (opens in a new tab)</span>
            </a>
        );
    }

    return <span className={`${classes} text-primary`}>{content}</span>;
}
