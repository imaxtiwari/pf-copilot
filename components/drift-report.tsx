import React from 'react'

export interface DriftReportProps {
  data: {
    uploadedAt: string | Date
    previousUploadAt: string | Date | null
    daysBetweenUploads: number
    changes: {
      newPositions: Array<{ schemeName: string; units: number; currentValue: number }>
      exitedPositions: Array<{ schemeName: string; units: number; realisedValue: number }>
      increased: Array<{ schemeName: string; unitsDelta: number; valueDelta: number; reason: string }>
      decreased: Array<{ schemeName: string; unitsDelta: number; valueDelta: number; reason: string }>
      unchanged: Array<{ schemeName: string }>
    }
    portfolioReturn: {
      nominalReturn: number
      periodDays: number
      annualizedReturn: number
    }
    sipDetection: Array<{
      schemeName: string
      estimatedMonthlyAmount: number
      confidence: 'HIGH' | 'MEDIUM' | 'LOW'
    }>
    driftFromRecommendation: {
      allocationDrift: Array<{
        schemeName: string
        recommendedWeight: number
        currentWeight: number
        drift: number
      }>
      rebalancingNeeded: boolean
      rebalancingUrgency: 'HIGH' | 'MEDIUM' | 'LOW'
    } | null
  }
}

export function DriftReport({ data }: DriftReportProps) {
  if (!data) return null

  const {
    daysBetweenUploads,
    changes,
    portfolioReturn,
    sipDetection,
    driftFromRecommendation
  } = data

  const hasChanges =
    changes.newPositions.length > 0 ||
    changes.exitedPositions.length > 0 ||
    changes.increased.length > 0 ||
    changes.decreased.length > 0

  return (
    <div className="rounded-xl border border-hairline bg-surface p-6">
      <p className="mb-4 text-sm text-secondary">Educational comparison of supplied observations, not investment advice. Source flags describe the report; they are not instructions to change holdings.</p>
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-semibold text-primary">Portfolio Drift & Activity</h3>
          <p className="text-sm text-secondary">
            {daysBetweenUploads > 0
              ? `Comparison since your last upload (${daysBetweenUploads} days ago)`
              : 'Initial CAS upload analysis'}
          </p>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-sm text-secondary">Period Return:</span>
            <span
              className="text-lg font-semibold tabular-nums text-primary"
            >
              {portfolioReturn.nominalReturn >= 0 ? '+' : ''}
              {portfolioReturn.nominalReturn}%
            </span>
            {daysBetweenUploads > 0 && (
              <span className="text-sm text-secondary">
                ({portfolioReturn.annualizedReturn >= 0 ? '+' : ''}
                {portfolioReturn.annualizedReturn}% p.a.)
              </span>
            )}
        </div>
      </div>

      {/* Changes list */}
      <div className="mt-6">
        <h4 className="text-sm font-semibold uppercase tracking-wider text-secondary">
          Position Updates
        </h4>

        {!hasChanges && (
          <p className="mt-2 text-sm text-secondary italic">No position changes detected.</p>
        )}

        {hasChanges && (
          <div className="mt-3 space-y-2">
            {/* New positions */}
            {changes.newPositions.map((pos, idx) => (
              <div
                key={`new-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2 text-sm border border-hairline"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-secondary">+</span>
                  <span className="font-medium text-primary">{pos.schemeName}</span>
                </div>
                <span className="text-secondary text-sm">
                  New position · ₹{pos.currentValue.toLocaleString('en-IN')}
                </span>
              </div>
            ))}

            {/* Exited positions */}
            {changes.exitedPositions.map((pos, idx) => (
              <div
                key={`exit-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2 text-sm border border-hairline"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-secondary">-</span>
                  <span className="font-medium text-primary">{pos.schemeName}</span>
                </div>
                <span className="text-secondary text-sm">
                  Exited · ₹{pos.realisedValue.toLocaleString('en-IN')} realised
                </span>
              </div>
            ))}

            {/* Increased */}
            {changes.increased.map((pos, idx) => (
              <div
                key={`inc-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2 text-sm border border-hairline"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-secondary">↑</span>
                  <span className="font-medium text-primary">{pos.schemeName}</span>
                </div>
                <span className="text-secondary text-sm">
                  +{pos.unitsDelta.toFixed(3)} units · {pos.reason}
                </span>
              </div>
            ))}

            {/* Decreased */}
            {changes.decreased.map((pos, idx) => (
              <div
                key={`dec-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-subtle px-3 py-2 text-sm border border-hairline"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-secondary">↓</span>
                  <span className="font-medium text-primary">{pos.schemeName}</span>
                </div>
                <span className="text-secondary text-sm">
                  {pos.unitsDelta.toFixed(3)} units · {pos.reason}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SIP Detection */}
      {sipDetection.length > 0 && (
        <div className="mt-6 border-t border-hairline pt-5">
          <h4 className="text-sm font-semibold uppercase tracking-wider text-secondary">
            Detected Active SIPs
          </h4>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {sipDetection.map((sip, idx) => (
              <div
                key={`sip-${idx}`}
                className="rounded-lg border border-hairline bg-subtle p-3 text-sm flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <span className="block font-medium text-primary">{sip.schemeName}</span>
                  <span className="text-secondary text-sm">
                    Est. Monthly Contribution: ₹{sip.estimatedMonthlyAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-primary uppercase">
                  {sip.confidence} Conf.
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Plan Drift Analysis */}
      {driftFromRecommendation && (
        <div className="mt-6 border-t border-hairline pt-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h4 className="text-sm font-semibold uppercase tracking-wider text-secondary">
              Allocation difference from supplied scenario
            </h4>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-secondary">Source drift flag:</span>
              <span
                className="rounded border border-hairline bg-subtle px-2.5 py-0.5 font-semibold"
              >
                {driftFromRecommendation.rebalancingNeeded
                  ? `YES (${driftFromRecommendation.rebalancingUrgency} priority)`
                  : 'NO'}
              </span>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-hairline" role="region" aria-label="Allocation drift" tabIndex={0}>
            <table className="w-full min-w-[540px] divide-y divide-hairline text-left text-sm tabular-nums">
              <caption className="sr-only">Supplied scenario and current allocation weights</caption>
              <thead className="bg-subtle text-secondary font-medium uppercase">
                <tr>
                  <th scope="col" className="px-4 py-2">Fund</th>
                  <th scope="col" className="px-4 py-2 text-right">Scenario weight</th>
                  <th scope="col" className="px-4 py-2 text-right">Current weight</th>
                  <th scope="col" className="px-4 py-2 text-right">Drift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-primary">
                {driftFromRecommendation.allocationDrift.map((d, idx) => {
                  const hasSignificantDrift = Math.abs(d.drift) > 5
                  return (
                    <tr
                      key={`drift-${idx}`}
                      className={hasSignificantDrift ? 'bg-subtle' : undefined}
                    >
                      <th scope="row" className="min-w-48 max-w-sm break-words px-4 py-2.5 font-medium">{d.schemeName}</th>
                      <td className="px-4 py-2.5 text-right">{d.recommendedWeight}%</td>
                      <td className="px-4 py-2.5 text-right">{d.currentWeight}%</td>
                      <td
                        className="px-4 py-2.5 text-right font-semibold tabular-nums text-primary"
                      >
                        {d.drift > 0 ? '+' : ''}
                        {d.drift}%
                        {hasSignificantDrift && (
                          <span className="ml-1 text-xs text-secondary font-normal">
                            (⚠️ &gt;5% Drift)
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
