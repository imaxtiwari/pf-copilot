import { eq, desc, sql } from 'drizzle-orm'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import * as schema from '@/db/schema'
import { getCurrentUser } from '@/lib/auth/dev-user'
import { computeRealReturns } from '@/lib/inflation/real-returns'
import { computePersonalInflation } from '@/lib/inflation/compute'
import { RealVsNominal } from '@/components/real-vs-nominal'
import { PortfolioTable } from '@/components/portfolio-table'
import { PortfolioTimelineChart } from '@/components/portfolio-timeline-chart'
import { PortfolioAllocationChart } from '@/components/portfolio-allocation-chart'
import { PortfolioConcentration } from '@/components/portfolio-concentration'
import { getLatestInsight } from '@/lib/portfolio/insights'
import { parseNominalReturn1y } from '@/lib/inflation/parse-return'
import { describeAgeBand, ageBasedEquityBand } from '@/lib/portfolio/allocation'
import { getAllocationForUser } from '@/lib/portfolio/get-allocation'
import { buildPortfolioWorkspaceState } from '@/lib/portfolio/workspace-state'
import { AgentActivityPanel } from '@/components/agent-activity-panel'
import type { UserProfileInput } from '@/lib/inflation/compute'
import type { InflationConfidence } from '@/lib/validation/schemas'
import { isStale } from '@/lib/freshness'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'

// ── page ──────────────────────────────────────────────────────────────────────

export default async function PortfolioPage() {
  const user = await getCurrentUser()

  // ── no session ──────────────────────────────────────────────────────────────
  if (!user) {
    redirect('/login')
  }

  const userId = user.userId

  // ── fetch holdings ──────────────────────────────────────────────────────────
  const holdingRows = await db
    .select({
      schemeCode: schema.portfolioHoldings.schemeCode,
      schemeName: schema.portfolioHoldings.schemeName,
      units: schema.portfolioHoldings.units,
      nav: schema.portfolioHoldings.nav,
      marketValue: schema.portfolioHoldings.marketValue,
    })
    .from(schema.portfolioHoldings)
    .where(eq(schema.portfolioHoldings.userId, userId))
    .orderBy(desc(schema.portfolioHoldings.marketValue))

  // ── empty state ─────────────────────────────────────────────────────────────
  if (holdingRows.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader title="Portfolio" subtitle="Your holdings, in perspective." />
        <StatusMessage tone="info" title="No holdings yet">
          <p>No mutual-fund holdings have been imported. Upload your CAS to see your portfolio.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/portfolio/upload" className="inline-flex min-h-11 items-center rounded-lg bg-forest px-4 py-2 font-semibold text-[var(--forest-contrast)]">Upload CAS PDF →</Link>
            <Link href="/portfolio/equity" className="inline-flex min-h-11 items-center px-3 py-2 underline">Equity →</Link>
          </div>
        </StatusMessage>
        <p className="mt-6 text-sm">PF Copilot · Educational tool · Not investment advice</p>
      </main>
    )
  }

  // ── inflation rate ──────────────────────────────────────────────────────────
  const profile = await db.query.userProfile.findFirst({
    where: eq(schema.userProfile.userId, userId),
  })

  let inflationRate: number
  let inflationConfidence: InflationConfidence

  if (profile?.inflationRate) {
    inflationRate = Number(profile.inflationRate)
    inflationConfidence = (profile.inflationConfidence as InflationConfidence) ?? 'low'
  } else {
    // Recompute from profile fields (may be low confidence)
    const input: UserProfileInput = {
      age: profile?.age ?? undefined,
      city_tier: (profile?.cityTier as UserProfileInput['city_tier']) ?? undefined,
      monthly_rent: profile?.monthlyRent ? Number(profile.monthlyRent) : undefined,
      owns_home: profile?.ownsHome ?? undefined,
      dependents: (profile?.dependents as UserProfileInput['dependents']) ?? undefined,
      medical_conditions: profile?.medicalConditions ?? undefined,
    }
    const computed = computePersonalInflation(input)
    inflationRate = computed.rate
    inflationConfidence = computed.confidence
  }

  // ── factsheet returns ───────────────────────────────────────────────────────
  const schemeCodes = [
    ...new Set(holdingRows.filter((h) => h.schemeCode).map((h) => h.schemeCode!)),
  ]

  const returnsChunks: Array<{
    schemeCode: string
    chunkText: string
    factsheetDate: string
    lastSyncedAt: Date | null
    freshnessDays: number | null
    isStale: boolean | null
  }> =
    schemeCodes.length > 0
      ? (
        await db.execute(
          sql`
              SELECT DISTINCT ON (scheme_code)
                scheme_code,
                chunk_text,
                factsheet_date,
                last_synced_at,
                freshness_days,
                is_stale
              FROM factsheet_chunks
              WHERE scheme_code = ANY(${schemeCodes}::text[])
                AND section = 'returns'
              ORDER BY scheme_code, factsheet_date DESC
            `,
        )
      ).rows.map((r) => ({
        schemeCode: (r as { scheme_code: string }).scheme_code,
        chunkText: (r as { chunk_text: string }).chunk_text,
        factsheetDate: (r as { factsheet_date: string }).factsheet_date,
        lastSyncedAt: (r as { last_synced_at: Date | null }).last_synced_at,
        freshnessDays: (r as { freshness_days: number | null }).freshness_days,
        isStale: (r as { is_stale: boolean | null }).is_stale,
      }))
      : []

  const staleSchemes = returnsChunks.filter((c) => isStale(c)).map((c) => c.schemeCode)

  const returnsMap = new Map(
    returnsChunks.map((c) => [c.schemeCode, { chunkText: c.chunkText, factsheetDate: c.factsheetDate }]),
  )

  // ── assemble inputs for pure function ───────────────────────────────────────
  const holdingsForComputation = holdingRows.map((h) => {
    const returnsEntry = h.schemeCode ? returnsMap.get(h.schemeCode) : undefined
    return {
      scheme_code: h.schemeCode,
      scheme_name: h.schemeName,
      market_value: Number(h.marketValue),
      nominal_return_1y: returnsEntry ? parseNominalReturn1y(returnsEntry.chunkText) : null,
      factsheet_date: returnsEntry?.factsheetDate ?? null,
    }
  })

  const result = computeRealReturns(holdingsForComputation, inflationRate)
  const missingCount = result.per_holding.filter((h) => h.nominal_return_1y === null).length

  // ── latest insight card ─────────────────────────────────────────────────────
  let insight: Awaited<ReturnType<typeof getLatestInsight>> = null
  let insightFailed = false
  if (holdingRows.length > 0) {
    try {
      insight = await getLatestInsight(userId)
    } catch {
      insightFailed = true
    }
  }

  const snapshotRows = await db
    .select({
      asOfDate: schema.portfolioSnapshots.asOfDate,
      totalValue: schema.portfolioSnapshots.totalValue,
      realReturnAnnualized: schema.portfolioSnapshots.realReturnAnnualized,
    })
    .from(schema.portfolioSnapshots)
    .where(eq(schema.portfolioSnapshots.userId, userId))
    .orderBy(schema.portfolioSnapshots.asOfDate)

  const timelineData = snapshotRows.map((r) => ({
    as_of_date: r.asOfDate,
    total_value: Number(r.totalValue),
    real_return_annualized: r.realReturnAnnualized !== null ? Number(r.realReturnAnnualized) : null,
  }))

  // Compute XIRR on the server for the initial render
  const { computePortfolioXIRR } = await import('@/lib/portfolio/xirr')
  const xirr = computePortfolioXIRR(
    timelineData.map((d) => ({ asOfDate: d.as_of_date, totalValue: d.total_value })),
  )

  const latestRolling1y = timelineData[timelineData.length - 1]?.real_return_annualized ?? null

  // ── allocation data ─────────────────────────────────────────────────────────
  let allocation: {
    ok: boolean
    data: {
      buckets: Array<{
        bucket: string
        value: number
        weight: number
        holdingCount: number
      }>
      totalValue: number
      topHoldings: Array<{
        schemeName: string
        schemeCode: string | null
        marketValue: number
        bucket: string
        amfiCategory: string | null
      }>
      unknownWeight: number
    }
  } = { ok: false, data: { buckets: [], totalValue: 0, topHoldings: [], unknownWeight: 0 } }

  try {
    allocation = await getAllocationForUser(userId)
  } catch {
    // Preserve the failure state; never present this fallback as zero exposure.
  }

  const age = profile?.age ?? null
  const ageBand = describeAgeBand(age)
  const equityBand = ageBasedEquityBand(age)
  const equityWeight = allocation.ok
    ? allocation.data.buckets
      .filter((b) =>
        [
          'Equity - Large Cap',
          'Equity - Mid Cap',
          'Equity - Small Cap',
          'Equity - Multi/ Flexi/ Focused',
          'ELSS (Tax Saver)',
        ].includes(b.bucket),
      )
      .reduce((sum, b) => sum + b.weight, 0)
    : 0

  const workspaceState = buildPortfolioWorkspaceState({
    holdings: holdingRows.map((h) => ({
      schemeName: h.schemeName,
      schemeCode: h.schemeCode,
      marketValue: Number(h.marketValue),
    })),
    totalValue: result.portfolio.total_value,
    inflationRate,
    inflationConfidence,
    realReturn: result.portfolio.weighted_real_return_1y,
    coverageRatio:
      result.per_holding.length > 0
        ? result.per_holding.filter((h) => h.nominal_return_1y !== null).length /
        result.per_holding.length
        : 0,
    equityWeight,
    buckets: allocation.ok ? allocation.data.buckets.map((b) => ({ bucket: b.bucket, weight: b.weight })) : [],
    insight: insight ? { title: insight.title, template: insight.template } : null,
  })

  // The shared workspace contract has no error status. Keep unavailable evidence
  // explicit rather than presenting fallback allocation values as completed analysis.
  if (!allocation.ok || insightFailed) {
    workspaceState.agents = workspaceState.agents.map((agent) => {
      if ((!allocation.ok && agent.name === 'Risk Analyst') || agent.name === 'Copilot') {
        return { ...agent, status: 'idle', currentTask: 'Some portfolio data is unavailable', evidence: [], progress: undefined, nextStep: 'Reload portfolio to retry unavailable data' }
      }
      return agent
    })
    workspaceState.activity = []
    workspaceState.summary = 'Portfolio partially available; see the data notices above.'
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:space-y-8 lg:px-8">
      {/* Header row */}
      <PageHeader title="Portfolio" subtitle="Your holdings, in perspective.">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/portfolio/upload" className="inline-flex min-h-11 items-center rounded-lg border border-control bg-surface px-4 py-2 font-semibold hover:bg-subtle">Update CAS</Link>
          <Link href="/portfolio/equity" className="inline-flex min-h-11 items-center px-3 py-2 underline">Equity →</Link>
        </div>
      </PageHeader>

      <section aria-label="Portfolio overview" className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="text-sm">Total mutual-fund value</p>
          <p className="mt-1 break-words text-3xl font-semibold tabular-nums text-primary sm:text-4xl">₹{result.portfolio.total_value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
        </div>
        <p className="text-sm tabular-nums">{holdingRows.length} holding{holdingRows.length !== 1 ? 's' : ''} · Based on imported CAS data</p>
      </section>

      <RealVsNominal portfolio={result.portfolio} perHolding={result.per_holding} inflationConfidence={inflationConfidence} />

      {/* Freshness warning */}
      {staleSchemes.length > 0 && (
        <div
          className="mb-6 rounded border border-hairline bg-warning px-4 py-3 text-sm text-warning"
          data-testid="freshness-warning"
        >
          <strong>Data freshness:</strong>{' '}
          {staleSchemes.length} scheme{staleSchemes.length === 1 ? '' : 's'} have stale factsheet data
          ({staleSchemes.slice(0, 3).join(', ')}{staleSchemes.length > 3 ? '…' : ''}). Returns shown may
          not reflect the latest available information.{' '}
          <Link href="/portfolio/upload" className="font-semibold underline underline-offset-2">
            Re-upload CAS
          </Link>{' '}
          after syncing the latest AMFI master.
        </div>
      )}

      {insightFailed && (
        <StatusMessage tone="error" title="Portfolio insight unavailable">
          Holdings and returns are still shown. <a href="/portfolio" className="inline-flex min-h-11 items-center underline">Reload portfolio to retry</a>.
        </StatusMessage>
      )}
      {!insight && !insightFailed && <p className="text-sm">No portfolio insight is available yet.</p>}
      {insight && (
        <section
          className="mb-6 rounded-xl border-l-4 border-forest bg-surface p-4 sm:p-6"
          aria-label="Portfolio insight"
          data-testid="insight-card"
        >
          <div className="mb-2 flex flex-wrap items-baseline gap-2">
            <span className="text-sm text-secondary">Source note</span>
            <h2 className="w-full break-words text-2xl font-semibold text-primary">{insight.title}</h2>
            <span className="ml-auto rounded bg-subtle px-2 py-0.5 text-xs uppercase tracking-wide text-secondary">
              Insight
            </span>
          </div>
          <p className="text-sm leading-relaxed text-primary">{insight.body}</p>
          <p className="mt-2 text-sm text-secondary">
            This insight is generated from your CAS data for educational purposes only. It is not
            investment advice.
          </p>
        </section>
      )}

      {/* Timeline section */}
      <section className="mb-6 rounded-xl border border-hairline bg-surface p-4 sm:p-6">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="text-2xl font-semibold text-primary">Portfolio journey</h2>
          <div className="flex flex-wrap gap-3 text-sm text-secondary">
            {xirr === null && <span>XIRR: — (insufficient history)</span>}
            {xirr !== null && (
              <span>
                XIRR:{' '}
                <span className="font-semibold tabular-nums text-primary">
                  {(xirr * 100).toFixed(2)}%
                </span>
              </span>
            )}
            {latestRolling1y === null && <span>Latest real return: — (unavailable)</span>}
            {latestRolling1y !== null && (
              <span>
                Latest real return:{' '}
                <span className="font-semibold tabular-nums text-primary">
                  {(latestRolling1y * 100).toFixed(2)}%
                </span>
              </span>
            )}
            <span>{timelineData.length} snapshot{timelineData.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <PortfolioTimelineChart data={timelineData} />
      </section>

      {/* Allocation section */}
      {!allocation.ok && (
        <StatusMessage tone="error" title="Allocation unavailable">
          Category weights and concentration could not be loaded. This is not zero exposure. <a href="/portfolio" className="inline-flex min-h-11 items-center underline">Reload portfolio to retry</a>.
        </StatusMessage>
      )}
      {allocation.ok && (
        <section className="mb-6 rounded-xl border border-hairline bg-surface p-4 sm:p-6">
          <div className="mb-4">
            <h2 className="text-2xl font-semibold text-primary">Allocation by category</h2>
            <p className="text-sm text-secondary">
              Buckets are based on AMFI categories or scheme-name keywords, not advice.
            </p>
          </div>

          <div className="mb-4 rounded border border-hairline bg-subtle p-3">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-secondary">Equity exposure</span>
              <span className="font-semibold tabular-nums text-primary">{allocation.data.totalValue > 0 ? `${(equityWeight * 100).toFixed(1)}%` : '— (zero portfolio value)'}</span>
            </div>
            {age !== null && ageBand && allocation.data.totalValue > 0 && (
              <div aria-hidden="true" className="relative h-3 w-full rounded-full bg-subtle">
                <div
                  className="absolute top-0 h-3 rounded-full bg-forest-subtle"
                  style={{
                    left: `${equityBand.min * 100}%`,
                    width: `${(equityBand.max - equityBand.min) * 100}%`,
                  }}
                />
                <div
                  className="absolute top-0 h-3 w-1 rounded-full bg-forest"
                  style={{
                    left: `${Math.min(Math.max(equityWeight * 100, 0), 100)}%`,
                  }}
                />
              </div>
            )}
            {age === null && <p className="text-sm text-secondary">Share your age to see a reference band.</p>}
          </div>

          <div className="mb-4">
            <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-secondary">
              {ageBand.label}
            </h3>
            <p className="text-sm text-secondary">{ageBand.description}</p>
            {age !== null && <p className="mt-1 text-sm tabular-nums text-secondary">Reference equity band: {(equityBand.min * 100).toFixed(0)}–{(equityBand.max * 100).toFixed(0)}%. Descriptive context, not a target allocation.</p>}
          </div>

          <div className="mb-6">
            <PortfolioAllocationChart
              buckets={allocation.data.buckets}
              totalValue={allocation.data.totalValue}
            />
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-primary">Top holdings</h3>
            <PortfolioConcentration
              holdings={allocation.data.topHoldings}
              totalValue={allocation.data.totalValue}
            />
          </div>

          {allocation.data.unknownWeight > 0.1 && (
            <p className="mt-4 text-sm text-secondary">
              {((allocation.data.unknownWeight) * 100).toFixed(1)}% of your portfolio is in categories we
              could not clearly classify yet. Review the holdings list or update your CAS after
              syncing the latest AMFI master.
            </p>
          )}

          <div className="mt-4 rounded border border-hairline bg-subtle px-3 py-2 text-sm text-secondary">
            This is a descriptive view of what you already hold. It is not guidance to add, exit,
            or change any fund.
          </div>
        </section>
      )}

      {/* Holdings table */}
      <div className="mb-4">
        <h2 className="mb-3 text-2xl font-semibold text-primary">Holdings breakdown</h2>
        <PortfolioTable perHolding={result.per_holding} />
      </div>

      {/* Missing data note */}
      {missingCount > 0 && (
        <p className="mb-6 text-sm text-secondary">
          &quot;—&quot; means no factsheet returns data is available for that holding.{' '}
          {missingCount === holdingRows.length
            ? 'Run the factsheet ingestion script to populate return data.'
            : `${missingCount} of ${holdingRows.length} holdings missing.`}
        </p>
      )}

      {/* Compact AI Workspace summary remains secondary to portfolio evidence. */}
      <section aria-label="Portfolio analysis workspace" data-testid="portfolio-workspace-panel">
        <h2 className="mb-3 text-2xl">Analysis workspace</h2>
        <AgentActivityPanel state={workspaceState} expanded={false} />
      </section>

      {/* Disclaimer */}
      <div className="mb-6">
        <div className="rounded border border-hairline bg-warning px-4 py-3 text-sm text-warning">
          <strong>Educational estimates only.</strong> These figures are based on your CAS and AMFI
          factsheet data. Returns shown are 1-year trailing from the most recent factsheet — not
          your personal cost-basis return. Talk to your advisor before transacting.
        </div>
      </div>

      {/* Onboarding nudge if low confidence */}
      {inflationConfidence === 'low' && (
        <div className="mb-6 rounded border border-hairline bg-subtle px-4 py-3 text-sm text-secondary">
          Your inflation estimate is based on default assumptions.{' '}
          <Link href="/onboarding" className="font-semibold underline underline-offset-2">
            Complete onboarding →
          </Link>{' '}
          to get a personalised rate.
        </div>
      )}

      <p className="text-center text-sm text-secondary">
        PF Copilot · Educational tool · Not investment advice
      </p>
    </main>
  )
}
