import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react'
import { ReactNode } from 'react'

type StatusTone = 'info' | 'success' | 'warning' | 'error' | 'pending'

type StatusMessageProps = {
    tone: StatusTone
    title?: string
    children: ReactNode
    className?: string
}

const icons: Record<StatusTone, typeof Info> = {
    info: Info,
    success: CheckCircle2,
    warning: AlertCircle,
    error: AlertCircle,
    pending: Loader2,
}

const toneClasses: Record<StatusTone, string> = {
    info: 'border-info-ink/20 bg-info-surface text-info-ink',
    success: 'border-forest/20 bg-forest-subtle text-forest',
    warning: 'border-warning-ink/20 bg-warning-surface text-warning-ink',
    error: 'border-error-ink/20 bg-error-surface text-error-ink',
    pending: 'border-hairline bg-surface text-secondary',
}

export function StatusMessage({ tone, title, children, className = '' }: StatusMessageProps) {
    const Icon = icons[tone]
    const isPending = tone === 'pending'

    return (
        <div
            role={isPending ? 'status' : tone === 'error' ? 'alert' : 'region'}
            aria-live={isPending ? 'polite' : undefined}
            className={`rounded-lg border px-4 py-3 ${toneClasses[tone]} ${className}`}
        >
            <div className="flex items-start gap-3">
                <Icon
                    size={18}
                    className={`mt-0.5 shrink-0 ${isPending ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                />
                <div className="min-w-0">
                    {title ? <p className="font-semibold text-primary">{title}</p> : null}
                    <div className={`text-sm leading-relaxed ${title ? 'mt-0.5' : ''}`}>{children}</div>
                </div>
            </div>
        </div>
    )
}
