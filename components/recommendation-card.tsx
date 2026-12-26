"use client";

import { Check, Circle, Info, Lightbulb, X } from "lucide-react";

type ConfidenceLevel = "low" | "medium" | "high";

export type RecommendationOption = {
    id: string;
    label: string;
    signal: "positive" | "neutral" | "needs-review" | "negative";
};

export type RecommendationCardProps = {
    question: string;
    suggestion: string;
    options?: RecommendationOption[];
    confidence?: ConfidenceLevel;
    educationalNote?: string;
    onAccept?: () => void;
    onDismiss?: () => void;
    onSelectOption?: (optionId: string) => void;
    className?: string;
};

const confidenceConfig: Record<
    ConfidenceLevel,
    { label: string; width: string; colorClass: string }
> = {
    low: { label: "Low confidence", width: "w-1/3", colorClass: "bg-warning-ink" },
    medium: { label: "Medium confidence", width: "w-2/3", colorClass: "bg-info-ink" },
    high: { label: "High confidence", width: "w-full", colorClass: "bg-forest" },
};

const signalDot: Record<RecommendationOption["signal"], string> = {
    positive: "bg-forest",
    neutral: "bg-secondary",
    "needs-review": "bg-warning-ink",
    negative: "bg-error-ink",
};

export function RecommendationCard({
    question,
    suggestion,
    options = [],
    confidence = "medium",
    educationalNote = "This is an educational insight, not investment advice. Always read scheme documents and consult a SEBI-registered advisor before investing.",
    onAccept,
    onDismiss,
    onSelectOption,
    className = "",
}: RecommendationCardProps) {
    const conf = confidenceConfig[confidence];

    return (
        <div className={`rounded-xl border border-hairline bg-surface p-4 shadow-md ${className}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Lightbulb size={18} className="text-forest" aria-hidden="true" />
                    <h3 className="font-editorial text-base text-primary">{question}</h3>
                </div>
                {onDismiss ? (
                    <button
                        type="button"
                        onClick={onDismiss}
                        className="rounded p-1 text-secondary transition-colors hover:bg-subtle hover:text-primary"
                        aria-label="Dismiss recommendation"
                    >
                        <X size={16} aria-hidden="true" />
                    </button>
                ) : null}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-primary">{suggestion}</p>

            {options.length > 0 ? (
                <div className="mt-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-secondary">Other options</p>
                    <ul className="mt-2 space-y-2">
                        {options.map((option) => (
                            <li key={option.id}>
                                <button
                                    type="button"
                                    onClick={() => onSelectOption?.(option.id)}
                                    className="flex w-full items-center gap-2 rounded-lg border border-hairline bg-canvas p-2.5 text-left text-sm text-secondary transition-colors hover:border-forest hover:text-primary"
                                >
                                    <Circle
                                        size={8}
                                        className={`shrink-0 fill-current ${signalDot[option.signal]}`}
                                        aria-hidden="true"
                                    />
                                    <span>{option.label}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}

            <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-secondary">
                    <span>{conf.label}</span>
                    <span className="tabular-nums">{confidence === "high" ? "100%" : confidence === "medium" ? "65%" : "33%"}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                        className={`h-full rounded-full transition-all ${conf.width} ${conf.colorClass}`}
                        aria-hidden="true"
                    />
                </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg bg-info-surface p-3 text-xs text-info-ink">
                <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>{educationalNote}</p>
            </div>

            {onAccept ? (
                <div className="mt-4 flex items-center justify-end gap-2">
                    {onDismiss ? (
                        <button
                            type="button"
                            onClick={onDismiss}
                            className="rounded-lg border border-hairline bg-canvas px-3 py-1.5 text-sm font-medium text-secondary transition-colors hover:border-forest hover:text-forest"
                        >
                            Skip
                        </button>
                    ) : null}
                    <button
                        type="button"
                        onClick={onAccept}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-forest bg-forest px-3 py-1.5 text-sm font-medium text-forest-contrast transition-colors hover:opacity-90"
                    >
                        <Check size={14} aria-hidden="true" />
                        Accept
                    </button>
                </div>
            ) : null}
        </div>
    );
}
