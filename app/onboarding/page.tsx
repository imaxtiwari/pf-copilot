'use client'

import { useState, useEffect, useRef, type FormEvent } from 'react'
import InflationResultView from '../../components/inflation-result'
import { PageHeader } from '@/components/ui/page-header'
import { StatusMessage } from '@/components/ui/status-message'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import type { InflationResult } from '../../lib/inflation/compute'

type CityTier = 'metro' | 'tier2' | 'tier3'
type Dependents = 'none' | 'spouse' | 'kids' | 'parents' | 'multiple'
type MedicalAnswer = 'none' | 'yes' | 'prefer_not'

interface FormState {
  age: string
  city_tier: CityTier | ''
  living: 'rent' | 'own' | ''
  monthly_rent: string
  dependents: Dependents | ''
  medical: MedicalAnswer | ''
}

const CITY_OPTIONS: { val: CityTier; label: string }[] = [
  { val: 'metro', label: 'Metro (Mumbai, Delhi, Bengaluru, Chennai…)' },
  { val: 'tier2', label: 'Tier 2 (Pune, Hyderabad, Jaipur, Lucknow…)' },
  { val: 'tier3', label: 'Tier 3 / Rural' },
]

const DEPENDENT_OPTIONS: { val: Dependents; label: string }[] = [
  { val: 'none', label: 'None' },
  { val: 'spouse', label: 'Spouse / partner' },
  { val: 'kids', label: 'Kids' },
  { val: 'parents', label: 'Parents' },
  { val: 'multiple', label: 'Multiple (e.g. spouse + kids)' },
]

const MEDICAL_OPTIONS: { val: MedicalAnswer; label: string }[] = [
  { val: 'none', label: 'None' },
  { val: 'yes', label: 'Yes' },
  { val: 'prefer_not', label: 'Prefer not to say' },
]

export default function OnboardingPage() {
  const [form, setForm] = useState<FormState>({
    age: '',
    city_tier: '',
    living: '',
    monthly_rent: '',
    dependents: '',
    medical: '',
  })
  const [prefillStatus, setPrefillStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [result, setResult] = useState<InflationResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const editedRef = useRef(false)
  const pendingRef = useRef(false)

  function fieldProps(field: keyof FormState) {
    return {
      'aria-invalid': !!fieldErrors[field],
      'aria-describedby': fieldErrors[field] ? `${field}-error` : undefined,
      onInvalid: () => setFieldErrors((errors) => ({
        ...errors,
        [field]: field === 'age' ? 'Age must be between 18 and 100.'
          : field === 'monthly_rent' ? 'Monthly rent must be a nonnegative number.' : 'Please choose an answer.',
      })),
    }
  }

  function fieldError(field: keyof FormState) {
    return fieldErrors[field] && <p id={`${field}-error`} className="text-sm text-error-ink" role="alert">{fieldErrors[field]}</p>
  }

  useEffect(() => {
    let active = true
    setPrefillStatus('loading')
    fetch('/api/me')
      .then(async (r) => {
        if (!r.ok) throw new Error('Profile unavailable')
        return r.json()
      })
      .then((res) => {
        if (!active) return
        if (!res.ok) throw new Error('Profile unavailable')
        if (res.data.profile && !editedRef.current) {
          const p = res.data.profile
          setForm({
            age: p.age != null ? String(p.age) : '',
            city_tier: p.cityTier ?? '',
            living: p.ownsHome ? 'own' : p.monthlyRent && Number(p.monthlyRent) > 0 ? 'rent' : '',
            monthly_rent: p.monthlyRent ? String(p.monthlyRent) : '',
            dependents: p.dependents ?? '',
            medical: p.medicalConditions ? 'yes' : 'none',
          })
        }
        setPrefillStatus('idle')
      })
      .catch(() => {
        if (active) setPrefillStatus('error')
      })
    return () => { active = false }
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (pendingRef.current) return
    setError(null)
    setFieldErrors({})

    if (!form.age || !form.city_tier || !form.living || !form.dependents || !form.medical) {
      setError('Please answer all questions.')
      return
    }

    const age = parseInt(form.age, 10)
    if (isNaN(age) || age < 18 || age > 100) {
      setFieldErrors({ age: 'Age must be between 18 and 100.' })
      return
    }

    const owns_home = form.living === 'own'
    const monthly_rent = owns_home ? 0 : Math.max(0, parseFloat(form.monthly_rent) || 0)
    const medical_conditions = form.medical === 'yes'

    pendingRef.current = true
    setSubmitting(true)
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age,
          city_tier: form.city_tier,
          monthly_rent,
          owns_home,
          dependents: form.dependents,
          medical_conditions,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Submission failed. Please try again.')
        return
      }
      setResult(json.data.inflation)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      pendingRef.current = false
      setSubmitting(false)
    }
  }

  if (result) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 md:py-14">
        <PageHeader
          title="Your Inflation Profile"
          subtitle="A starting estimate of your personal inflation exposure based on the answers you provided."
        />
        <InflationResultView result={result} />
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 md:py-14">
      <PageHeader
        title="Set up your profile"
        subtitle="Five quick questions help estimate your personal inflation rate."
      />

      {prefillStatus === 'loading' && <LoadingIndicator label="Loading existing profile…" />}
      {prefillStatus === 'error' && (
        <StatusMessage tone="warning" className="mb-6">
          Could not load your existing profile. You can still fill the form manually.
        </StatusMessage>
      )}

      <form onSubmit={handleSubmit} onChangeCapture={() => { editedRef.current = true; setFieldErrors({}) }} className="flex flex-col gap-8" aria-label="Onboarding questions" aria-busy={submitting}>
        {/* Q1: Age */}
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-primary">1. How old are you?</legend>
          <div className="flex items-center gap-2">
            <label htmlFor="age" className="sr-only">
              Age
            </label>
            <input
              id="age"
              {...fieldProps('age')}
              type="number"
              min={18}
              max={100}
              placeholder="e.g. 35"
              value={form.age}
              onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
              className="w-32 rounded-lg border border-control bg-surface px-3 py-2.5 text-sm text-primary placeholder:text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
              required
            />
            <span className="text-sm text-secondary">years</span>
          </div>
          {fieldError('age')}
        </fieldset>

        {/* Q2: City type */}
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-primary">2. What type of city do you live in?</legend>
          <div className="flex flex-col gap-2">
            {CITY_OPTIONS.map(({ val, label }) => (
              <label
                key={val}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-hairline bg-surface px-3 py-2.5 transition-colors hover:bg-subtle has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest/20"
              >
                <input
                  type="radio"
                  name="city_tier"
                  {...fieldProps('city_tier')}
                  value={val}
                  checked={form.city_tier === val}
                  onChange={() => setForm((f) => ({ ...f, city_tier: val }))}
                  className="mt-0.5 h-4 w-4 accent-forest"
                  required
                />
                <span className="text-sm text-primary">{label}</span>
              </label>
            ))}
          </div>
          {fieldError('city_tier')}
        </fieldset>

        {/* Q3: Living situation */}
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-primary">3. What is your living situation?</legend>
          <div className="flex flex-col gap-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-subtle has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest/20 ${form.living === 'rent' ? 'border-forest bg-forest-subtle' : 'border-hairline bg-surface'
                }`}
            >
              <input
                type="radio"
                name="living"
                value="rent"
                {...fieldProps('living')}
                checked={form.living === 'rent'}
                onChange={() => setForm((f) => ({ ...f, living: 'rent', monthly_rent: '' }))}
                className="mt-0.5 h-4 w-4 accent-forest"
                required
              />
              <span className="text-sm text-primary">I rent</span>
            </label>
            {form.living === 'rent' && (
              <div className="ml-7 flex flex-wrap items-center gap-2">
                <label htmlFor="monthly_rent" className="w-full text-sm text-secondary">
                  Monthly rent (optional)
                </label>
                <span className="text-sm text-secondary">₹</span>
                <input
                  id="monthly_rent"
                  {...fieldProps('monthly_rent')}
                  type="number"
                  min={0}
                  placeholder="Monthly rent"
                  value={form.monthly_rent}
                  onChange={(e) => setForm((f) => ({ ...f, monthly_rent: e.target.value }))}
                  className="w-44 rounded-lg border border-control bg-surface px-3 py-2 text-sm text-primary placeholder:text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
                <span className="text-sm text-secondary">/ month</span>
                {fieldError('monthly_rent')}
              </div>
            )}
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-subtle has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest/20 ${form.living === 'own' ? 'border-forest bg-forest-subtle' : 'border-hairline bg-surface'
                }`}
            >
              <input
                type="radio"
                name="living"
                value="own"
                {...fieldProps('living')}
                checked={form.living === 'own'}
                onChange={() => setForm((f) => ({ ...f, living: 'own', monthly_rent: '' }))}
                className="mt-0.5 h-4 w-4 accent-forest"
                required
              />
              <span className="text-sm text-primary">I own my home</span>
            </label>
          </div>
          {fieldError('living')}
        </fieldset>

        {/* Q4: Dependents */}
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-primary">4. Who are your financial dependents?</legend>
          <div className="flex flex-col gap-2">
            {DEPENDENT_OPTIONS.map(({ val, label }) => (
              <label
                key={val}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-hairline bg-surface px-3 py-2.5 transition-colors hover:bg-subtle has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest/20"
              >
                <input
                  type="radio"
                  name="dependents"
                  {...fieldProps('dependents')}
                  value={val}
                  checked={form.dependents === val}
                  onChange={() => setForm((f) => ({ ...f, dependents: val }))}
                  className="mt-0.5 h-4 w-4 accent-forest"
                  required
                />
                <span className="text-sm text-primary">{label}</span>
              </label>
            ))}
          </div>
          {fieldError('dependents')}
        </fieldset>

        {/* Q5: Medical conditions */}
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-primary">
            5. Any significant ongoing medical conditions in your household?
          </legend>
          <div className="flex flex-col gap-2">
            {MEDICAL_OPTIONS.map(({ val, label }) => (
              <label
                key={val}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-hairline bg-surface px-3 py-2.5 transition-colors hover:bg-subtle has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-forest/20"
              >
                <input
                  type="radio"
                  name="medical"
                  {...fieldProps('medical')}
                  value={val}
                  checked={form.medical === val}
                  onChange={() => setForm((f) => ({ ...f, medical: val }))}
                  className="mt-0.5 h-4 w-4 accent-forest"
                  required
                />
                <span className="text-sm text-primary">{label}</span>
              </label>
            ))}
          </div>
          {fieldError('medical')}
          <p className="text-xs text-secondary">
            &ldquo;Prefer not to say&rdquo; is treated as no medical conditions for this estimate.
          </p>
        </fieldset>

        {error && (
          <StatusMessage tone="error" title="Could not submit">
            {error}
          </StatusMessage>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-forest px-5 py-3 text-sm font-semibold text-forest-contrast transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          {submitting ? (
            <>
              <LoadingIndicator label="Calculating…" size="sm" />
            </>
          ) : (
            'Calculate my inflation rate'
          )}
        </button>
      </form>
    </main>
  )
}
