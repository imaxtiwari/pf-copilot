'use client'

import Link from 'next/link'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'

export default function PortfolioError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <PageHeader title="Portfolio" subtitle="Portfolio data is currently unavailable." />
            <StatusMessage tone="error" title="Unable to load this portfolio view">
                <p>This is a loading failure, not an empty portfolio. No upload or confirmation will be resubmitted automatically.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                    <button type="button" onClick={reset} className="min-h-11 rounded-lg border border-control bg-surface px-4 py-2 font-semibold text-primary hover:bg-subtle">Try again</button>
                    <Link href="/portfolio/equity" className="inline-flex min-h-11 items-center px-3 py-2 underline">Equity →</Link>
                </div>
            </StatusMessage>
        </main>
    )
}
