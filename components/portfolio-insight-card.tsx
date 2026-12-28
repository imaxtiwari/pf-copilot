'use client'

import { useRouter } from 'next/navigation'
import { RecommendationCard } from '@/components/recommendation-card'

export type PortfolioInsightCardProps = {
  title: string
  body: string
  generatedAt?: string
}

export function PortfolioInsightCard({ title, body }: PortfolioInsightCardProps) {
  const router = useRouter()

  return (
    <section
      className="mb-6"
      aria-label="Portfolio insight"
      data-testid="insight-card"
    >
      <RecommendationCard
        question={title}
        suggestion={body}
        confidence="medium"
        options={[
          { id: 'ask-chat', label: 'Ask about this in chat', signal: 'positive' },
          { id: 'review-allocation', label: 'Review allocation', signal: 'neutral' },
          { id: 'upload-cas', label: 'Upload latest CAS', signal: 'needs-review' },
        ]}
        onSelectOption={(optionId) => {
          if (optionId === 'ask-chat') router.push('/chat')
          if (optionId === 'review-allocation') router.push('/portfolio/equity')
          if (optionId === 'upload-cas') router.push('/portfolio/upload')
        }}
        onAccept={() => router.push('/chat')}
      />
    </section>
  )
}
