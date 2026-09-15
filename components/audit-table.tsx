'use client'

import React, { useEffect, useState } from 'react'
import type { AuditLog } from '@/lib/audit/audit-trail'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { StatusMessage } from '@/components/ui/status-message'

export function AuditTable({ pipelineRunId }: { pipelineRunId?: string }) {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function fetchLogs() {
      setLoading(true)
      setError(null)
      try {
        const url = pipelineRunId ? `/api/audit?pipeline_run_id=${pipelineRunId}` : '/api/audit'
        const res = await fetch(url)
        const data = await res.json()
        if (!res.ok || !Array.isArray(data.logs)) throw new Error('Audit trail unavailable')
        if (active) setLogs(data.logs)
      } catch {
        if (active) setError('Unable to load the audit trail.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void fetchLogs()
    return () => { active = false }
  }, [pipelineRunId])

  if (loading) return <LoadingIndicator label="Loading audit trail…" />
  if (error) return <StatusMessage tone="error">{error}</StatusMessage>

  return (
    <div role="region" aria-label="Audit trail table" tabIndex={0} className="w-full overflow-x-auto rounded-xl border border-hairline bg-surface">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <caption className="border-b border-hairline px-4 py-3 text-left text-secondary">Audit trail — recorded agent actions. A dash means confidence was not recorded.</caption>
        <thead className="bg-subtle">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium text-primary">Timestamp</th>
            <th scope="col" className="px-4 py-3 font-medium text-primary">Agent</th>
            <th scope="col" className="px-4 py-3 font-medium text-primary">Action</th>
            <th scope="col" className="px-4 py-3 text-right font-medium text-primary">Oracle Confidence</th>
            <th scope="col" className="px-4 py-3 font-medium text-primary">Payload Hash</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline bg-surface">
          {logs.map((log) => {
            let confidenceColor = 'text-secondary'
            let confidenceText = '—'

            if (log.oracle_confidence !== undefined && log.oracle_confidence !== null) {
              const score = log.oracle_confidence
              confidenceText = score.toString()
              if (score >= 80) confidenceColor = 'text-forest font-semibold'
              else if (score >= 50) confidenceColor = 'text-warning font-semibold'
              else confidenceColor = 'text-error font-semibold'
            }

            const isAnomaly = log.action_type === 'ORACLE_CROSS_RUN_ANOMALY'
            const trClass = isAnomaly ? 'bg-warning text-warning' : 'hover:bg-subtle'
            const visualMessage = 'visualMessage' in log ? log.visualMessage : undefined
            const displayActionText = isAnomaly && typeof visualMessage === 'string' && visualMessage
              ? visualMessage
              : log.action_type

            return (
              <tr key={log.log_id} className={trClass}>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-secondary">
                  <time dateTime={log.timestamp}>{new Date(log.timestamp).toLocaleString()}</time>
                </td>
                <th scope="row" className="px-4 py-3 font-medium text-primary [overflow-wrap:anywhere]">
                  {log.agent_id}
                </th>
                <td className="px-4 py-3 [overflow-wrap:anywhere]">
                  {displayActionText}
                </td>
                <td className={`whitespace-nowrap px-4 py-3 text-right tabular-nums ${confidenceColor}`}>
                  {confidenceText}
                </td>
                <td className="max-w-xs px-4 py-3 font-mono text-xs text-secondary [overflow-wrap:anywhere]">
                  {log.payload_hash}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {logs.length === 0 && (
        <div className="p-4 text-center text-secondary">No audit logs found.</div>
      )}
    </div>
  )
}
