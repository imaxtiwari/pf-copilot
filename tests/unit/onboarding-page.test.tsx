import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import OnboardingPage from '@/app/onboarding/page'
import type { InflationResult } from '@/lib/inflation/compute'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mockPush }),
}))

describe('OnboardingPage', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn())
    })

    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    function fillForm() {
        fireEvent.change(document.getElementById('age') as HTMLInputElement, { target: { value: '35' } })
        fireEvent.click(screen.getByRole('radio', { name: 'Tier 2 (Pune, Hyderabad, Jaipur, Lucknow…)' }))
        fireEvent.click(screen.getByRole('radio', { name: 'I own my home' }))
        fireEvent.click(screen.getByRole('radio', { name: 'Spouse / partner' }))
        fireEvent.click(within(screen.getByRole('group', { name: /ongoing medical/i })).getByRole('radio', { name: 'None' }))
    }

    it('renders all five questions and submit button', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
        render(<OnboardingPage />)
        expect(screen.getByRole('heading', { name: /set up your profile/i })).toBeInTheDocument()
        expect(document.getElementById('age')).toBeInTheDocument()
        expect(screen.getByText('1. How old are you?')).toBeInTheDocument()
        expect(screen.getByText('2. What type of city do you live in?')).toBeInTheDocument()
        expect(screen.getByText('3. What is your living situation?')).toBeInTheDocument()
        expect(screen.getByText('4. Who are your financial dependents?')).toBeInTheDocument()
        expect(screen.getByText('5. Any significant ongoing medical conditions in your household?')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /^calculate my inflation rate$/i })).toBeInTheDocument()
        await waitFor(() => expect(screen.queryByText('Loading existing profile…')).not.toBeInTheDocument())
    })

    it('prefills profile from /api/me', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({
            ok: true, json: async () => ({
                ok: true,
                data: {
                    profile: {
                        age: 42,
                        cityTier: 'metro',
                        ownsHome: false,
                        monthlyRent: 25000,
                        dependents: 'kids',
                        medicalConditions: true,
                    },
                },
            }),
        } as Response)
        render(<OnboardingPage />)
        await waitFor(() => expect(document.getElementById('age')).toHaveValue(42))
        expect(screen.getByRole('radio', { name: 'Metro (Mumbai, Delhi, Bengaluru, Chennai…)' })).toBeChecked()
        expect(screen.getByRole('radio', { name: 'I rent' })).toBeChecked()
        expect(document.getElementById('monthly_rent')).toHaveValue(25000)
        expect(screen.getByRole('radio', { name: 'Kids' })).toBeChecked()
        expect(screen.getByRole('radio', { name: 'Yes' })).toBeChecked()
    })

    it('shows prefill failure warning without blocking the form', async () => {
        vi.mocked(fetch).mockRejectedValueOnce(new Error('network'))
        render(<OnboardingPage />)
        await waitFor(() =>
            expect(screen.getByText(/could not load your existing profile/i)).toBeInTheDocument()
        )
        expect(screen.getByRole('button', { name: /^calculate my inflation rate$/i })).toBeEnabled()
    })

    it('validates age range before submitting', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
        render(<OnboardingPage />)
        fillForm()
        fireEvent.change(document.getElementById('age') as HTMLInputElement, { target: { value: '12' } })
        fireEvent.click(screen.getByRole('button', { name: /^calculate my inflation rate$/i }))
        await waitFor(() => expect(screen.getByText(/age must be between 18 and 100/i)).toBeInTheDocument())
        expect(fetch).toHaveBeenCalledTimes(1)
    })

    it('submits the correct payload for owned home', async () => {
        vi.mocked(fetch)
            .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
            .mockResolvedValueOnce({
                ok: true, json: async () => ({
                    ok: true,
                    data: {
                        inflation: {
                            rate: 0.0567,
                            weights: { general: 0.25, medical: 0.25, education: 0.25, lifestyle: 0.25 },
                            breakdown: [
                                { sleeve: 'general', weight: 0.25, rate: 0.05, contribution: 0.0125 },
                                { sleeve: 'medical', weight: 0.25, rate: 0.07, contribution: 0.0175 },
                                { sleeve: 'education', weight: 0.25, rate: 0.06, contribution: 0.015 },
                                { sleeve: 'lifestyle', weight: 0.25, rate: 0.055, contribution: 0.01375 },
                            ],
                            confidence: 'high',
                        } satisfies InflationResult,
                    },
                }),
            } as Response)

        render(<OnboardingPage />)
        fillForm()
        fireEvent.click(screen.getByRole('button', { name: /^calculate my inflation rate$/i }))

        await waitFor(() => expect(screen.getByText(/your personal inflation rate/i)).toBeInTheDocument())
        expect(screen.getByText('5.67%')).toBeInTheDocument()
        const table = screen.getByRole('table')
        expect(within(table).getAllByRole('row')).toHaveLength(5)
        for (const sleeve of ['General', 'Medical', 'Education', 'Lifestyle']) {
            expect(within(table).getByRole('rowheader', { name: sleeve })).toBeInTheDocument()
        }
        expect(within(table).getByText('1.25%')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
        expect(mockPush).toHaveBeenCalledWith('/')

        const [, submitCall] = vi.mocked(fetch).mock.calls
        const body = JSON.parse((submitCall?.[1] as RequestInit | undefined)?.body as string)
        expect(body).toMatchObject({
            age: 35,
            city_tier: 'tier2',
            monthly_rent: 0,
            owns_home: true,
            dependents: 'spouse',
            medical_conditions: false,
        })
    })

    it('maps prefer-not medical answer to false', async () => {
        vi.mocked(fetch)
            .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
            .mockResolvedValueOnce({
                ok: true, json: async () => ({
                    ok: true,
                    data: {
                        inflation: {
                            rate: 0.05,
                            weights: { general: 0.25, medical: 0.25, education: 0.25, lifestyle: 0.25 },
                            breakdown: [
                                { sleeve: 'general', weight: 0.25, rate: 0.05, contribution: 0.0125 },
                                { sleeve: 'medical', weight: 0.25, rate: 0.07, contribution: 0.0175 },
                                { sleeve: 'education', weight: 0.25, rate: 0.06, contribution: 0.015 },
                                { sleeve: 'lifestyle', weight: 0.25, rate: 0.055, contribution: 0.01375 },
                            ],
                            confidence: 'high',
                        } satisfies InflationResult,
                    },
                }),
            } as Response)

        render(<OnboardingPage />)
        fireEvent.change(document.getElementById('age') as HTMLInputElement, { target: { value: '35' } })
        fireEvent.click(screen.getByRole('radio', { name: 'Tier 2 (Pune, Hyderabad, Jaipur, Lucknow…)' }))
        fireEvent.click(screen.getByRole('radio', { name: 'I own my home' }))
        fireEvent.click(screen.getByRole('radio', { name: 'Spouse / partner' }))
        fireEvent.click(screen.getByRole('radio', { name: 'Prefer not to say' }))
        fireEvent.click(screen.getByRole('button', { name: /^calculate my inflation rate$/i }))

        await waitFor(() => expect(screen.getByText(/your personal inflation rate/i)).toBeInTheDocument())
        const [, submitCall] = vi.mocked(fetch).mock.calls
        const body = JSON.parse((submitCall?.[1] as RequestInit | undefined)?.body as string)
        expect(body.medical_conditions).toBe(false)
    })

    it('displays server error without clearing the form', async () => {
        vi.mocked(fetch)
            .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
            .mockResolvedValueOnce({
                ok: true, json: async () => ({ ok: false, error: { message: 'Server rejected the request.' } }),
            } as Response)

        render(<OnboardingPage />)
        fillForm()
        fireEvent.click(screen.getByRole('button', { name: /^calculate my inflation rate$/i }))

        await waitFor(() => expect(screen.getByText(/server rejected the request/i)).toBeInTheDocument())
        expect(document.getElementById('age')).toHaveValue(35)
    })

    it('reports an API prefill failure rather than an empty profile', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({ ok: false, json: async () => ({ ok: false }) } as Response)
        render(<OnboardingPage />)
        expect(await screen.findByText(/could not load your existing profile/i)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /calculate my/i })).toBeEnabled()
    })

    it('does not overwrite entered answers when prefill arrives late', async () => {
        let resolve!: (value: Response) => void
        vi.mocked(fetch).mockImplementationOnce(() => new Promise((done) => { resolve = done }))
        render(<OnboardingPage />)
        fireEvent.change(screen.getByLabelText('Age'), { target: { value: '35' } })
        await act(async () => resolve({ ok: true, json: async () => ({ ok: true, data: { profile: { age: 65 } } }) } as Response))
        expect(screen.getByLabelText('Age')).toHaveValue(35)
    })

    it('preserves rent in the payload and prevents duplicate pending submissions', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
            .mockImplementationOnce(() => new Promise(() => { }))
        render(<OnboardingPage />)
        await waitFor(() => expect(screen.queryByText('Loading existing profile…')).not.toBeInTheDocument())
        fillForm()
        fireEvent.click(screen.getByRole('radio', { name: 'I rent' }))
        fireEvent.change(screen.getByLabelText(/Monthly rent/), { target: { value: '25000' } })
        fireEvent.submit(screen.getByRole('form'))
        fireEvent.submit(screen.getByRole('form'))
        expect(fetch).toHaveBeenCalledTimes(2)
        expect(JSON.parse(vi.mocked(fetch).mock.calls[1][1]!.body as string)).toMatchObject({ monthly_rent: 25000, owns_home: false })
        expect(screen.getByRole('button', { name: /calculating/i })).toBeDisabled()
        expect(screen.getByRole('form')).toHaveAttribute('aria-busy', 'true')
    })

    it('associates age validation feedback with the age field', async () => {
        vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true, data: {} }) } as Response)
        render(<OnboardingPage />)
        fillForm()
        fireEvent.change(screen.getByLabelText('Age'), { target: { value: '12' } })
        fireEvent.click(screen.getByRole('button', { name: /calculate my/i }))
        expect(screen.getByLabelText('Age')).toHaveAttribute('aria-invalid', 'true')
        expect(screen.getByLabelText('Age')).toHaveAccessibleDescription('Age must be between 18 and 100.')
        await waitFor(() => expect(screen.queryByText('Loading existing profile…')).not.toBeInTheDocument())
    })

})
