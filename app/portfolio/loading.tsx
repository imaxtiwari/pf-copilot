import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { PageHeader } from '@/components/ui/page-header'

export default function PortfolioLoading() {
    return (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" aria-busy="true">
            <PageHeader title="Portfolio" subtitle="Loading your portfolio data." />
            <LoadingIndicator label="Loading holdings and portfolio analysis…" />
        </main>
    )
}
