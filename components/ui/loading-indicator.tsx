type LoadingIndicatorProps = {
    label?: string
    size?: 'sm' | 'md'
    variant?: 'dots' | 'shimmer'
}

function ShimmerGrid({ size }: { size: 'sm' | 'md' }) {
    const cell = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'
    const gap = size === 'sm' ? 'gap-0.5' : 'gap-1'
    return (
        <span className={`relative inline-grid grid-cols-3 ${gap}`} aria-hidden="true">
            <span className={`${cell} rounded-[0.125rem] bg-current opacity-60 motion-safe:animate-pulse-dot`} />
            <span className={`${cell} rounded-[0.125rem] bg-current motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.15s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current opacity-60 motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.3s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.1s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.25s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current opacity-60 motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.4s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current opacity-60 motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.2s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.35s' }} />
            <span className={`${cell} rounded-[0.125rem] bg-current opacity-60 motion-safe:animate-pulse-dot`} style={{ animationDelay: '0.5s' }} />
            <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-sm">
                <span className="block h-full w-full origin-left -translate-x-full bg-gradient-to-r from-transparent via-surface to-transparent opacity-40 motion-safe:animate-shimmer" />
            </span>
        </span>
    )
}

function Dots({ size }: { size: 'sm' | 'md' }) {
    const dotSize = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'
    return (
        <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className={`${dotSize} rounded-full bg-current motion-safe:animate-[pulse_1.2s_ease-in-out_infinite]`} />
            <span
                className={`${dotSize} rounded-full bg-current motion-safe:animate-[pulse_1.2s_ease-in-out_0.2s_infinite]`}
            />
            <span
                className={`${dotSize} rounded-full bg-current motion-safe:animate-[pulse_1.2s_ease-in-out_0.4s_infinite]`}
            />
        </span>
    )
}

export function LoadingIndicator({ label = 'Loading…', size = 'md', variant = 'shimmer' }: LoadingIndicatorProps) {
    return (
        <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-secondary">
            {variant === 'shimmer' ? <ShimmerGrid size={size} /> : <Dots size={size} />}
            <span className="text-sm">{label}</span>
        </span>
    )
}
