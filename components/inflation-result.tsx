'use client'

import { useRouter } from 'next/navigation'
import type { InflationResult } from '../lib/inflation/compute'
import DisclaimerBanner from './disclaimer-banner'
import { StatusMessage } from './ui/status-message'

const SLEEVE_LABELS: Record<string, string> = {
  general: 'General',
  medical: 'Medical',
  education: 'Education',
  lifestyle: 'Lifestyle',
}

const CONFIDENCE_NOTE: Record<string, string> = {
  high: 'All profile questions were answered, so this estimate uses your inputs directly.',
  medium: 'Some optional defaults were used where answers were not provided.',
  low: 'Several inputs were missing, so the estimate falls back to equal weights across sleeves.',
}

export default function InflationResultView({ result }: { result: InflationResult }) {
  const router = useRouter()

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-hairline bg-surface p-6 text-center md:p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-secondary">
          Your personal inflation rate
        </p>
        <p className="mt-3 font-editorial text-4xl font-semibold tabular-nums text-forest">
          {(result.rate * 100).toFixed(2)}%
        </p>
        <p className="mt-2 text-sm capitalize text-secondary">
          Confidence: <span className="font-medium text-primary">{result.confidence}</span>
        </p>
        <p className="mx-auto mt-3 max-w-md text-xs text-secondary">
          {CONFIDENCE_NOTE[result.confidence] ?? CONFIDENCE_NOTE.medium}
        </p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-hairline bg-surface">
        <div className="border-b border-hairline px-4 py-3 md:px-6 md:py-4">
          <h2 className="font-editorial text-lg text-primary">How the estimate breaks down</h2>
          <p className="text-sm text-secondary">
            Each sleeve&rsquo;s contribution equals its weight multiplied by its sleeve rate.
          </p>
        </div>
        <div className="overflow-x-auto" role="region" aria-label="Inflation breakdown table" tabIndex={0}>
          <table className="w-full min-w-[28rem] text-sm">
            <caption className="sr-only">
              Inflation breakdown by sleeve, showing weight, sleeve rate, and contribution.
            </caption>
            <thead className="bg-subtle text-xs uppercase tracking-wide text-secondary">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-medium md:px-6">
                  Sleeve
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium md:px-6">
                  Weight
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium md:px-6">
                  Sleeve rate
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium md:px-6">
                  Contribution
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {result.breakdown.map((b) => (
                <tr key={b.sleeve} className="hover:bg-subtle/50">
                  <th scope="row" className="px-4 py-3 text-left font-medium text-primary md:px-6">
                    {SLEEVE_LABELS[b.sleeve] ?? b.sleeve}
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums text-secondary md:px-6">
                    {(b.weight * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-secondary md:px-6">
                    {(b.rate * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold text-primary md:px-6">
                    {(b.contribution * 100).toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <StatusMessage tone="info">
        This is an educational estimate, not a forecast. Inflation varies over time and across regions.
      </StatusMessage>

      <DisclaimerBanner />

      <button
        onClick={() => router.push('/')}
        className="inline-flex w-full items-center justify-center rounded-lg bg-forest px-5 py-3 text-sm font-semibold text-forest-contrast transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
      >
        Continue
      </button>
    </div>
  )
}
