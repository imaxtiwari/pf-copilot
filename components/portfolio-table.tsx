import type { PerHoldingResult } from '@/lib/inflation/real-returns'

function fmtInr(val: number): string {
  return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 0 })
}

function fmtPct(val: number | null): string {
  if (val === null) return '—'
  return `${(val * 100).toFixed(2)}%`
}

export function PortfolioTable({ perHolding }: { perHolding: PerHoldingResult[] }) {
  if (perHolding.length === 0) return <p className="text-sm text-secondary">No holdings to show.</p>

  const total = perHolding.reduce((s, h) => s + h.market_value, 0)

  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-surface">
      <div className="overflow-x-auto" role="region" aria-label="Holdings: values, weights and trailing one-year returns" tabIndex={0}>
        <table className="w-full min-w-[640px] text-sm tabular-nums">
          <caption className="sr-only">Holdings: values, weights and trailing one-year returns</caption>
          <thead>
            <tr className="border-b border-hairline bg-subtle text-left text-sm font-semibold uppercase tracking-wide text-secondary">
              <th scope="col" className="px-4 py-3">Scheme</th>
              <th scope="col" className="px-4 py-3 text-right">Value (₹)</th>
              <th scope="col" className="px-4 py-3 text-right">Weight</th>
              <th scope="col" className="px-4 py-3 text-right">Nominal 1yr</th>
              <th scope="col" className="px-4 py-3 text-right">Real 1yr</th>
              <th scope="col" className="px-4 py-3 text-right">Factsheet</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {perHolding.map((h, i) => {
              const weight = total > 0 ? (h.market_value / total) * 100 : 0
              return (
                <tr key={i} className="hover:bg-subtle">
                  <th scope="row" className="min-w-48 max-w-sm break-words px-4 py-3 text-left font-normal">
                    <span className="font-medium leading-snug text-primary">
                      {h.scheme_name}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums text-primary">
                    {fmtInr(h.market_value)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-secondary">
                    {weight.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-right">{fmtPct(h.nominal_return_1y)}</td>
                  <td className="px-4 py-3 text-right">{fmtPct(h.real_return_1y)}</td>
                  <td className="px-4 py-3 text-right text-sm text-secondary">
                    {h.factsheet_date ?? '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
          {/* Total row */}
          <tfoot>
            <tr className="border-t border-hairline bg-subtle">
              <th scope="row" className="px-4 py-2.5 text-left text-sm font-semibold text-primary">Total</th>
              <td className="px-4 py-2.5 text-right text-sm font-semibold tabular-nums text-primary">
                {fmtInr(total)}
              </td>
              <td colSpan={4} />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm text-secondary">— means factsheet data is unavailable, not a zero return. Values are shown in rupees.</p>
    </div>
  )
}
