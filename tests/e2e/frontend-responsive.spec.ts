import { expect, test, type Page } from '@playwright/test'

const timestamp = '2026-08-12T10:30:00.000Z'
const chunkId = 'synthetic-source-' + 'a'.repeat(90)
const message = {
    id: 'assistant-1', role: 'assistant', content: 'Recorded educational answer.\nस्रोत का विवरण।', ts: timestamp,
    citations: [{ chunk_id: chunkId, section: 'Returns', factsheet_date: '2026-08-01' }],
    model_version: 'synthetic-model', refusal_reason: 'contract_violation', request_id: 'request-' + 'r'.repeat(100),
}
const extraction = {
    source: 'NSDL', as_of_date: '2026-08-01', total_value_reported: 123456.78,
    holdings: [{ folio_number: 'synthetic-123', scheme_name: 'Synthetic Long Named Mutual Fund Direct Growth', units: 1000, nav: 123.45678, market_value: 123456.78, scheme_code: '123456' }],
}
const confidence = { source: 'text', dateConfidence: 'high', mathCheckConfidence: 'high', schemeMatchConfidence: 'low', overallConfidence: 'low' }
const reviewQuery = new URLSearchParams(Object.fromEntries(Object.entries({ extraction, confidence, thumbnails: [], unmatched: ['Synthetic unmatched scheme'] }).map(([key, value]) => [key, encodeURIComponent(JSON.stringify(value))])))
reviewQuery.set('hash', 'synthetic-hash')
const routes = ['/', '/onboarding', '/portfolio/upload', '/portfolio/equity', `/portfolio/review?${reviewQuery}`, '/chat', '/chat/audit', '/chat/audit/safety']
const knownRoutes = new Set([...routes.map(route => route.split('?')[0]), '/portfolio'])

async function mockApi(page: Page, empty = false) {
    const unexpected: string[] = []
    await page.route('**/api/**', async route => {
        const path = new URL(route.request().url()).pathname
        let data: unknown
        switch (path) {
            case '/api/me': data = { profile: null }; break
            case '/api/portfolio/holdings': data = { holdings: empty ? [] : [{ id: 'mf-1', schemeName: extraction.holdings[0].scheme_name, folioNumber: 'synthetic-123', units: '1000', nav: '123.45678', marketValue: '123456.78', asOfDate: '2026-08-01', source: 'NSDL' }] }; break
            case '/api/portfolio/equity': data = { holdings: empty ? [] : [{ id: 'eq-1', companyName: 'Synthetic Long Named Equity Company Limited', isin: 'INE000000001', quantity: '1000', price: '123.45', value: '123450', asOfDate: '2026-08-01', source: 'CDSL' }] }; break
            case '/api/chat': data = { messages: empty ? [] : [message] }; break
            case '/api/chat/audit': data = { messages: empty ? [] : [message], pagination: { page: 1, pageSize: 25, total: empty ? 0 : 1, hasNext: false } }; break
            case '/api/chat/audit/chunk': data = { chunk_id: chunkId, chunkText: 'Synthetic source text.\nExact recorded values remain available.' }; break
            case '/api/chat/audit/safety': data = { flags: empty ? [] : [{ id: 'flag-' + 'f'.repeat(100), message_id: message.id, content: message.content, label: 'borderline', score: 0.876, reasoning: 'Synthetic classifier record.', created_at: timestamp }], pagination: { page: 1, pageSize: 100, total: empty ? 0 : 1, hasNext: false } }; break
            default:
                unexpected.push(`${route.request().method()} ${path}`)
                await route.fulfill({ status: 500, json: { ok: false, error: { message: 'Unexpected request blocked by frontend harness' } } })
                return
        }
        await route.fulfill({ json: { ok: true, data } })
    })
    return unexpected
}

async function noPageOverflow(page: Page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'Only table regions may scroll horizontally').toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1)
}

for (const width of [320, 375, 768, 1440]) {
    for (const colorScheme of ['light', 'dark'] as const) {
        test(`${width}px ${colorScheme}: route coverage, readable content and contained tables`, async ({ page }, testInfo) => {
            await page.setViewportSize({ width, height: 900 })
            await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
            const unexpected = await mockApi(page)
            const errors: string[] = []
            page.on('pageerror', error => errors.push(error.message))
            for (const route of routes) {
                await page.goto(route)
                await expect(page.getByRole('main')).toHaveCount(1)
                await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
                if (route === '/chat') {
                    await expect(page.getByText(message.content)).toBeVisible()
                    await page.getByRole('textbox').fill('Synthetic question')
                    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeEnabled()
                    await expect(page.getByRole('button', { name: 'Send', exact: true })).toHaveCSS('color', colorScheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(20, 26, 24)')
                    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(901)
                    await expect(page.getByRole('dialog')).toHaveCount(0)
                }
                if (route === '/chat/audit') {
                    await page.getByRole('button', { name: 'Show trace' }).click()
                    await page.getByRole('button', { name: chunkId, exact: true }).click()
                    await expect(page.getByText(/Synthetic source text/)).toBeVisible()
                }
                if (route.includes('/upload') || route.includes('/equity')) await expect(page.getByRole('table')).toBeVisible()
                if (route.includes('/review?')) await expect(page.getByRole('textbox', { name: 'Scheme 1', exact: true })).toHaveValue(extraction.holdings[0].scheme_name)
                if (route === '/chat/audit/safety') await expect(page.getByText('Synthetic classifier record.')).toBeVisible()
                await noPageOverflow(page)
                const links = await page.locator('a[href^="/"]').evaluateAll(elements => elements.map(element => new URL((element as HTMLAnchorElement).href).pathname))
                for (const href of links) expect(knownRoutes.has(href), `Existing destination ${href}`).toBe(true)
                const name = route.split('?')[0].replaceAll('/', '-') || 'home'
                await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' })
            }
            expect(unexpected).toEqual([])
            expect(errors).toEqual([])
        })
    }
}

test('keyboard navigation, skip link, modal layering and breakpoint cleanup', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await mockApi(page)
    await page.goto('/chat')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()
    const opener = page.getByRole('button', { name: 'Open navigation' })
    await opener.focus()
    await page.keyboard.press('Enter')
    const navigation = page.getByRole('dialog', { name: 'Navigation', exact: true })
    await expect(page.getByRole('button', { name: 'Close navigation' })).toBeFocused()
    for (let i = 0; i < 7; i++) {
        await page.keyboard.press('Tab')
        expect(await navigation.evaluate(element => element.matches(':modal') && (element.contains(document.activeElement) || document.activeElement === document.body))).toBe(true)
    }
    await page.keyboard.press('Shift+Tab')
    expect(await navigation.evaluate(element => element.matches(':modal') && (element.contains(document.activeElement) || document.activeElement === document.body))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(opener).toBeFocused()
    await expect(navigation).toHaveCount(0)
    await opener.click()
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(navigation).toHaveCount(0)
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
    await page.setViewportSize({ width: 768, height: 900 })
    await expect(opener).toBeVisible()
    await page.getByRole('button', { name: 'Show AI workspace' }).click()
    const analysis = page.getByRole('dialog', { name: 'AI workspace', exact: true })
    await expect(analysis).toHaveAttribute('aria-modal', 'true')
    await page.keyboard.press('Tab')
    expect(await analysis.evaluate(element => element.matches(':modal') && (element.contains(document.activeElement) || document.activeElement === document.body))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Show AI workspace' })).toBeFocused()
    await page.getByRole('button', { name: 'Show AI workspace' }).click()
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(analysis).not.toHaveAttribute('aria-modal')
    await expect(page.locator('#chat-analysis')).toHaveCount(1)
    await page.getByRole('button', { name: 'Close AI workspace' }).click()
    await expect(page.getByRole('button', { name: 'Show AI workspace' })).toBeFocused()
})

test('loading, error, read-only retry and empty states', async ({ page }) => {
    await mockApi(page, true)
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route('**/api/chat', async route => {
        await pending
        await route.fulfill({ status: 503, json: { ok: false } })
    })
    await page.goto('/chat')
    await expect(page.getByRole('status').filter({ hasText: /Loading conversation/ })).toBeVisible()
    release()
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await page.unroute('**/api/chat')
    await page.getByRole('button', { name: /Retry history/ }).click()
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
    await page.getByRole('textbox').fill('Draft stays available')
    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeEnabled()
    for (const route of ['/portfolio/upload', '/portfolio/equity', '/chat/audit', '/chat/audit/safety']) {
        await page.goto(route)
        await expect(page.getByText(/No (holdings|equity holdings|messages|flags)/).first()).toBeVisible()
        await noPageOverflow(page)
    }
    await page.goto('/portfolio/review')
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Missing review session data')
})

test('review confirmation failure retains edits without a live write', async ({ page }) => {
    await mockApi(page)
    let requests = 0
    await page.route('**/api/cas/confirm', async route => {
        requests++
        expect(route.request().postDataJSON().holdings[0].scheme_name).toBe('Edited synthetic scheme')
        await route.fulfill({ status: 503, json: { ok: false, error: { message: 'Synthetic save unavailable' } } })
    })
    await page.goto(`/portfolio/review?${reviewQuery}`)
    await page.getByRole('textbox', { name: 'Scheme 1', exact: true }).fill('Edited synthetic scheme')
    await page.getByRole('button', { name: /Confirm/ }).click()
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Synthetic save unavailable')
    await expect(page.getByRole('textbox', { name: 'Scheme 1', exact: true })).toHaveValue('Edited synthetic scheme')
    expect(requests).toBe(1)
})

for (const level of ['low', 'medium', 'high']) {
    test(`CAS ${level} confidence preserves confirmation branching`, async ({ page }) => {
        const unexpected = await mockApi(page, true)
        let confirmations = 0
        await page.route('**/api/cas/review-session', route => route.fulfill({ json: { ok: true, data: { extraction, confidence: { ...confidence, overallConfidence: level }, thumbnails: [], unmatched_schemes: [], hash: 'synthetic-hash' } } }))
        await page.route('**/api/cas/confirm', route => {
            confirmations++
            expect(route.request().postDataJSON().holdings).toEqual(extraction.holdings)
            return route.fulfill({ json: { ok: true, data: { holdings_count: 1 } } })
        })
        await page.goto('/portfolio/upload')
        const chooser = page.waitForEvent('filechooser')
        await page.getByRole('button', { name: /Click to select PDF/ }).focus()
        await page.keyboard.press('Enter')
        await (await chooser).setFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 synthetic fixture; no actual parsing') })
        if (level === 'low') {
            await expect(page).toHaveURL(/\/portfolio\/review\?/)
            await expect(page.getByRole('button', { name: 'Confirm & Save' })).toBeEnabled()
            expect(confirmations).toBe(0)
        } else {
            await expect(page.getByText(/1 holding.*imported/)).toBeVisible()
            expect(confirmations).toBe(1)
        }
        expect(unexpected).toEqual([])
    })
}

test('chat multiline, language, final citations and transport recovery', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await mockApi(page, true)
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    await page.route('**/api/chat/stream', async route => {
        expect(route.request().postDataJSON()).toEqual({ message: 'Explain\nportfolio', language: 'hi-en' })
        await pending
        await route.fulfill({ contentType: 'text/event-stream', body: `event: assistant\ndata: ${JSON.stringify({ assistant_message: 'Synthetic final educational answer.', citations: message.citations, tool_traces: [], model_version: 'synthetic', refusal_reason: null, request_id: 'synthetic-request' })}\n\n` })
    })
    await page.goto('/chat')
    const composer = page.getByRole('textbox', { name: 'Your question' })
    await composer.fill('Explain')
    await composer.press('Shift+Enter')
    await composer.pressSequentially('portfolio')
    await page.getByRole('button', { name: 'Hindi-English' }).click()
    await composer.press('Enter')
    await expect(page.getByRole('button', { name: 'Send', exact: true })).toBeDisabled()
    release()
    await expect(page.getByText('Synthetic final educational answer.')).toBeVisible()
    await expect(page.getByText(chunkId, { exact: true })).toBeVisible()
    await expect(page.getByText('Older than 7 days', { exact: true })).toBeVisible()
    await page.route('**/api/chat/stream', route => route.fulfill({ status: 503, json: { ok: false, error: { code: 'STREAM_ERROR', message: 'Synthetic interruption' } } }))
    await composer.fill('Retain this question')
    await composer.press('Enter')
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await expect(composer).toHaveValue('Retain this question')
})

for (const colorScheme of ['light', 'dark'] as const) {
    test(`${colorScheme} generated semantic utilities, contrast and reduced motion`, async ({ page }, testInfo) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        await page.goto('/')
        const measured = await page.evaluate(() => {
            const style = getComputedStyle(document.documentElement)
            const rgb = (token: string) => {
                const raw = style.getPropertyValue(token).trim().replace('#', '')
                const value = raw.length === 3 ? [...raw].map(character => character + character).join('') : raw
                return [0, 2, 4].map(offset => parseInt(value.slice(offset, offset + 2), 16) / 255)
            }
            const luminance = (token: string) => rgb(token).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
            const pairs = [
                ['--primary-ink', '--canvas', 4.5], ['--secondary-ink', '--canvas', 4.5],
                ['--primary-ink', '--surface', 4.5], ['--secondary-ink', '--subtle-surface', 4.5],
                ['--forest-contrast', '--forest', 4.5], ['--forest', '--forest-subtle', 4.5],
                ['--warning-ink', '--warning-surface', 4.5], ['--error-ink', '--error-surface', 4.5],
                ['--info-ink', '--info-surface', 4.5], ['--control-border', '--surface', 3],
                ['--control-border', '--canvas', 3], ['--forest', '--surface', 3],
            ] as const
            return pairs.map(([foreground, background, target]) => {
                const first = luminance(foreground), second = luminance(background)
                return { foreground, background, target, ratio: (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05) }
            })
        })
        await testInfo.attach('semantic-contrast.json', { body: JSON.stringify(measured, null, 2), contentType: 'application/json' })
        for (const pair of measured) expect(pair.ratio, `${pair.foreground} on ${pair.background}`).toBeGreaterThanOrEqual(pair.target)
        const portfolio = page.getByRole('link', { name: 'View portfolio', exact: true })
        await portfolio.hover()
        await expect(portfolio).toHaveCSS('background-color', colorScheme === 'light' ? 'rgb(236, 239, 232)' : 'rgb(38, 49, 43)')
        await portfolio.focus()
        await expect(portfolio).toHaveCSS('outline-color', colorScheme === 'light' ? 'rgb(36, 91, 69)' : 'rgb(165, 213, 182)')
        expect(await portfolio.evaluate(element => parseFloat(getComputedStyle(element).transitionDuration))).toBeLessThanOrEqual(0.00001)
    })
}
