"use client";

import { Highlighter, Wand2, Minimize2, Type, Languages, MessageCircleQuestion } from "lucide-react";

export type SelectionAction = "explain" | "improve" | "shorten" | "tone" | "grammar";

export const SELECTION_ACTIONS: { id: SelectionAction; label: string; icon: typeof MessageCircleQuestion }[] = [
    { id: "explain", label: "Explain", icon: MessageCircleQuestion },
    { id: "improve", label: "Improve", icon: Wand2 },
    { id: "shorten", label: "Shorten", icon: Minimize2 },
    { id: "tone", label: "Tone", icon: Type },
    { id: "grammar", label: "Grammar", icon: Languages },
];

type SelectionActionsProps = {
    text: string;
    onAction?: (action: SelectionAction, text: string) => void;
    className?: string;
};

export function SelectionActions({ text, onAction, className = "" }: SelectionActionsProps) {
    return (
        <div className={`rounded-xl border border-hairline bg-surface p-4 shadow-md ${className}`}>
            <div className="flex items-start gap-3">
                <Highlighter size={18} className="mt-0.5 shrink-0 text-forest" aria-hidden="true" />
                <p className="flex-1 text-sm leading-relaxed text-primary">{text}</p>
            </div>
            <div
                className="mt-4 flex flex-wrap items-center gap-2"
                role="toolbar"
                aria-label="Text actions"
            >
                {SELECTION_ACTIONS.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() => onAction?.(id, text)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas px-3 py-1.5 text-sm font-medium text-secondary transition-colors hover:border-forest hover:text-forest focus-visible:outline-offset-2"
                    >
                        <Icon size={14} aria-hidden="true" />
                        {label}
                    </button>
                ))}
            </div>
        </div>
    );
}
