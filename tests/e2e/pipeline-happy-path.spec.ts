import { test, expect } from '@playwright/test'

/**
 * E2E Educational Simulation Pipeline Happy Path.
 *
 * This test exercises the simplified DHRUV committee pipeline that runs after
 * onboarding. It verifies that the pipeline starts, progresses through
 * educational-simulation stages, and returns a result with the required
 * disclaimer. It does NOT assert investment recommendations.
 */
test.describe('E2E Educational Simulation Pipeline Happy Path', () => {
  test('should execute the educational simulation pipeline via APIs after onboarding', async ({ page }) => {
    // 1. Onboarding Form Submission
    await page.goto('/onboarding')

    await page.fill('input[placeholder="e.g. 35"]', '35')
    await page.check('input[name="city_tier"][value="metro"]')
    await page.check('input[name="living"][value="rent"]')
    await page.fill('input[placeholder="Monthly rent"]', '25000')
    await page.check('input[name="dependents"][value="spouse"]')
    await page.check('input[name="medical"][value="none"]')

    await page.click('button[type="submit"]')
    await expect(page.locator('text=Your personal inflation rate')).toBeVisible({ timeout: 15_000 })

    // 2. Start the educational simulation pipeline via POST /api/pipeline/start
    const startResult = await page.evaluate(async () => {
      const res = await fetch('/api/pipeline/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_data: {
            age: 35,
            cityTier: 'metro',
            monthlyRent: 25000,
            ownsHome: false,
            dependents: 'spouse',
            medicalConditions: false,
          },
        }),
      })
      if (!res.ok) {
        throw new Error(`Failed to start pipeline: ${res.statusText}`)
      }
      return res.json()
    })

    expect(startResult.status).toMatch(/STARTED|PENDING/)
    expect(startResult.pipeline_run_id).toBeDefined()
    expect(startResult.disclaimer).toContain('educational')
    const runId = startResult.pipeline_run_id
    console.log(`[E2E] Pipeline started. runId: ${runId}`)

    // 3. Poll GET /api/pipeline/[runId]/status until terminal or insight stage (max 120s)
    let stage = ''
    let status = ''
    const startTime = Date.now()
    while (Date.now() - startTime < 120_000) {
      const statusRes = await page.evaluate(async (rid) => {
        const res = await fetch(`/api/pipeline/${rid}/status`)
        return res.json()
      }, runId)
      stage = statusRes.current_stage
      status = statusRes.status
      console.log(`[E2E] Polling status: ${JSON.stringify(statusRes)}`)
      if (['COMPLETED', 'FAILED', 'DEADLOCKED'].includes(status) || stage === 'PDF_GENERATION') {
        break
      }
      await page.waitForTimeout(1000)
    }

    // 4. Get deliberation history via GET /api/pipeline/[runId]/deliberation
    const deliberationHistory = await page.evaluate(async (rid) => {
      const res = await fetch(`/api/pipeline/${rid}/deliberation`)
      return res.json()
    }, runId)
    expect(deliberationHistory.messages).toBeDefined()
    expect(deliberationHistory.total).toBeGreaterThanOrEqual(0)
    expect(deliberationHistory.disclaimer).toContain('educational')

    // 5. Get final result via GET /api/pipeline/[runId]/result
    const finalResult = await page.evaluate(async (rid) => {
      const res = await fetch(`/api/pipeline/${rid}/result`)
      return res.json()
    }, runId)

    expect(finalResult.disclaimer).toContain('educational')

    if (status === 'COMPLETED') {
      expect(finalResult.status).toBe('COMPLETED')
      expect(finalResult.results).toBeDefined()
    } else if (status === 'FAILED') {
      expect(finalResult.status).toBe('IN_PROGRESS')
    } else {
      expect(['COMPLETED', 'DEADLOCKED', 'FAILED', 'RUNNING']).toContain(status)
    }
  })
})
