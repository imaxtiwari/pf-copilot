import { NextRequest, NextResponse } from 'next/server'
import { eq, desc } from 'drizzle-orm'
import { withAuthContext } from '@/lib/db'
import * as schema from '@/db/schema'
import { getCurrentUser } from '@/lib/auth/user'
import { unauthorizedResponse } from '@/lib/auth/errors'
import { ok, err } from '@/lib/contracts/error-envelope'
import { rateLimit } from '@/lib/rate-limit'
import logger from '@/lib/logger'

const DISCLAIMER =
  'This is an educational simulation, not personalized investment advice. Consult a SEBI-registered investment advisor before acting.'

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return unauthorizedResponse()
    const userId = user.userId

    const rate = await rateLimit(req, {
      key: 'portfolio:drift',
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

    const reports = await withAuthContext(userId, async (authDb) =>
      authDb
        .select({ report: schema.driftReports.report, generatedAt: schema.driftReports.generatedAt })
        .from(schema.driftReports)
        .where(eq(schema.driftReports.userId, userId))
        .orderBy(desc(schema.driftReports.generatedAt))
        .limit(1),
    )

    const latestReport = reports[0] ?? null

    return NextResponse.json(
      ok({
        report: latestReport?.report ?? null,
        generated_at: latestReport?.generatedAt ?? null,
        disclaimer: DISCLAIMER,
      }),
    )
  } catch (e) {
    logger.error({ error: e instanceof Error ? e.message : String(e) }, 'portfolio drift: failed')
    return NextResponse.json(err('internal_error', 'Failed to retrieve drift report.'), { status: 500 })
  }
}
