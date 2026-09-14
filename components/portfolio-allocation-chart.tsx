'use client'

import { useId } from 'react'

type Bucket = {
    bucket: string
    value: number
    weight: number
    holdingCount: number
}

const BUCKET_COLORS: Record<string, string> = {
    'Equity - Large Cap': 'var(--chart-forest)',
    'Equity - Mid Cap': 'var(--chart-slate)',
    'Equity - Small Cap': 'var(--chart-ochre)',
    'Equity - Multi/ Flexi/ Focused': 'var(--chart-plum)',
    'ELSS (Tax Saver)': 'var(--chart-olive)',
    'Hybrid': 'var(--chart-clay)',
    'Debt': 'var(--chart-steel)',
    'Liquid': 'var(--chart-teal)',
    'Other': 'var(--chart-stone)',
    'Uncategorized': 'var(--chart-ash)',
}

export function PortfolioAllocationChart({ buckets, totalValue }: { buckets: Bucket[]; totalValue: number }) {
    const id = useId()
    // Preserve zero-valued categories in the text alternative, not as invented slices.
    const sortedBuckets = [...buckets].sort((a, b) => b.value - a.value)
    const chartBuckets = sortedBuckets.filter((b) => b.value > 0)
    const canPlot = Number.isFinite(totalValue) && totalValue > 0 && buckets.every((b) => Number.isFinite(b.value) && b.value >= 0)
    const fmtInr = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    const size = 200
    const center = size / 2
    const radius = size / 2 - 2
    const slices = chartBuckets.reduce<{ angle: number; slices: Array<{ bucket: string; path: string; fullCircle: boolean }> }>((acc, b) => {
        const fraction = canPlot ? b.value / totalValue : 0
        const angle = fraction * Math.PI * 2
        const end = acc.angle + angle
        const x1 = center + radius * Math.cos(acc.angle)
        const y1 = center + radius * Math.sin(acc.angle)
        const x2 = center + radius * Math.cos(end)
        const y2 = center + radius * Math.sin(end)
        acc.slices.push({
            bucket: b.bucket,
            fullCircle: fraction === 1,
            path: `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${angle > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`,
        })
        return { angle: end, slices: acc.slices }
    }, { angle: -Math.PI / 2, slices: [] }).slices

    return (
        <div className="min-w-0">
            <p className="mb-4 text-sm text-secondary">Total category value <span className="font-semibold tabular-nums text-primary">{fmtInr(totalValue)}</span></p>
            {buckets.length === 0 ? (
                <p className="rounded-lg border border-hairline bg-subtle px-4 py-6 text-sm text-secondary">No allocation data available.</p>
            ) : (
                <div className="flex min-w-0 flex-col gap-6 xl:flex-row xl:items-center">
                    {canPlot && chartBuckets.length > 0 ? (
                        <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto h-48 w-48 max-w-full shrink-0" role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
                            <title id={`${id}-title`}>Portfolio allocation by category</title>
                            <desc id={`${id}-description`}>Category areas represent portfolio value. All category names, weights, rupee values and holding counts appear in the table.</desc>
                            {slices.map((slice, i) => slice.fullCircle ? (
                                <circle key={i} cx={center} cy={center} r={radius} fill={BUCKET_COLORS[slice.bucket] ?? 'var(--chart-stone)'} stroke="var(--surface)" strokeWidth={2} />
                            ) : (
                                <path key={i} d={slice.path} fill={BUCKET_COLORS[slice.bucket] ?? 'var(--chart-stone)'} stroke="var(--surface)" strokeWidth={2} />
                            ))}
                            <circle cx={center} cy={center} r={radius * 0.55} fill="var(--surface)" />
                            <text x={center} y={center - 4} textAnchor="middle" fill="var(--primary-ink)" fontSize={20}>{buckets.length}</text>
                            <text x={center} y={center + 17} textAnchor="middle" fill="var(--secondary-ink)" fontSize={13}>{buckets.length === 1 ? 'category' : 'categories'}</text>
                        </svg>
                    ) : (
                        <p className="text-sm text-secondary">{totalValue === 0 ? 'Total value is zero; there are no allocation slices to plot.' : 'Allocation cannot be plotted from the available values.'}</p>
                    )}
                    <div role="region" aria-label="Allocation data" tabIndex={0} className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-hairline">
                        <table className="w-full min-w-[480px] text-sm tabular-nums">
                            <caption className="sr-only">Allocation categories, weights, values and holding counts</caption>
                            <thead className="bg-subtle text-secondary"><tr><th scope="col" className="px-3 py-3 text-left">Category</th><th scope="col" className="px-3 py-3 text-right">Weight</th><th scope="col" className="px-3 py-3 text-right">Value (₹)</th><th scope="col" className="px-3 py-3 text-right">Holdings</th></tr></thead>
                            <tbody className="divide-y divide-hairline">
                                {sortedBuckets.map((b, i) => (
                                    <tr key={`${b.bucket}-${i}`}>
                                        <th scope="row" className="min-w-44 px-3 py-3 text-left font-normal">
                                            <span className="flex items-start gap-2"><span aria-hidden="true" className="mt-1.5 h-3 w-3 shrink-0 rounded-sm border border-control" style={{ backgroundColor: BUCKET_COLORS[b.bucket] ?? 'var(--chart-stone)' }} /><span className="break-words">{b.bucket}</span></span>
                                        </th>
                                        <td className="whitespace-nowrap px-3 py-3 text-right">{(b.weight * 100).toFixed(1)}%</td>
                                        <td className="whitespace-nowrap px-3 py-3 text-right">{fmtInr(b.value)}</td>
                                        <td className="px-3 py-3 text-right">{b.holdingCount}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}
