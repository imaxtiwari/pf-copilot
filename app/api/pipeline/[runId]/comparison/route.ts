import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { withAuthContext } from '@/lib/db'
import * as schema from '@/db/schema'
import { getCurrentUser } from '@/lib/auth/user'
import { unauthorizedResponse } from '@/lib/auth/errors'
import { ok, err } from '@/lib/contracts/error-envelope'
import { rateLimit } from '@/lib/rate-limit'
import logger from '@/lib/logger'

const DISCLAIMER =
  'This is an educational simulation, not personalized investment advice. Consult a SEBI-registered investment advisor before acting.'

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ runId: string }> },
) {
  try {
    const user = await getCurrentUser()
    if (!user) return unauthorizedResponse()
    const userId = user.userId

    const rate = await rateLimit(req, {
      key: 'pipeline:comparison',
      limit: 60,
      window: 60,
      identifier: `user:${userId}`,
    })
    if (!rate.success) {
      return NextResponse.json(
        err('rate_limit_exceeded', `Try again in ${rate.retryAfter} seconds.`, { retry_after: rate.retryAfter }),
        { status: 429 },
      )
    }

    const { runId } = await context.params
    const uuidCheck = z.string().uuid().safeParse(runId)
    if (!uuidCheck.success) {
      return NextResponse.json(err('validation_error', 'runId must be a valid UUID.'), { status: 400 })
    }

    const rows = await withAuthContext(userId, async (authDb) =>
      authDb
        .select({ runId: schema.pipelineRuns.runId })
        .from(schema.pipelineRuns)
        .where(eq(schema.pipelineRuns.runId, runId)),
    )

    if (rows.length === 0) {
      return NextResponse.json(err('not_found', 'Pipeline run not found.'), { status: 404 })
    }

    const reports = await withAuthContext(userId, async (authDb) =>
      authDb
        .select({ report: schema.comparisonReports.report, generatedAt: schema.comparisonReports.generatedAt })
        .from(schema.comparisonReports)
        .where(eq(schema.comparisonReports.pipelineRunId, runId)),
    )

    if (reports.length === 0) {
      return NextResponse.json(err('comparison_not_found', 'Comparison report not found.'), { status: 404 })
    }

    return NextResponse.json(
      ok({
        run_id: runId,
        comparison: reports[0].report,
        generated_at: reports[0].generatedAt,
        disclaimer: DISCLAIMER,
      }),
    )
  } catch (e) {
    logger.error({ error: e instanceof Error ? e.message : String(e) }, 'pipeline comparison: failed')
    return NextResponse.json(err('internal_error', 'Failed to retrieve comparison report.'), { status: 500 })
  }
}
