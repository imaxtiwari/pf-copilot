'use client'

function fmtInr(val: number): string {
    return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

export type ConcentrationHolding = {
    schemeName: string
    schemeCode: string | null
    marketValue: number
    bucket: string
}

export function PortfolioConcentration({
    holdings,
    totalValue,
}: {
    holdings: ConcentrationHolding[]
    totalValue: number
}) {
    if (holdings.length === 0) {
        return (
            <div className="rounded border border-hairline bg-subtle px-4 py-6 text-center text-sm text-secondary">
                No holdings to show.
            </div>
        )
    }

    const top5Weight =
        totalValue > 0
            ? holdings.slice(0, 5).reduce((sum, h) => sum + h.marketValue, 0) / totalValue
            : 0

    let observation = ''
    if (totalValue === 0) {
        observation = 'Total portfolio value is zero; concentration weights are not meaningful.'
    } else if (top5Weight >= 0.8) {
        observation = 'Your top 5 holdings make up most of this portfolio.'
    } else if (top5Weight >= 0.5) {
        observation = 'Your top 5 holdings account for about half the portfolio.'
    } else {
        observation = 'Your top 5 holdings are a relatively small share of the portfolio.'
    }

    return (
        <div>
            <p className="mb-3 text-sm text-secondary">{observation}</p>
            <div className="overflow-hidden rounded-xl border border-hairline bg-surface">
                <div className="overflow-x-auto" role="region" aria-label="Holding concentration by category" tabIndex={0}>
                    <table className="w-full min-w-[640px] text-sm tabular-nums">
          <caption className="sr-only">Holding concentration by category</caption>
                        <thead>
                            <tr className="border-b border-hairline bg-subtle text-left text-sm font-semibold uppercase tracking-wide text-secondary">
                                <th scope="col" className="px-4 py-3">Holding</th>
                                <th scope="col" className="px-4 py-3">Bucket</th>
                                <th scope="col" className="px-4 py-3 text-right">Value</th>
                                <th scope="col" className="px-4 py-3 text-right">Weight</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-hairline">
                            {holdings.map((h, i) => {
                                const weight =
                                    totalValue > 0 ? (h.marketValue / totalValue) * 100 : 0
                                return (
                                    <tr key={i} className="hover:bg-subtle">
                                        <th scope="row" className="min-w-48 max-w-sm break-words px-4 py-3 text-left font-normal">
                                            <span className="font-medium leading-snug text-primary">
                                                {h.schemeName}
                                            </span>
                                        </th>
                                        <td className="px-4 py-3 text-sm text-secondary">
                                            {h.bucket}
                                        </td>
                                        <td className="px-4 py-3 text-right tabular-nums text-primary">
                                            {fmtInr(h.marketValue)}
                                        </td>
                                        <td className="px-4 py-3 text-right tabular-nums text-primary">
                                            {weight.toFixed(1)}%
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
