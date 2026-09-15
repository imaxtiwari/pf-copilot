'use client'

import React, { useEffect, useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Dot
} from 'recharts'

interface TrajectoryPoint {
  revisionCycle: number
  confidenceScore: number
  ariaFaults: {
    CRITICAL: number
    MAJOR: number
    MINOR: number
    OBSERVATION: number
  }
  timestamp: string
  outcome: 'APPROVED' | 'REVISION' | 'DEADLOCK' | 'IN_PROGRESS' | 'FAILED'
}

interface ConfidenceTrajectoryProps {
  pipelineRunId: string
}

function TrajectoryDot(props: { cx?: number; cy?: number; payload?: TrajectoryPoint }) {
  const { cx, cy } = props
  return (
    <Dot cx={cx} cy={cy} r={5} fill="var(--forest)" stroke="var(--surface)" strokeWidth={2} />
  )
}

function TrajectoryTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: TrajectoryPoint }> }) {
  if (active && payload && payload.length) {
    const point = payload[0].payload
    return (
      <div className="bg-surface p-3 border border-hairline rounded-lg text-sm text-primary space-y-1">
        <p className="font-semibold mb-2">Cycle {point.revisionCycle}</p>
        <p>Confidence: <span className="font-medium">{point.confidenceScore.toFixed(1)}</span></p>
        <p>Outcome: <span className="font-medium">{point.outcome}</span></p>
        <div className="pt-2 mt-2 border-t border-hairline">
          <p className="text-xs text-secondary mb-1">ARIA Faults:</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm tabular-nums text-secondary">
            <span>Critical: {point.ariaFaults.CRITICAL}</span>
            <span>Major: {point.ariaFaults.MAJOR}</span>
            <span>Minor: {point.ariaFaults.MINOR}</span>
            <span>Observations: {point.ariaFaults.OBSERVATION}</span>
          </div>
        </div>
      </div>
    )
  }
  return null
}

export function ConfidenceTrajectory({ pipelineRunId }: ConfidenceTrajectoryProps) {
  const [data, setData] = useState<TrajectoryPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    setData([])
    const fetchTrajectory = async () => {
      try {
        const res = await fetch(`/api/pipeline/${pipelineRunId}/trajectory`, { signal: controller.signal })
        if (!res.ok) throw new Error('Failed to load trajectory data')
        const json = await res.json()
        if (active) setData(json.trajectory || [])
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load trajectory data')
      } finally {
        if (active) setLoading(false)
      }
    }

    void fetchTrajectory()
    return () => {
      active = false
      controller.abort()
    }
  }, [pipelineRunId])

  if (loading) {
    return (
      <div role="status" className="w-full rounded-xl border border-hairline bg-subtle p-5 text-sm text-secondary">Loading confidence trajectory…</div>
    )
  }

  if (error) {
    return <div role="alert" className="rounded-lg border border-hairline bg-error p-4 text-error text-sm">Error loading trajectory: {error}</div>
  }

  if (data.length === 0) {
    return <div className="rounded-lg border border-hairline bg-surface p-4 text-secondary text-sm">No draft data available yet.</div>
  }

  const finalPoint = data[data.length - 1]
  const outcomeColors: Record<TrajectoryPoint['outcome'], string> = {
    APPROVED: 'bg-subtle text-primary',
    DEADLOCK: 'bg-warning text-warning',
    FAILED: 'bg-error text-error',
    IN_PROGRESS: 'bg-forest-subtle text-forest',
    REVISION: 'bg-warning text-warning'
  }
  const outcomeSummary: Record<TrajectoryPoint['outcome'], string> = {
    APPROVED: `Pipeline converged in ${data.length} recorded cycles`,
    DEADLOCK: `Pipeline deadlocked at cycle ${finalPoint.revisionCycle}`,
    FAILED: `Pipeline failed at cycle ${finalPoint.revisionCycle}`,
    IN_PROGRESS: `Pipeline in progress (Cycle ${finalPoint.revisionCycle})`,
    REVISION: `Revision requested at cycle ${finalPoint.revisionCycle}`,
  }

  return (
    <div className="min-w-0 w-full bg-surface rounded-xl border border-hairline p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="font-semibold text-xl text-primary">Confidence Trajectory</h3>
        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium ${outcomeColors[finalPoint.outcome]}`}>
          {finalPoint.outcome}
        </span>
      </div>

      <p className="mb-4 text-sm text-secondary">Recorded simulation confidence, not a prediction of investment returns. Exact observations are listed below.</p>
      <div className="h-64 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart accessibilityLayer={false} data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--hairline)" />
            <XAxis
              dataKey="revisionCycle"
              tickFormatter={(val) => `v${val}`}
              tick={{ fontSize: 12, fill: 'var(--secondary-ink)' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 12, fill: 'var(--secondary-ink)' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<TrajectoryTooltip />} cursor={{ strokeDasharray: '3 3' }} />
            <ReferenceLine y={60} stroke="var(--control-border)" strokeDasharray="4 4" label={{ position: 'insideTopLeft', value: 'Approval Min (60)', fill: 'var(--secondary-ink)', fontSize: 12 }} />
            <Line
              type="linear"
              isAnimationActive={false}
              dataKey="confidenceScore"
              stroke="var(--forest)"
              strokeWidth={2}
              dot={<TrajectoryDot />}
              activeDot={{ r: 8 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-4 text-sm text-secondary">{outcomeSummary[finalPoint.outcome]}</p>
      <p className="mt-2 text-sm text-secondary">Displayed approval reference: 60.</p>
      <div role="region" aria-label="Confidence trajectory observations" tabIndex={0} className="mt-4 overflow-x-auto rounded-lg border border-hairline">
        <table className="w-full text-sm tabular-nums text-primary">
          <caption className="p-3 text-left text-secondary">Exact recorded cycles, confidence scores, ARIA faults and outcomes.</caption>
          <thead className="bg-subtle text-left">
            <tr>
              {['Cycle', 'Confidence', 'Critical', 'Major', 'Minor', 'Observations', 'Outcome', 'Timestamp'].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.map((point, index) => (
              <tr key={`${point.revisionCycle}-${index}`} className="border-t border-hairline">
                <th scope="row" className="p-3 text-right">{point.revisionCycle}</th>
                <td className="p-3 text-right">{point.confidenceScore}</td>
                <td className="p-3 text-right">{point.ariaFaults.CRITICAL}</td>
                <td className="p-3 text-right">{point.ariaFaults.MAJOR}</td>
                <td className="p-3 text-right">{point.ariaFaults.MINOR}</td>
                <td className="p-3 text-right">{point.ariaFaults.OBSERVATION}</td>
                <td className="p-3">{point.outcome}</td>
                <td className="p-3"><time dateTime={point.timestamp}>{point.timestamp}</time></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
