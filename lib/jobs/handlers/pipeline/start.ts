import { eq } from 'drizzle-orm'
import { inngest } from '../../client'
import { db } from '../../../db'
import * as schema from '../../../../db/schema'
import { PipelineJobType, type PipelineJobPayloadMap } from '../../definitions'
import { generateInsight, persistInsight } from '../../../portfolio/insights'
import logger from '../../../logger'
import {
  emitPipelineDurationMs,
  emitPipelineStageDuration,
  emitPipelineOutcome,
} from '../../../metrics'

const RETRY_POLICY = 3

type PipelineStep = {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>
}

type PipelineContext = {
  userId: string
  uploadId?: string
  runId: string
}

async function intakeRun(ctx: {
  userId: string
  uploadId?: string
  runId?: string
  clientData?: Record<string, unknown>
}): Promise<string> {
  if (ctx.runId) {
    const [existing] = await db
      .select({ runId: schema.pipelineRuns.runId, clientId: schema.pipelineRuns.clientId })
      .from(schema.pipelineRuns)
      .where(eq(schema.pipelineRuns.runId, ctx.runId))
      .limit(1)

    if (!existing) {
      throw new Error(`Pipeline run ${ctx.runId} not found`)
    }
    if (existing.clientId !== ctx.userId) {
      throw new Error(`Pipeline run ${ctx.runId} does not belong to user ${ctx.userId}`)
    }

    await db
      .update(schema.pipelineRuns)
      .set({ status: 'RUNNING', updatedAt: new Date() })
      .where(eq(schema.pipelineRuns.runId, ctx.runId))

    logger.info({ runId: ctx.runId, userId: ctx.userId }, 'pipeline: using existing run')
    return ctx.runId
  }

  const payload: Record<string, unknown> = ctx.uploadId ? { uploadId: ctx.uploadId } : { clientData: ctx.clientData ?? {} }
  const [run] = await db
    .insert(schema.pipelineRuns)
    .values({
      clientId: ctx.userId,
      status: 'RUNNING',
      stage: 'INTAKE',
      payload,
    })
    .returning({ runId: schema.pipelineRuns.runId })

  logger.info({ runId: run.runId, userId: ctx.userId, uploadId: ctx.uploadId }, 'pipeline: run created')
  return run.runId
}

async function loadHoldings(ctx: PipelineContext): Promise<number> {
  if (!ctx.uploadId) {
    logger.info({ runId: ctx.runId }, 'pipeline: no uploadId, skipping holdings load')
    return 0
  }

  const holdings = await db.query.portfolioHoldings.findMany({
    where: (h, { eq, and }) => and(eq(h.userId, ctx.userId), eq(h.casUploadId, ctx.uploadId)),
  })

  await db
    .update(schema.pipelineRuns)
    .set({ stage: 'PROFILING_AND_GOAL_ASSESSMENT', updatedAt: new Date() })
    .where(eq(schema.pipelineRuns.runId, ctx.runId))

  logger.info({ runId: ctx.runId, holdingsCount: holdings.length }, 'pipeline: holdings loaded')
  return holdings.length
}

async function generatePipelineInsight(ctx: PipelineContext): Promise<void> {
  if (!ctx.uploadId) {
    logger.info({ runId: ctx.runId }, 'pipeline: no uploadId, skipping insight generation')
    return
  }

  const insight = await generateInsight({ userId: ctx.userId, uploadId: ctx.uploadId })
  await persistInsight(insight)

  await db
    .update(schema.pipelineRuns)
    .set({ stage: 'PDF_GENERATION', updatedAt: new Date() })
    .where(eq(schema.pipelineRuns.runId, ctx.runId))

  logger.info({ runId: ctx.runId }, 'pipeline: insight generated')
}

async function finalizeRun(runId: string): Promise<void> {
  await db
    .update(schema.pipelineRuns)
    .set({ status: 'COMPLETED', stage: 'COMPLETED', completedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.pipelineRuns.runId, runId))

  logger.info({ runId }, 'pipeline: finalized')
}

async function markFailed(runId: string | undefined, error: unknown): Promise<void> {
  if (!runId) return
  try {
    await db
      .update(schema.pipelineRuns)
      .set({ status: 'FAILED', stage: 'FAILED', updatedAt: new Date() })
      .where(eq(schema.pipelineRuns.runId, runId))
  } catch (dbErr) {
    logger.error({ runId, error: dbErr }, 'pipeline: failed to mark run as failed')
  }
  logger.error({ runId, error: error instanceof Error ? error.message : String(error) }, 'pipeline: marked failed')
}

export async function handlePipelineStart(
  event: { data: PipelineJobPayloadMap[typeof PipelineJobType.PIPELINE_START] },
  step: PipelineStep,
): Promise<{ runId: string; status: string }> {
  const { userId, uploadId, runId: existingRunId, clientData } = event.data
  let runId: string | undefined
  const pipelineStartedAt = Date.now()

  try {
    const intakeStartedAt = Date.now()
    runId = await step.run('intake', async () => intakeRun({ userId, uploadId, runId: existingRunId, clientData }))
    emitPipelineStageDuration('intake', Date.now() - intakeStartedAt, { run_id: runId, user_id: userId })

    const loadStartedAt = Date.now()
    await step.run('load-holdings', async () => loadHoldings({ userId, uploadId, runId: runId! }))
    emitPipelineStageDuration('load-holdings', Date.now() - loadStartedAt, { run_id: runId, user_id: userId })

    const insightStartedAt = Date.now()
    await step.run('generate-insight', async () => generatePipelineInsight({ userId, uploadId, runId: runId! }))
    emitPipelineStageDuration('generate-insight', Date.now() - insightStartedAt, { run_id: runId, user_id: userId })

    const finalizeStartedAt = Date.now()
    await step.run('finalize', async () => finalizeRun(runId!))
    emitPipelineStageDuration('finalize', Date.now() - finalizeStartedAt, { run_id: runId, user_id: userId })

    const durationMs = Date.now() - pipelineStartedAt
    emitPipelineDurationMs(durationMs, { run_id: runId, user_id: userId, outcome: 'completed' })
    emitPipelineOutcome('completed', { run_id: runId, user_id: userId })
    logger.info({ runId, userId, uploadId, durationMs }, 'pipeline: completed')
    return { runId, status: 'COMPLETED' }
  } catch (error) {
    const durationMs = Date.now() - pipelineStartedAt
    await step.run('mark-failed', async () => markFailed(runId, error))
    emitPipelineDurationMs(durationMs, { run_id: runId, user_id: userId, outcome: 'failed' })
    emitPipelineOutcome('failed', { run_id: runId, user_id: userId })
    logger.error(
      { userId, uploadId, runId, durationMs, error: error instanceof Error ? error.message : String(error) },
      'pipeline: failed',
    )
    throw error
  }
}

export const pipelineStartFunction = inngest.createFunction(
  { id: 'pipeline-start', retries: RETRY_POLICY },
  { event: PipelineJobType.PIPELINE_START },
  async ({ event, step }) =>
    handlePipelineStart(
      event as { data: PipelineJobPayloadMap[typeof PipelineJobType.PIPELINE_START] },
      step as unknown as PipelineStep,
    ),
)
