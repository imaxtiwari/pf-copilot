// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const mockGetCurrentUser = vi.hoisted(() => vi.fn())
const mockRateLimit = vi.hoisted(() => vi.fn())
const mockInngestSend = vi.hoisted(() => vi.fn())
const mockDbSelect = vi.hoisted(() => vi.fn())
const mockDbInsert = vi.hoisted(() => vi.fn())
const mockDbQuery = vi.hoisted(() => vi.fn())
const mockDbTransaction = vi.hoisted(() => vi.fn())
const mockDeliberationHistory = vi.hoisted(() => vi.fn())

vi.mock('@/lib/auth/user', () => ({
  getCurrentUser: mockGetCurrentUser,
}))

vi.mock('@/lib/rate-limit', () => ({
  rateLimit: mockRateLimit,
}))

vi.mock('@/lib/jobs/client', () => ({
  inngest: { send: mockInngestSend },
}))

vi.mock('@/lib/deliberation/deliberation-room', () => ({
  DeliberationRoom: function () {
    return {
      bind: () => ({
        getHistory: mockDeliberationHistory,
      }),
    }
  },
}))

vi.mock('@/lib/db', () => {
  function makeMockDb() {
    return {
      select: mockDbSelect,
      insert: () => mockDbInsert(),
      query: { portfolioHoldings: { findMany: mockDbQuery } },
      transaction: mockDbTransaction,
    }
  }
  const mockDb = makeMockDb()
  return {
    db: mockDb,
    withAuthContext: async (_userId: string, callback: (db: typeof mockDb) => Promise<unknown>) => callback(makeMockDb()),
  }
})

vi.mock('@/lib/logger', () => ({
  default: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}))

import { POST as startPipeline } from '@/app/api/pipeline/start/route'
import { GET as getStatus } from '@/app/api/pipeline/[runId]/status/route'
import { GET as getResult } from '@/app/api/pipeline/[runId]/result/route'
import { GET as getDeliberation } from '@/app/api/pipeline/[runId]/deliberation/route'
import { GET as getComparison } from '@/app/api/pipeline/[runId]/comparison/route'
import { GET as getPdf } from '@/app/api/pipeline/[runId]/pdf/route'
import { GET as getDrift } from '@/app/api/portfolio/drift/route'

const RUN_ID = '00000000-0000-4000-8000-000000000001'
const OTHER_RUN_ID = '00000000-0000-4000-8000-000000000002'
const USER_ID = '00000000-0000-4000-9000-000000000010'

function makeRequest(path: string, options?: ConstructorParameters<typeof NextRequest>[1]): NextRequest {
  return new NextRequest(`http://localhost${path}`, options)
}

function mockSelectReturn(rows: unknown[]) {
  mockDbSelect.mockReturnValue({
    from: () => ({
      where: () =>
        Object.assign(Promise.resolve(rows), {
          limit: (limit: number) => Promise.resolve(rows.slice(0, limit)),
        }),
    }),
  })
}

function mockSelectReturnChained(rows: unknown[]) {
  mockDbSelect.mockReturnValue({
    from: () => ({
      where: () => ({
        orderBy: () => ({
          limit: (limit: number) => Promise.resolve(rows.slice(0, limit)),
        }),
      }),
    }),
  })
}

describe('Pipeline API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCurrentUser.mockResolvedValue({ userId: USER_ID })
    mockRateLimit.mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() / 1000 + 3600, retryAfter: 0 })
    mockInngestSend.mockResolvedValue({ ids: ['event-1'] })
    mockDbInsert.mockReturnValue({ values: () => ({ returning: () => Promise.resolve([{ runId: RUN_ID }]) }) })
    const mockDb = {
      select: mockDbSelect,
      insert: () => mockDbInsert(),
      query: { portfolioHoldings: { findMany: mockDbQuery } },
      transaction: mockDbTransaction,
    }
    mockDbTransaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback(mockDb))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('POST /api/pipeline/start', () => {
    function makeStartRequest(body: unknown) {
      return makeRequest('/api/pipeline/start', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    }

    it('returns 401 when not authenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null)
      const res = await startPipeline(makeStartRequest({ client_data: validClientData() }))
      expect(res.status).toBe(401)
    })

    it('returns 400 for invalid body', async () => {
      const res = await startPipeline(makeStartRequest({ client_data: { age: 'not-a-number' } }))
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.ok).toBe(false)
      expect(body.error.code).toBe('validation_error')
    })

    it('returns 429 when rate limited', async () => {
      mockRateLimit.mockResolvedValue({ success: false, limit: 5, remaining: 0, reset: Date.now() / 1000 + 3600, retryAfter: 3600 })
      const res = await startPipeline(makeStartRequest({ client_data: validClientData() }))
      expect(res.status).toBe(429)
    })

    it('returns existing active run idempotently', async () => {
      mockSelectReturn([{ runId: RUN_ID, status: 'RUNNING' }])
      const res = await startPipeline(makeStartRequest({ client_data: validClientData() }))
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.pipeline_run_id).toBe(RUN_ID)
      expect(mockInngestSend).not.toHaveBeenCalled()
    })

    it('creates a new run and enqueues pipeline.start', async () => {
      mockSelectReturn([])
      const res = await startPipeline(makeStartRequest({ client_data: validClientData() }))
      expect(res.status).toBe(201)
      const body = await res.json()
      expect(body.data.pipeline_run_id).toBe(RUN_ID)
      expect(body.data.status).toBe('STARTED')
      expect(mockInngestSend).toHaveBeenCalledWith({
        name: 'pipeline.start',
        data: expect.objectContaining({ userId: USER_ID, runId: RUN_ID }),
      })
    })
  })

  describe('GET /api/pipeline/[runId]/status', () => {
    it('returns 401 when not authenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null)
      const res = await getStatus(makeRequest(`/api/pipeline/${RUN_ID}/status`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(401)
    })

    it('returns 400 for invalid UUID', async () => {
      const res = await getStatus(makeRequest('/api/pipeline/not-a-uuid/status'), { params: Promise.resolve({ runId: 'not-a-uuid' }) })
      expect(res.status).toBe(400)
    })

    it('returns 404 for another users run', async () => {
      mockSelectReturn([])
      const res = await getStatus(makeRequest(`/api/pipeline/${OTHER_RUN_ID}/status`), { params: Promise.resolve({ runId: OTHER_RUN_ID }) })
      expect(res.status).toBe(404)
    })

    it('returns status for own run', async () => {
      mockSelectReturn([{ runId: RUN_ID, status: 'RUNNING', stage: 'INTAKE', revisionCycle: 0, startedAt: new Date().toISOString(), completedAt: null }])
      const res = await getStatus(makeRequest(`/api/pipeline/${RUN_ID}/status`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.status).toBe('RUNNING')
      expect(body.data.disclaimer).toBeDefined()
    })
  })

  describe('GET /api/pipeline/[runId]/result', () => {
    it('returns in-progress when not completed', async () => {
      mockSelectReturn([{ runId: RUN_ID, status: 'RUNNING', stage: 'INTAKE' }])
      const res = await getResult(makeRequest(`/api/pipeline/${RUN_ID}/result`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.status).toBe('IN_PROGRESS')
    })


    it('returns results when completed', async () => {
      const results = [{ resultType: 'final_portfolio', data: { foo: 'bar' } }]
      mockDbSelect
        .mockReturnValueOnce({
          from: () => ({
            where: () => Promise.resolve([{ runId: RUN_ID, status: 'COMPLETED', stage: 'COMPLETED' }]),
          }),
        })
        .mockReturnValueOnce({
          from: () => ({
            where: () => Promise.resolve(results),
          }),
        })

      const res = await getResult(makeRequest(`/api/pipeline/${RUN_ID}/result`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.results).toEqual(results)
    })
  })

  describe('GET /api/pipeline/[runId]/deliberation', () => {
    it('returns deliberation messages', async () => {
      mockSelectReturn([{ runId: RUN_ID }])
      mockDeliberationHistory.mockResolvedValue([{ sender: 'ARIA', content: 'hello' }])
      const res = await getDeliberation(makeRequest(`/api/pipeline/${RUN_ID}/deliberation`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.messages).toHaveLength(1)
    })
  })

  describe('GET /api/pipeline/[runId]/comparison', () => {
    it('returns comparison report', async () => {
      mockDbSelect
        .mockReturnValueOnce({
          from: () => ({
            where: () => Promise.resolve([{ runId: RUN_ID }]),
          }),
        })
        .mockReturnValueOnce({
          from: () => ({
            where: () => Promise.resolve([{ report: { summary: 'ok' }, generatedAt: new Date().toISOString() }]),
          }),
        })

      const res = await getComparison(makeRequest(`/api/pipeline/${RUN_ID}/comparison`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.comparison).toEqual({ summary: 'ok' })
    })
  })

  describe('GET /api/pipeline/[runId]/pdf', () => {
    it('returns PDF buffer when result exists', async () => {
      mockDbSelect
        .mockReturnValueOnce({
          from: () => ({
            where: () => Promise.resolve([{ runId: RUN_ID, status: 'COMPLETED' }]),
          }),
        })
        .mockReturnValueOnce({
          from: () => ({
            where: () => Promise.resolve([{ resultType: 'rationale_pdf', data: { base64: Buffer.from('pdf-bytes').toString('base64') } }]),
          }),
        })

      const res = await getPdf(makeRequest(`/api/pipeline/${RUN_ID}/pdf`), { params: Promise.resolve({ runId: RUN_ID }) })
      expect(res.status).toBe(200)
      expect(res.headers.get('Content-Type')).toBe('application/pdf')
    })
  })

  describe('GET /api/portfolio/drift', () => {
    it('returns 401 when not authenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null)
      const res = await getDrift(makeRequest('/api/portfolio/drift'))
      expect(res.status).toBe(401)
    })

    it('returns latest drift report', async () => {
      mockSelectReturnChained([{ report: { drift: 0.05 }, generatedAt: new Date().toISOString() }])
      const res = await getDrift(makeRequest('/api/portfolio/drift'))
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.data.report).toEqual({ drift: 0.05 })
      expect(body.data.disclaimer).toBeDefined()
    })
  })
})

function validClientData() {
  return {
    age: 35,
    cityTier: 'metro',
    monthlyRent: 20000,
    ownsHome: false,
    dependents: 'none',
    medicalConditions: false,
  }
}
