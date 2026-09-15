'use client'

import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'

export default function ChatError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
    return (
        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
            <PageHeader title="PF Copilot" subtitle="The conversation workspace is currently unavailable." />
            <StatusMessage tone="error" title="Unable to load chat">
                <p>Try opening the workspace again. This will not resend a message. If a response was interrupted, the message may already have been saved; check conversation history before sending it again.</p>
                <button type="button" onClick={reset} className="mt-4 min-h-11 rounded-lg border border-control bg-surface px-4 py-2 font-semibold text-primary hover:bg-subtle">Try again</button>
            </StatusMessage>
        </main>
    )
}
