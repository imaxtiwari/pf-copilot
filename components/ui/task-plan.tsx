"use client";

import { CheckCircle2, Circle, Loader2, PauseCircle, Play, Plus, Square } from "lucide-react";
import { useState, useCallback } from "react";

export type TaskStatus = "todo" | "running" | "completed" | "paused" | "blocked";

export type TaskStep = {
    id: string;
    label: string;
    status: TaskStatus;
    detail?: string;
};

type TaskPlanProps = {
    title: string;
    steps: TaskStep[];
    status?: TaskStatus;
    duration?: string;
    onRun?: () => void;
    onAddStep?: () => void;
    onApproveStep?: (stepId: string) => void;
    className?: string;
};

const statusMeta: Record<TaskStatus, { label: string; icon: typeof Circle; className: string }> = {
    todo: { label: "To do", icon: Circle, className: "text-secondary" },
    running: { label: "Running", icon: Loader2, className: "text-forest animate-spin" },
    completed: { label: "Completed", icon: CheckCircle2, className: "text-forest" },
    paused: { label: "Waiting for you", icon: PauseCircle, className: "text-warning-ink" },
    blocked: { label: "Stopped", icon: Square, className: "text-error-ink" },
};

export function TaskPlan({
    title,
    steps,
    status = "todo",
    duration = "0:00",
    onRun,
    onAddStep,
    onApproveStep,
    className = "",
}: TaskPlanProps) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const completedCount = steps.filter((s) => s.status === "completed").length;
    const runningStep = steps.find((s) => s.status === "running");
    const pausedStep = steps.find((s) => s.status === "paused");

    const toggleExpand = useCallback((id: string) => {
        setExpandedId((prev) => (prev === id ? null : id));
    }, []);

    return (
        <div className={`rounded-xl border border-hairline bg-surface p-4 shadow-md ${className}`}>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-secondary">
                        Plan {runningStep ? "running" : status} · {completedCount} of {steps.length} steps · {duration}
                    </p>
                    <h3 className="mt-1 font-editorial text-lg text-primary">{title}</h3>
                </div>
                <div className="flex shrink-0 gap-2">
                    <button
                        type="button"
                        onClick={onAddStep}
                        className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-canvas px-3 py-1.5 text-sm font-medium text-secondary transition-colors hover:border-forest hover:text-forest"
                        aria-label="Add step"
                    >
                        <Plus size={14} aria-hidden="true" />
                        Add step
                    </button>
                    <button
                        type="button"
                        onClick={onRun}
                        className="inline-flex items-center gap-1 rounded-lg border border-forest bg-forest px-3 py-1.5 text-sm font-medium text-forest-contrast transition-colors hover:opacity-90"
                    >
                        <Play size={14} aria-hidden="true" />
                        Run plan
                    </button>
                </div>
            </div>

            <ol className="mt-5 space-y-3" aria-label="Task steps">
                {steps.map((step, index) => {
                    const meta = statusMeta[step.status];
                    const Icon = meta.icon;
                    const isExpanded = expandedId === step.id;
                    const isInteractive = step.detail || step.status === "paused";

                    return (
                        <li key={step.id} className="relative">
                            <div
                                className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                                    step.status === "running"
                                        ? "border-forest/30 bg-forest-subtle/30"
                                        : step.status === "paused"
                                          ? "border-warning-ink/20 bg-warning-surface"
                                          : "border-hairline bg-canvas"
                                }`}
                            >
                                <span className="mt-0.5 text-xs tabular-nums text-secondary">{index + 1}.</span>
                                <Icon size={18} className={`mt-0.5 shrink-0 ${meta.className}`} aria-hidden="true" />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium text-primary">{step.label}</span>
                                        <span className="text-xs text-secondary">{meta.label}</span>
                                    </div>
                                    {step.detail ? (
                                        <button
                                            type="button"
                                            onClick={() => toggleExpand(step.id)}
                                            className="mt-1 text-left text-sm text-secondary hover:text-primary"
                                            aria-expanded={isExpanded}
                                        >
                                            {isExpanded ? step.detail : `${step.detail.slice(0, 80)}…`}
                                        </button>
                                    ) : null}
                                    {step.status === "paused" && onApproveStep ? (
                                        <div className="mt-3 flex items-center justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => onApproveStep(step.id)}
                                                className="rounded-lg border border-forest bg-forest px-3 py-1.5 text-sm font-medium text-forest-contrast transition-colors hover:opacity-90"
                                            >
                                                Approve
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                            {!isInteractive ? (
                                <button
                                    type="button"
                                    className="absolute inset-0 rounded-lg focus-visible:outline-none"
                                    aria-label={`${step.label} - ${meta.label}`}
                                    tabIndex={-1}
                                />
                            ) : null}
                        </li>
                    );
                })}
            </ol>

            {pausedStep ? (
                <p className="mt-4 text-xs text-warning-ink" role="status">
                    Waiting for approval before continuing.
                </p>
            ) : null}
        </div>
    );
}
