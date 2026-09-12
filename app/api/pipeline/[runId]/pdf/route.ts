import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { withAuthContext } from '@/lib/db'
import * as schema from '@/db/schema'
import { getCurrentUser } from '@/lib/auth/user'
import { unauthorizedResponse } from '@/lib/auth/errors'
import { err } from '@/lib/contracts/error-envelope'
import { rateLimit } from '@/lib/rate-limit'
import logger from '@/lib/logger'

const PDF_RESULT_TYPES = ['rationale_pdf', 'pdf']

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ runId: string }> },
) {
  try {
    const user = await getCurrentUser()
    if (!user) return unauthorizedResponse()
    const userId = user.userId

    const rate = await rateLimit(req, {
      key: 'pipeline:pdf',
      limit: 30,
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
        .select({ runId: schema.pipelineRuns.runId, status: schema.pipelineRuns.status })
        .from(schema.pipelineRuns)
        .where(eq(schema.pipelineRuns.runId, runId)),
    )

    if (rows.length === 0) {
      return NextResponse.json(err('not_found', 'Pipeline run not found.'), { status: 404 })
    }

    const results = await withAuthContext(userId, async (authDb) =>
      authDb
        .select({ resultType: schema.pipelineResults.resultType, data: schema.pipelineResults.data })
        .from(schema.pipelineResults)
        .where(eq(schema.pipelineResults.pipelineRunId, runId)),
    )

    const pdfResult = results.find(
      (r) => PDF_RESULT_TYPES.includes(r.resultType) && typeof r.data === 'object' && r.data !== null && 'base64' in r.data,
    )

    if (!pdfResult) {
      return NextResponse.json(err('pdf_not_found', 'Portfolio rationale PDF is not generated yet.'), { status: 404 })
    }

    const base64 = (pdfResult.data as { base64: string }).base64
    const buffer = Buffer.from(base64, 'base64')

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="portfolio-rationale-${runId}.pdf"`,
        'Content-Length': buffer.length.toString(),
      },
    })
  } catch (e) {
    logger.error({ error: e instanceof Error ? e.message : String(e) }, 'pipeline pdf: failed')
    return NextResponse.json(err('internal_error', 'Failed to stream PDF.'), { status: 500 })
  }
}
