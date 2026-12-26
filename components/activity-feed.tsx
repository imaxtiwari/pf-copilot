"use client";

import { useEffect, useRef, useState } from "react";
import type { ActivityItem } from "@/lib/contracts/agent-events";
import { AgentAvatar } from "@/components/agent-avatar";
import { EvidenceChip } from "@/components/evidence-chip";

function formatTime(date: Date | string): string {
    const d = typeof date === "string" ? new Date(date) : date;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

type ActivityFeedProps = {
    items: ActivityItem[];
    announce?: boolean;
};

export function ActivityFeed({ items, announce = true }: ActivityFeedProps) {
    const feedRef = useRef<HTMLDivElement>(null);
    const nearEnd = useRef(true);
    const previousIds = useRef(new Set(items.map((item) => item.id)));
    const [unread, setUnread] = useState(0);
    const [announcement, setAnnouncement] = useState("");

    useEffect(() => {
        const added = items.filter((item) => !previousIds.current.has(item.id));
        previousIds.current = new Set(items.map((item) => item.id));
        if (items.length === 0) {
            setUnread(0);
            setAnnouncement("");
            nearEnd.current = true;
            return;
        }
        if (added.length === 0) return;
        const latest = added[added.length - 1];
        setAnnouncement(`${added.length} new activity update${added.length === 1 ? "" : "s"}. ${latest.agent}: ${latest.message.slice(0, 180)}`);
        const feed = feedRef.current;
        // Only scroll this region, never the page or an ancestor drawer.
        if (feed && nearEnd.current && !feed.contains(document.activeElement)) {
            feed.scrollTop = feed.scrollHeight;
            setUnread(0);
        } else {
            setUnread((count) => count + added.length);
        }
    }, [items]);

    if (items.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-hairline bg-surface p-4 text-center text-sm text-secondary">
                No activity yet.
            </div>
        );
    }

    return (
        <div className="min-w-0">
            {announce && <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</p>}
            {unread > 0 && (
                <button
                    type="button"
                    className="mb-2 min-h-11 rounded-full border border-control bg-surface px-4 text-sm font-medium text-forest shadow-sm transition-colors hover:bg-subtle"
                    onClick={() => {
                        const feed = feedRef.current;
                        if (feed) {
                            feed.scrollTop = feed.scrollHeight;
                            feed.focus();
                        }
                        nearEnd.current = true;
                        setUnread(0);
                    }}
                >
                    Show {unread} new activity update{unread === 1 ? "" : "s"}
                </button>
            )}
            <div
                ref={feedRef}
                role="region"
                tabIndex={0}
                className="max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-hairline bg-surface p-3 shadow-sm"
                aria-label="Agent activity feed"
                onScroll={(event) => {
                    const feed = event.currentTarget;
                    nearEnd.current = feed.scrollHeight - feed.scrollTop - feed.clientHeight <= 48;
                    if (nearEnd.current) setUnread(0);
                }}
            >
                <ol className="space-y-4">
                    {items.map((item) => (
                        <li key={item.id} className="flex gap-2">
                            <AgentAvatar name={item.agent} size="sm" />
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 text-xs text-secondary">
                                    <span className="font-medium text-primary">{item.agent}</span>
                                    <span aria-hidden="true">·</span>
                                    <time dateTime={typeof item.timestamp === "string" ? item.timestamp : item.timestamp.toISOString()}>{formatTime(item.timestamp)}</time>
                                </div>
                                <p className="text-sm leading-relaxed text-primary [overflow-wrap:anywhere]">{item.message}</p>
                                {item.evidence && item.evidence.length > 0 && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                        {item.evidence.map((e, i) => (
                                            <EvidenceChip key={`${e.label}-${i}`} evidence={e} />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    );
}
