'use client'

import { useEffect, useId, useRef, useState } from 'react'

type TimelinePoint = {
    as_of_date: string
    total_value: number
    real_return_annualized: number | null
}

export function PortfolioTimelineChart({ data }: { data: TimelinePoint[] }) {
    const id = useId()
    const containerRef = useRef<HTMLDivElement>(null)
    const [width, setWidth] = useState(600)

    useEffect(() => {
        const container = containerRef.current
        if (!container || typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver(([entry]) => {
            if (entry.contentRect.width > 0) setWidth(entry.contentRect.width)
        })
        observer.observe(container)
        return () => observer.disconnect()
    }, [])

    // Sort only the display copy. Same-date observations remain distinct in the table.
    const points = data
        .filter((d) => Number.isFinite(Date.parse(d.as_of_date)) && Number.isFinite(d.total_value) && d.total_value >= 0)
        .map((d) => ({ ...d, timestamp: Date.parse(d.as_of_date) }))
        .sort((a, b) => a.timestamp - b.timestamp)
    const minDate = points[0]?.timestamp ?? 0
    const maxDate = points[points.length - 1]?.timestamp ?? 0
    const maxValue = Math.max(0, ...points.map((d) => d.total_value))
    const height = 240
    const padding = { top: 16, right: 12, bottom: 38, left: 72 }
    const chartWidth = Math.max(1, width - padding.left - padding.right)
    const chartHeight = height - padding.top - padding.bottom
    const xScale = (timestamp: number) => padding.left + (maxDate === minDate ? 0.5 : (timestamp - minDate) / (maxDate - minDate)) * chartWidth
    const yScale = (value: number) => padding.top + chartHeight - (value / (maxValue > 0 ? maxValue * 1.05 : 1)) * chartHeight
    const formatCurrency = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    const axisCurrency = (value: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
    const formatDate = (timestamp: number) => new Date(timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' })
    const pathPoints = points.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xScale(d.timestamp)} ${yScale(d.total_value)}`).join(' ')
    const hasHistory = minDate !== maxDate
    const validData = points.length === data.length
    const description = data.length === 0
        ? 'No snapshots yet. Upload a CAS to start your portfolio history.'
        : points.length === 1
            ? 'One snapshot is available. Upload another CAS to see change over time.'
            : !hasHistory
                ? 'Snapshots share one date; there is not enough dated history to show a trend.'
                : maxValue === 0
                    ? 'All recorded snapshot values are zero.'
                    : 'Dots show recorded CAS values. Straight lines connect observations; they are not daily valuations or investment returns.'

    return (
        <div ref={containerRef} className="min-w-0 w-full">
            <p className="mb-4 text-sm text-secondary">{description}</p>
            {!validData && <p className="mb-3 text-sm text-warning">Some observations cannot be plotted. The supplied data remains available in the snapshot table.</p>}
            {points.length > 0 && (
                <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-title ${id}-description`}>
                    <title id={`${id}-title`}>Portfolio value over time</title>
                    <desc id={`${id}-description`}>{description} Exact dates, rupee values and available real returns are in the snapshot table below.</desc>
                    {/* Grid and axis labels use the same theme as the surrounding table. */}
                    {(maxValue === 0 ? [0] : [0, 0.5, 1]).map((fraction) => {
                        const value = maxValue * fraction
                        const y = yScale(value)
                        return (
                            <g key={fraction}>
                                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="var(--hairline)" />
                                <text x={padding.left - 8} y={y + 4} textAnchor="end" fill="var(--secondary-ink)" fontSize={13}>₹{axisCurrency(value)}</text>
                            </g>
                        )
                    })}
                    {/* Endpoint labels do not collide on dense or same-date series. */}
                    <text x={padding.left} y={height - 10} textAnchor="start" fill="var(--secondary-ink)" fontSize={13}>{formatDate(minDate)}</text>
                    {hasHistory && width >= 260 && <text x={width - padding.right} y={height - 10} textAnchor="end" fill="var(--secondary-ink)" fontSize={13}>{formatDate(maxDate)}</text>}
                    {hasHistory && validData && <path d={pathPoints} fill="none" stroke="var(--forest)" strokeWidth={2} />}
                    {points.map((d, i) => <circle key={i} cx={xScale(d.timestamp)} cy={yScale(d.total_value)} r={4} fill="var(--forest)" stroke="var(--surface)" strokeWidth={1.5} />)}
                </svg>
            )}
            {data.length > 0 && (
                <details className="mt-3 border-t border-hairline pt-2">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-forest">View snapshot data ({data.length})</summary>
                    <div role="region" aria-label="Snapshot data" tabIndex={0} className="overflow-x-auto rounded-lg border border-hairline">
                        <table className="w-full min-w-[480px] text-sm tabular-nums">
                            <caption className="sr-only">Exact portfolio snapshots; — means real return unavailable</caption>
                            <thead className="bg-subtle text-secondary">
                                <tr><th scope="col" className="px-4 py-3 text-left">Date</th><th scope="col" className="px-4 py-3 text-right">Value (₹)</th><th scope="col" className="px-4 py-3 text-right">Real return, annualized</th></tr>
                            </thead>
                            <tbody className="divide-y divide-hairline">
                                {data.map((d, i) => (
                                    <tr key={i}>
                                        <th scope="row" className="px-4 py-3 text-left font-normal">{d.as_of_date}</th>
                                        <td className="px-4 py-3 text-right">{Number.isFinite(d.total_value) ? formatCurrency(d.total_value) : 'Unavailable'}</td>
                                        <td className="px-4 py-3 text-right">{d.real_return_annualized === null ? '—' : `${(d.real_return_annualized * 100).toFixed(2)}%`}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-2 text-sm">— means real return unavailable. Snapshot value changes may include contributions or withdrawals.</p>
                </details>
            )}
        </div>
    )
}
