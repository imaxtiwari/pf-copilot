import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { PageHeader } from '@/components/ui/page-header'

export default function ChatLoading() {
    return (
        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6" aria-busy="true">
            <PageHeader title="PF Copilot" subtitle="Opening your conversation workspace." />
            <LoadingIndicator label="Loading chat…" />
        </main>
    )
}
