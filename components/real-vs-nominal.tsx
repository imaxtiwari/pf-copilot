// No forbidden words: buy / sell / should / recommend / best fund / good fund / bad fund / top pick
import { StatusMessage } from '@/components/ui/status-message'

type PortfolioSummary = {
  total_value: number
  weighted_nominal_return_1y: number | null
  weighted_real_return_1y: number | null
  coverage_ratio: number
  personal_inflation_rate: number
}

type PerHolding = {
  scheme_code: string | null
  scheme_name: string
  market_value: number
  nominal_return_1y: number | null
  real_return_1y: number | null
  factsheet_date: string | null
}

function pct(val: number | null, decimals = 2): string {
  if (val === null) return '—'
  return `${(val * 100).toFixed(decimals)}%`
}

export function RealVsNominal({
  portfolio,
  perHolding = [],
  inflationConfidence = 'medium',
}: {
  portfolio: PortfolioSummary
  perHolding?: PerHolding[]
  inflationConfidence?: 'low' | 'medium' | 'high'
}) {
  const { weighted_nominal_return_1y, weighted_real_return_1y, personal_inflation_rate, coverage_ratio } = portfolio

  const inflationEaten =
    weighted_nominal_return_1y !== null && weighted_real_return_1y !== null
      ? weighted_nominal_return_1y - weighted_real_return_1y
      : null

  const excludedFunds = perHolding.filter(
    (h) => h.nominal_return_1y === null && h.market_value > 0,
  )

  return (
    <section aria-label="Returns and purchasing power" className="rounded-xl border border-hairline bg-surface p-4 sm:p-6">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl">Returns & purchasing power</h2>
        <p className="text-sm tabular-nums">Based on {pct(coverage_ratio)} of portfolio value</p>
      </div>

      {/* Returns split: inflation is an input to Fisher, not a subtraction. */}
      <dl className="grid gap-6 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-secondary">Nominal 1-yr return</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums text-primary">{pct(weighted_nominal_return_1y)}</dd>
          <dd className="mt-1 text-sm text-secondary">What the factsheet shows</dd>
        </div>
        <div>
          <dt className="text-sm text-secondary">Personal inflation</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums text-primary">{pct(personal_inflation_rate)}</dd>
          <dd className="mt-1 text-sm text-secondary">Estimate · {inflationConfidence} confidence</dd>
        </div>
        <div className="border-l-2 border-forest pl-4">
          <dt className="text-sm text-secondary">Real return</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums text-primary">{pct(weighted_real_return_1y)}</dd>
          <dd className="mt-1 text-sm text-secondary">Purchasing-power change</dd>
        </div>
      </dl>

      {/* Explanation */}
      <div className="mt-6 space-y-2 border-t border-hairline pt-4 text-sm">
        <p>For each covered holding, the Fisher relationship is: real return = (1 + nominal return) / (1 + personal inflation) − 1.</p>
        <p>The weighted return uses your full portfolio value as the denominator; {pct(coverage_ratio)} of that value has factsheet return data. Missing returns are not estimates of zero.</p>
        {inflationEaten !== null ? (
          <p>Difference between the displayed nominal and real returns: <span className="font-semibold tabular-nums text-primary">{(inflationEaten * 100).toFixed(2)} percentage points</span>.</p>
        ) : (
          <p>— means a return is unavailable. {coverage_ratio === 0 ? 'No factsheet return data covers any of your portfolio yet.' : 'Available data is insufficient to display both returns.'}</p>
        )}
      </div>

      {inflationConfidence === 'low' && (
        <p className="mt-3 text-sm text-warning">
          Inflation estimate is based on default assumptions — complete your onboarding profile for a personalised rate.
        </p>
      )}

      {/* Excluded funds */}
      {excludedFunds.length > 0 && (
        <StatusMessage tone="warning" title="Funds excluded from return calculation" className="mt-5">
          <ul className="list-inside list-disc space-y-1">
            {excludedFunds.map((h, i) => (
              <li key={`${h.scheme_code ?? h.scheme_name}-${i}`} className="break-words">
                {h.scheme_name}{' '}
                <span className="tabular-nums">(₹{h.market_value.toLocaleString('en-IN')})</span>
              </li>
            ))}
          </ul>
        </StatusMessage>
      )}
    </section>
  )
}
