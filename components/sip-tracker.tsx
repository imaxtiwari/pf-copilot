import React from 'react'

export interface SIPAdherenceReportProps {
  data: {
    recommendedSIPs: Array<{
      schemeName: string
      goalBucket: string
      monthlyAmount: number
      startDate: string | Date
    }>
    detectedSIPs: Array<{
      schemeName: string
      estimatedMonthlyAmount: number
      confidence: 'HIGH' | 'MEDIUM' | 'LOW'
      monthsRunning: number
    }>
    adherenceByFund: Array<{
      schemeName: string
      recommended: number
      actual: number
      status: 'ON_TRACK' | 'UNDER_INVESTING' | 'OVER_INVESTING' | 'NOT_STARTED' | 'UNDETECTED'
    }>
    overallAdherenceScore: number
    monthlyShortfall: number
    projectedCorpusImpact: number
    alerts: Array<{
      type: 'SIP_NOT_STARTED' | 'SIP_PAUSED' | 'AMOUNT_SHORT' | 'ON_TRACK'
      schemeName: string
      message: string
      urgency: 'HIGH' | 'MEDIUM' | 'LOW'
    }>
    projectionDetails: {
      goalName: string
      targetYear: number
    }
  }
}

export function SipTracker({ data }: SIPAdherenceReportProps) {
  if (!data) return null

  const {
    adherenceByFund,
    overallAdherenceScore,
    monthlyShortfall,
    projectedCorpusImpact,
    alerts,
    projectionDetails
  } = data

  const statusLabels = {
    ON_TRACK: 'Matches target',
    UNDER_INVESTING: 'Below target',
    OVER_INVESTING: 'Above target',
    NOT_STARTED: 'Not Started',
    UNDETECTED: 'Undetected'
  };

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-6">
      {/* Top Section: Header & Overall Score */}
      <div className="flex flex-col justify-between gap-6 border-b border-hairline pb-5 md:flex-row md:items-center">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-primary">SIP Adherence Tracker</h3>
          <p className="text-sm text-secondary">Monitoring monthly investment goals across CAS uploads</p>
        </div>
        <div className="flex items-center gap-4 rounded-xl border border-hairline bg-subtle px-4 py-2.5">
          <div className="text-center">
            <span className="block text-sm font-semibold uppercase tracking-wider text-secondary">Adherence Score</span>
            <span className="text-3xl font-semibold tabular-nums text-primary">
              {overallAdherenceScore}%
            </span>
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm text-secondary">Educational scenario only, not investment advice. Targets and projections are supplied assumptions, not forecasts or guarantees. — means no contribution was detected, not a confirmed zero.</p>

      {/* Grid: Funds Table + Projections/Alerts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        
        {/* Left Column: Funds Status (7 cols) */}
        <div className="min-w-0 lg:col-span-7">
          <h4 className="text-sm font-bold uppercase tracking-wider text-secondary mb-3">Investment Breakdown</h4>
          {adherenceByFund.length === 0 && <p className="mb-3 text-sm">No SIP contribution data available.</p>}
          <div className="overflow-hidden rounded-xl border border-hairline bg-surface">
            <div className="overflow-x-auto" role="region" aria-label="SIP contributions" tabIndex={0}>
              <table className="w-full min-w-[560px] divide-y divide-hairline text-sm tabular-nums">
                <caption className="sr-only">SIP targets and detected contributions</caption>
                <thead className="bg-subtle text-left text-sm font-semibold text-secondary">
                  <tr>
                    <th scope="col" className="px-4 py-3">Mutual Fund Scheme</th>
                    <th scope="col" className="px-4 py-3 text-right">Target SIP</th>
                    <th scope="col" className="px-4 py-3 text-right">Detected</th>
                    <th scope="col" className="px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-sm text-primary">
                  {adherenceByFund.map((fund, idx) => (
                    <tr key={idx} className="hover:bg-subtle transition-colors">
                      <th scope="row" className="min-w-48 max-w-sm break-words px-4 py-3.5 text-left font-medium text-primary">
                        {fund.schemeName}
                      </th>
                      <td className="px-4 py-3.5 text-right tabular-nums text-primary">
                        ₹{fund.recommended.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-primary">
                        {fund.status === 'UNDETECTED' ? '—' : `₹${fund.actual.toLocaleString('en-IN')}`}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center rounded border border-hairline bg-subtle px-2 py-1 text-sm font-medium text-secondary">
                          {statusLabels[fund.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Projection & Alerts (5 cols) */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          
          {/* Projection Callout */}
          {monthlyShortfall > 0 && (
            <div className="rounded-xl border border-hairline bg-subtle p-5">
              <span className="inline-flex items-center rounded-full bg-subtle px-2 py-0.5 text-sm font-semibold text-primary">
                Illustrative corpus difference
              </span>
              <p className="mt-3 text-sm text-primary leading-relaxed">
                At your current investment pace, your <span className="font-bold text-primary">{projectionDetails.goalName}</span> scenario shows a projected difference of{' '}
                <span className="font-bold text-secondary">₹{projectedCorpusImpact.toLocaleString('en-IN')}</span> for{' '}
                <span className="font-bold text-primary">{projectionDetails.targetYear}</span>.
              </p>
              <div className="mt-4 border-t border-hairline pt-3">
                <p className="text-sm text-secondary font-medium">
                  Reported monthly shortfall: <span className="font-semibold text-primary">₹{monthlyShortfall.toLocaleString('en-IN')}</span>. This estimate depends on scenario assumptions and is not a guaranteed outcome.
                </p>
              </div>
            </div>
          )}

          {monthlyShortfall === 0 && (
            <div className="rounded-xl border border-hairline bg-subtle p-5">
              <span className="inline-flex items-center rounded-full bg-subtle px-2 py-0.5 text-sm font-semibold text-primary">
                No reported monthly shortfall
              </span>
              <p className="mt-3 text-sm text-primary leading-relaxed">
                The supplied report records no monthly shortfall for{' '}
                <span className="font-bold text-primary">{projectionDetails.goalName}</span> scenario for{' '}
                <span className="font-bold text-primary">{projectionDetails.targetYear}</span>.
              </p>
            </div>
          )}

          {/* Alerts Section */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-secondary mb-3">Report observations</h4>
            {alerts.length === 0 && <p className="text-sm">No report observations.</p>}
            <div className="flex flex-col gap-2.5">
              {alerts.map((alert, idx) => (
                <div key={idx} className="rounded-lg border border-hairline bg-subtle p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="text-sm font-semibold leading-relaxed text-primary">
                      {alert.message}
                    </p>
                    <span className="shrink-0 text-sm text-secondary">
                      Source priority: {alert.urgency}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  )
}
