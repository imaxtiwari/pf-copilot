'use client'

import React, { useId, useRef, useState } from 'react'

export interface GoalHypothesisAssumption {
  field: string
  value: string
  reasoning: string
}

export interface GoalHypothesis {
  hypothesis_id: string
  generated_at: string
  corpus_target_lakh: number
  corpus_target_year: number
  goal_description: string
  monthly_sip_required_lakh: number
  current_monthly_savings_lakh: number
  required_cagr_pct: number
  cagr_feasibility: 'ACHIEVABLE' | 'AGGRESSIVE' | 'UNREALISTIC'
  assumed_expenses: {
    rent_lakh: number
    city_tier: string
    dependents: string
  }
  risk_profile: 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE'
  strategy_framework: string
  assumptions: GoalHypothesisAssumption[]
  confidence: number
}

interface GoalHypothesisCardProps {
  hypothesis: GoalHypothesis
  pipelineRunId: string
  onConfirm: (corrections: string[]) => void
}

export function GoalHypothesisCard({ hypothesis, onConfirm }: GoalHypothesisCardProps) {
  const commentsId = useId()
  const editButtons = useRef<Record<string, HTMLButtonElement | null>>({})
  const explainButton = useRef<HTMLButtonElement>(null)
  const [customValues, setCustomValues] = useState<Record<string, string>>({})
  const [editField, setEditField] = useState<string | null>(null)
  const [editValue, setEditValue] = useState<string>('')
  const [showExplainTextArea, setShowExplainTextArea] = useState(false)
  const [explainText, setExplainText] = useState('')

  const handleStartEdit = (field: string, currentValue: string) => {
    setEditField(field)
    setEditValue(customValues[field] || currentValue)
  }

  const handleSaveEdit = (field: string) => {
    setCustomValues(prev => ({ ...prev, [field]: editValue }))
    setEditField(null)
    requestAnimationFrame(() => editButtons.current[field]?.focus())
  }

  const handleCancelEdit = () => {
    const field = editField
    setEditField(null)
    requestAnimationFrame(() => { if (field) editButtons.current[field]?.focus() })
  }

  const handleSubmit = () => {
    const corrections: string[] = []

    hypothesis.assumptions.forEach(ass => {
      const customVal = customValues[ass.field]
      if (customVal && customVal.trim() !== ass.value.trim()) {
        corrections.push(`${ass.field}: was "${ass.value}", now "${customVal}"`)
      }
    })

    if (showExplainTextArea && explainText.trim()) {
      corrections.push(`User feedback: ${explainText.trim()}`)
    }

    onConfirm(corrections)
  }

  const feasibilityStyles = {
    ACHIEVABLE: 'bg-subtle text-primary border border-hairline',
    AGGRESSIVE: 'bg-warning text-warning border border-hairline',
    UNREALISTIC: 'bg-warning text-warning border border-hairline',
  }

  const riskStyles = {
    CONSERVATIVE: 'bg-subtle text-primary border border-hairline',
    MODERATE: 'bg-subtle text-primary border border-hairline',
    AGGRESSIVE: 'bg-subtle text-primary border border-hairline',
  }

  return (
    <div className="w-full max-w-3xl mx-auto bg-surface border border-hairline rounded-2xl p-6 md:p-8 text-primary font-ui [overflow-wrap:anywhere]">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-hairline pb-5 mb-6 gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-primary flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-forest"></span>
            Goal Hypothesis
          </h2>
          <p className="text-sm text-secondary mt-1">
            VIKRAM generated this hypothesis from your initial responses. Assumptions are for educational simulation, not predicted returns or investment instructions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-secondary tabular-nums">Hypothesis confidence</span>
          <div className="flex items-center gap-2 bg-canvas px-3 py-1.5 border border-hairline rounded-lg">
            <div aria-hidden="true" className="w-16 bg-subtle h-2 rounded-full overflow-hidden">
              <div
                className="bg-forest h-full rounded-full"
                style={{ width: `${hypothesis.confidence}%` }}
              />
            </div>
            <span className="text-xs font-bold text-forest">{hypothesis.confidence}%</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-canvas border border-hairline rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Target Goal</span>
            <h3 className="text-lg font-bold text-primary mt-1 mb-2">{hypothesis.goal_description}</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-hairline">
            <div>
              <span className="text-xs text-secondary block">Target Corpus</span>
              <span className="text-base font-bold text-primary tabular-nums">₹{hypothesis.corpus_target_lakh} Lakhs</span>
            </div>
            <div>
              <span className="text-xs text-secondary block">Target Year</span>
              <span className="text-base font-bold text-primary tabular-nums">{hypothesis.corpus_target_year}</span>
            </div>
          </div>
        </div>

        <div className="bg-canvas border border-hairline rounded-xl p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Modelled Return Requirement</span>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-2xl font-black text-primary tabular-nums">{hypothesis.required_cagr_pct.toFixed(1)}%</span>
              <span className="text-xs font-semibold text-secondary">CAGR assumption</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-hairline">
            <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${feasibilityStyles[hypothesis.cagr_feasibility]}`}>
              Model label: {hypothesis.cagr_feasibility}
            </span>
            <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${riskStyles[hypothesis.risk_profile]}`}>
              {hypothesis.risk_profile} Risk
            </span>
          </div>
        </div>
      </div>

      <div className="bg-subtle border border-hairline rounded-xl p-4 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-forest uppercase tracking-wider">SIP vs Monthly Savings Gap</span>
          <span className="text-xs text-secondary">Values in Lakhs</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-3">
          <div>
            <span className="text-secondary block text-xs">Modelled SIP</span>
            <span className="font-bold text-primary tabular-nums">₹{hypothesis.monthly_sip_required_lakh.toFixed(2)}L /mo</span>
          </div>
          <div>
            <span className="text-secondary block text-xs">Estimated Savings</span>
            <span className="font-bold text-primary tabular-nums">₹{hypothesis.current_monthly_savings_lakh.toFixed(2)}L /mo</span>
          </div>
        </div>
        {hypothesis.monthly_sip_required_lakh > hypothesis.current_monthly_savings_lakh ? (
          <div className="text-xs text-warning flex items-start gap-2 bg-warning p-2.5 rounded-lg border border-hairline">
            <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-warning mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>
              Estimated savings are ₹{(hypothesis.monthly_sip_required_lakh - hypothesis.current_monthly_savings_lakh).toFixed(2)}L below the modelled monthly SIP. This gap depends on the stated assumptions.
            </span>
          </div>
        ) : (
          <div className="text-xs text-primary flex items-start gap-2 bg-subtle p-2.5 rounded-lg border border-hairline">
            <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-primary mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>
              Estimated savings meet or exceed the modelled monthly SIP. This does not guarantee the goal outcome.
            </span>
          </div>
        )}
      </div>

      <div className="mb-6">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-secondary mb-3">
          Assumptions & Demographics
        </h3>
        <div className="bg-canvas border border-hairline rounded-xl overflow-hidden divide-y divide-[var(--hairline)]">
          {hypothesis.assumptions.map((ass) => {
            const hasCustomValue = customValues[ass.field] !== undefined
            const displayValue = hasCustomValue ? customValues[ass.field] : ass.value
            const isEditing = editField === ass.field

            return (
              <div key={ass.field} className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-subtle transition-colors">
                <div className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-primary text-sm">{ass.field}</span>
                    {hasCustomValue && (
                      <span className="text-xs bg-forest-subtle text-forest border border-hairline px-1.5 py-0.5 rounded font-medium uppercase tracking-wider">
                        Edited
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-secondary leading-relaxed">{ass.reasoning}</p>
                </div>

                <div className="flex min-w-0 w-full items-center gap-3 md:w-auto md:max-w-[55%]">
                  {isEditing ? (
                    <div className="flex min-w-0 w-full flex-wrap items-center gap-1.5">
                      <input
                        aria-label={`Value for ${ass.field}`}
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="min-h-11 min-w-0 w-full bg-surface border border-control rounded-lg px-2.5 py-1 text-sm text-primary"
                        autoFocus
                      />
                      <button
            type="button"
                        onClick={() => handleSaveEdit(ass.field)}
                        className="bg-forest hover:opacity-90 text-[var(--forest-contrast)] rounded-lg min-h-11 min-w-11 inline-flex items-center justify-center p-1.5 transition-colors"
                        aria-label={`Save ${ass.field}`}
                        title="Save"
                      >
                        <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </button>
                      <button
            type="button"
                        onClick={handleCancelEdit}
                        className="bg-subtle hover:bg-subtle text-secondary rounded-lg min-h-11 min-w-11 inline-flex items-center justify-center p-1.5 transition-colors"
                        aria-label={`Cancel editing ${ass.field}`}
                        title="Cancel"
                      >
                        <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ) : (
                    <div className="flex min-w-0 items-center gap-2 group [overflow-wrap:anywhere]">
                      <span className="tabular-nums text-sm text-primary font-bold bg-surface px-3 py-1 rounded-lg border border-hairline">
                        {displayValue}
                      </span>
                      <button
            type="button"
                        onClick={() => handleStartEdit(ass.field, ass.value)}
                        className="text-secondary hover:text-forest min-h-11 min-w-11 inline-flex items-center justify-center p-1 hover:bg-subtle rounded-lg transition-colors"
                        ref={(button) => { editButtons.current[ass.field] = button }}
                        aria-label={`Edit ${ass.field}`}
                        title="Edit value"
                      >
                        <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mb-6 border-t border-hairline pt-4">
        {!showExplainTextArea ? (
          <button
            type="button"
            ref={explainButton}
            aria-expanded={false}
            aria-controls={commentsId}
            onClick={() => setShowExplainTextArea(true)}
            className="min-h-11 text-sm text-forest hover:underline flex items-center gap-1 font-semibold group transition-colors"
          >
            Add additional comments or corrections
            <svg aria-hidden="true" className="h-3 w-3 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label htmlFor={commentsId} className="text-xs font-semibold text-secondary uppercase tracking-wider block">
                Additional Comments / Corrections
              </label>
              <button
            type="button"
                onClick={() => {
                  setShowExplainTextArea(false)
                  setExplainText('')
                  requestAnimationFrame(() => explainButton.current?.focus())
                }}
                className="min-h-11 min-w-11 text-sm text-error hover:underline"
              >
                Hide
              </button>
            </div>
            <textarea
              id={commentsId}
              autoFocus
              value={explainText}
              onChange={(e) => setExplainText(e.target.value)}
              placeholder="e.g. 'I do not pay rent because I live with my parents. Also, my monthly savings are closer to ₹1.5L.'"
              className="w-full bg-canvas border border-control rounded-xl px-4 py-3 text-sm text-primary focus:ring-[var(--forest)] placeholder:text-secondary min-h-[80px]"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-hairline">
        <button
          type="button"
          onClick={handleSubmit}
          className="flex-1 bg-forest hover:opacity-90 text-[var(--forest-contrast)] font-bold px-6 py-3 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
        >
          {Object.keys(customValues).length > 0 || (showExplainTextArea && explainText.trim()) ? (
            <>
              Confirm with corrections
              <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </>
          ) : (
            <>
              Confirm assumptions
              <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
