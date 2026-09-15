import { defineConfig } from '@playwright/test'

// Isolated presentation checks: no DB-writing global setup, auth state, or LLM.
// Build first with `npm run build`; all client API traffic is mocked by the spec.
export default defineConfig({
    testDir: './tests/e2e',
    testMatch: 'frontend-*.spec.ts',
    timeout: 30_000,
    retries: 0,
    workers: 1,
    outputDir: 'test-results/frontend',
    reporter: [['list'], ['json', { outputFile: 'test-results/frontend-results.json' }]],
    use: {
        baseURL: 'http://127.0.0.1:3100',
        browserName: 'chromium',
        locale: 'en-IN',
        timezoneId: 'Asia/Kolkata',
        serviceWorkers: 'block',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    webServer: {
        command: 'npm run start -- --hostname 127.0.0.1 --port 3100',
        url: 'http://127.0.0.1:3100',
        reuseExistingServer: false,
        env: {
            DATABASE_URL: 'postgres://127.0.0.1:1/frontend_verification',
            NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:1',
            NEXT_PUBLIC_SUPABASE_ANON_KEY: 'frontend-verification',
            ALLOW_LEGACY_DEV_USER: 'false',
        },
    },
})
