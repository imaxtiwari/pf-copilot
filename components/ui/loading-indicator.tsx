type LoadingIndicatorProps = {
    label?: string
    size?: 'sm' | 'md'
}

export function LoadingIndicator({ label = 'Loading…', size = 'md' }: LoadingIndicatorProps) {
    const dotSize = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'

    return (
        <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-secondary">
            <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span className={`${dotSize} rounded-full bg-current motion-safe:animate-[pulse_1.2s_ease-in-out_infinite]`} />
                <span
                    className={`${dotSize} rounded-full bg-current motion-safe:animate-[pulse_1.2s_ease-in-out_0.2s_infinite]`}
                />
                <span
                    className={`${dotSize} rounded-full bg-current motion-safe:animate-[pulse_1.2s_ease-in-out_0.4s_infinite]`}
                />
            </span>
            <span className="text-sm">{label}</span>
        </span>
    )
}
