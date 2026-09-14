import { ReactNode } from 'react'

type DisclaimerBannerProps = {
  children?: ReactNode
}

export default function DisclaimerBanner({ children }: DisclaimerBannerProps) {
  return (
    <aside className="rounded-xl border border-warning-ink/15 bg-warning-surface px-4 py-3 text-sm text-warning-ink">
      <p>
        <strong className="text-primary">Educational tool only.</strong>{' '}
        {children ??
          'This is not investment advice. Always read official scheme documents and consult a SEBI-registered advisor before making financial decisions.'}
      </p>
    </aside>
  )
}
