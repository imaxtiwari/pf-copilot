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
      key: 'pipeline:result',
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
        .select({
          runId: schema.pipelineRuns.runId,
          status: schema.pipelineRuns.status,
          stage: schema.pipelineRuns.stage,
        })
        .from(schema.pipelineRuns)
        .where(eq(schema.pipelineRuns.runId, runId)),
    )

    if (rows.length === 0) {
      return NextResponse.json(err('not_found', 'Pipeline run not found.'), { status: 404 })
    }

    const run = rows[0]

    if (run.status === 'FAILED') {
      return NextResponse.json(err('pipeline_failed', 'Pipeline run execution failed.'), { status: 500 })
    }

    if (run.status !== 'COMPLETED') {
      return NextResponse.json(
        ok({
          status: 'IN_PROGRESS',
          current_stage: run.stage,
          disclaimer: DISCLAIMER,
        }),
      )
    }

    const results = await withAuthContext(userId, async (authDb) =>
      authDb
        .select({ resultType: schema.pipelineResults.resultType, data: schema.pipelineResults.data })
        .from(schema.pipelineResults)
        .where(eq(schema.pipelineResults.pipelineRunId, runId)),
    )

    return NextResponse.json(
      ok({
        run_id: run.runId,
        status: run.status,
        results,
        disclaimer: DISCLAIMER,
      }),
    )
  } catch (e) {
    logger.error({ error: e instanceof Error ? e.message : String(e) }, 'pipeline result: failed')
    return NextResponse.json(err('internal_error', 'Failed to retrieve pipeline result.'), { status: 500 })
  }
}
