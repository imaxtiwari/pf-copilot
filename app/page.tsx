import Link from 'next/link'
import DisclaimerBanner from '@/components/disclaimer-banner'

export default function Home() {
  return (
    <main className="flex min-h-[calc(100dvh-4.3125rem)] flex-col justify-center px-4 py-12 xl:min-h-dvh md:px-8 md:py-16">
      <div className="mx-auto w-full max-w-2xl">
        <p className="mb-3 text-sm font-medium tracking-wide text-forest uppercase">Educational finance workspace</p>
        <h1 className="font-editorial text-primary">PF Copilot</h1>
        <p className="mt-4 text-lg leading-relaxed text-secondary md:text-xl">
          A calm research desk for Indian retail investors. Understand your personal inflation exposure,
          parse portfolio statements, and ask grounded questions about mutual funds — with transparent
          sources and no investment advice.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/onboarding"
            className="inline-flex items-center justify-center rounded-lg bg-forest px-6 py-3 text-sm font-semibold text-forest-contrast transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            Get started
          </Link>
          <Link
            href="/portfolio"
            className="inline-flex items-center justify-center rounded-lg border border-control bg-surface px-6 py-3 text-sm font-semibold text-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            View portfolio
          </Link>
        </div>

        <div className="mt-10">
          <DisclaimerBanner />
        </div>
      </div>
    </main>
  )
}
