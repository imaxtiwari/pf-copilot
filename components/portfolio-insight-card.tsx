export type PortfolioInsightCardProps = {
  title: string
  body: string
  generatedAt?: string
}

function formatGeneratedAt(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function PortfolioInsightCard({ title, body, generatedAt }: PortfolioInsightCardProps) {
  const generatedLabel = generatedAt ? formatGeneratedAt(generatedAt) : null
  return (
    <section
      className="mb-6 rounded-xl border-l-4 border-forest bg-surface p-4 sm:p-6"
      aria-label="Portfolio insight"
      data-testid="insight-card"
    >
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <span className="text-sm text-secondary">Source note</span>
        <h2 className="w-full break-words text-2xl font-semibold text-primary">{title}</h2>
        <span className="ml-auto rounded bg-subtle px-2 py-0.5 text-xs uppercase tracking-wide text-secondary">
          Insight
        </span>
      </div>
      {generatedLabel && (
        <p className="text-xs text-secondary">
          Generated{' '}
          <time dateTime={generatedAt}>{generatedLabel}</time>
        </p>
      )}
      <p className="mt-3 text-sm leading-relaxed text-primary">{body}</p>
      <p className="mt-2 text-sm text-secondary">
        This insight is generated from your CAS data for educational purposes only. It is not
        investment advice.
      </p>
    </section>
  )
}
