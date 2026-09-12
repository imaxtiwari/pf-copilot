import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { and, eq, notInArray } from 'drizzle-orm'
import { db, withAuthContext } from '@/lib/db'
import * as schema from '@/db/schema'
import { getCurrentUser } from '@/lib/auth/user'
import { unauthorizedResponse } from '@/lib/auth/errors'
import { ok, err } from '@/lib/contracts/error-envelope'
import { rateLimit } from '@/lib/rate-limit'
import { inngest } from '@/lib/jobs/client'
import { PipelineJobType } from '@/lib/jobs/definitions'
import logger from '@/lib/logger'

const DISCLAIMER =
  'This is an educational simulation, not personalized investment advice. Consult a SEBI-registered investment advisor before acting.'

const ClientDataSchema = z.object({
  age: z.number().int().min(18).max(100),
  cityTier: z.enum(['metro', 'tier2', 'tier3']),
  monthlyRent: z.number().min(0),
  ownsHome: z.boolean(),
  dependents: z.enum(['none', 'spouse', 'kids', 'parents', 'multiple']),
  medicalConditions: z.boolean(),
  yearsToGoal: z.number().int().min(1).max(50).optional(),
  taxBracketPct: z.number().min(0).max(100).optional(),
})

const StartPipelineSchema = z.object({
  client_data: ClientDataSchema,
})

const TERMINAL_STATUSES = ['COMPLETED', 'FAILED', 'DEADLOCKED'] as const

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return unauthorizedResponse()
    const userId = user.userId

    const rate = await rateLimit(req, {
      key: 'pipeline:start',
      limit: 5,
      window: 3600,
      identifier: `user:${userId}`,
    })
    if (!rate.success) {
      return NextResponse.json(
        err('rate_limit_exceeded', `Try again in ${rate.retryAfter} seconds.`, { retry_after: rate.retryAfter }),
        { status: 429 },
      )
    }

    const body = await req.json().catch(() => null)
    if (!body) {
      return NextResponse.json(err('invalid_json', 'Request body must be valid JSON.'), { status: 400 })
    }

    const parsed = StartPipelineSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        err('validation_error', 'Invalid client onboarding data.', parsed.error.flatten()),
        { status: 400 },
      )
    }

    // Idempotent start: return existing active run if one exists.
    const activeRuns = await withAuthContext(userId, async (authDb) =>
      authDb
        .select({ runId: schema.pipelineRuns.runId, status: schema.pipelineRuns.status })
        .from(schema.pipelineRuns)
        .where(
          and(
            eq(schema.pipelineRuns.clientId, userId),
            notInArray(schema.pipelineRuns.status, [...TERMINAL_STATUSES]),
          ),
        )
        .limit(1),
    )

    if (activeRuns.length > 0) {
      return NextResponse.json(
        ok({
          pipeline_run_id: activeRuns[0].runId,
          status: activeRuns[0].status,
          disclaimer: DISCLAIMER,
        }),
        { status: 200 },
      )
    }

    const clientData = parsed.data.client_data

    const runId = await withAuthContext(userId, async (authDb) => {
      const [run] = await authDb
        .insert(schema.pipelineRuns)
        .values({
          clientId: userId,
          status: 'PENDING',
          stage: 'INTAKE',
          payload: { clientData },
        })
        .returning({ runId: schema.pipelineRuns.runId })
      return run.runId
    })

    await inngest.send({
      name: PipelineJobType.PIPELINE_START,
      data: { userId, runId, clientData },
    })

    logger.info({ userId, runId }, 'pipeline start: enqueued')

    return NextResponse.json(
      ok({
        pipeline_run_id: runId,
        status: 'STARTED',
        disclaimer: DISCLAIMER,
      }),
      { status: 201 },
    )
  } catch (e) {
    logger.error({ error: e instanceof Error ? e.message : String(e) }, 'pipeline start: failed')
    return NextResponse.json(err('internal_error', 'Failed to start pipeline.'), { status: 500 })
  }
}
