'use client'

import { useState, useEffect, useRef, FormEvent } from 'react'

import type { WorkspaceState, AgentEvent, CopilotStatus } from '@/lib/contracts/agent-events'
import { buildWorkspaceState, getAllAgentNames } from '@/lib/agent-mapping'
import { AIWorkspaceShell } from '@/components/ai-workspace-shell'
import { AgentActivityPanel } from '@/components/agent-activity-panel'
import type { ToolTrace } from '@/lib/orchestrator'
import { subscribeToChatStream, type ChatStreamData } from '@/lib/sse-client'
import { isStale } from '@/lib/freshness'
import { LoadingIndicator } from '@/components/ui/loading-indicator'
import { StatusMessage } from '@/components/ui/status-message'
import { SelectionActions, type SelectionAction } from '@/components/ui/selection-actions'
import { TaskPlan, type TaskStatus } from '@/components/ui/task-plan'
import { RecommendationCard, type RecommendationOption } from '@/components/recommendation-card'

// ── types ─────────────────────────────────────────────────────────────────────

type Citation = {
  chunk_id: string
  section: string
  factsheet_date: string
}

export type ChatApiData = {
  assistant_message: string
  tool_traces: ToolTrace[]
  citations: Citation[]
  model_version: string
  refusal_reason: string | null
  request_id: string
  workspace_state?: WorkspaceState
}

export type SupportedLanguage = 'en' | 'hi-en'

type Message = {
  id?: string
  role: 'user' | 'assistant'
  content: string
  citations?: Citation[]
  ts?: string
}

// ── sub-components ─────────────────────────────────────────────────────────────

function CitationChip({ citation }: { citation: Citation }) {
  const stale = isStale({ lastSyncedAt: citation.factsheet_date, freshnessDays: 7, isStale: false })
  return (
    <span
      title={`${citation.section} · ${citation.factsheet_date}`}
      className={`group inline-flex max-w-full cursor-default items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors [overflow-wrap:anywhere] ${stale
        ? 'border-warning-ink/30 bg-warning-surface text-warning-ink hover:border-warning-ink/50'
        : 'border-hairline bg-surface text-secondary hover:border-control hover:text-primary'
        }`}
    >
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-hairline bg-canvas font-mono text-[10px] font-semibold text-primary">
        {citation.chunk_id.slice(0, 2).toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="block font-medium text-primary">{citation.section}</span>
        <span className="flex items-center gap-1 text-[10px]">
          <span className="font-mono">{citation.chunk_id}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={citation.factsheet_date}>{citation.factsheet_date}</time>
          {stale && <span className="text-warning-ink">Older than 7 days</span>}
        </span>
      </span>
    </span>
  )
}

function ChatBubble({ message, onSelectionAction }: { message: Message; onSelectionAction?: (action: SelectionAction, text: string) => void }) {
  const isUser = message.role === 'user'
  const hasStaleCitations =
    !isUser &&
    message.citations &&
    message.citations.some((c) => isStale({ lastSyncedAt: c.factsheet_date, freshnessDays: 7, isStale: false }))
  const contentRef = useRef<HTMLDivElement>(null)
  const [selectedText, setSelectedText] = useState('')

  useEffect(() => {
    function handleSelectionChange() {
      const selection = window.getSelection()
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
        setSelectedText('')
        return
      }
      const range = selection.getRangeAt(0)
      if (contentRef.current && (
        contentRef.current.contains(range.commonAncestorContainer) ||
        contentRef.current.contains(selection.anchorNode) ||
        contentRef.current.contains(selection.focusNode)
      )) {
        setSelectedText(selection.toString().trim())
      } else {
        setSelectedText('')
      }
    }
    document.addEventListener('selectionchange', handleSelectionChange)
    return () => document.removeEventListener('selectionchange', handleSelectionChange)
  }, [])

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`min-w-0 max-w-full ${isUser
          ? 'rounded-2xl border border-hairline bg-subtle px-5 py-3.5 sm:max-w-[85%]'
          : 'w-full px-1'
          }`}
      >
        {!isUser && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-forest">PF Copilot</p>
        )}
        {/* Content — preserve whitespace */}
        <div ref={contentRef} className={`whitespace-pre-wrap text-base leading-relaxed text-primary [overflow-wrap:anywhere] ${isUser ? '' : 'rounded-2xl border border-hairline bg-surface px-5 py-4 shadow-sm'}`}>
          {message.content}
        </div>

        {/* Selection actions for assistant responses */}
        {!isUser && selectedText && onSelectionAction && (
          <div className="mt-3">
            <SelectionActions text={selectedText} onAction={onSelectionAction} />
          </div>
        )}

        {/* Citation chips */}
        {!isUser && message.citations && message.citations.length > 0 && (
          <div aria-label="Sources" className="mt-4 flex flex-wrap gap-2">
            {message.citations.map((c) => (
              <CitationChip key={c.chunk_id} citation={c} />
            ))}
          </div>
        )}

        {/* Freshness warning */}
        {hasStaleCitations && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-warning-ink">
            <span aria-hidden="true">⚠</span>
            <span>Some cited factsheets are older than 7 days.</span>
          </p>
        )}
      </div>
    </div>
  )
}

function detectDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text)
}

function buildTaskPlan(state: WorkspaceState | null): { id: string; label: string; status: TaskStatus }[] {
  const steps = [
    { id: 'gather', label: 'Gather portfolio and market data' },
    { id: 'inflation', label: 'Adjust for inflation and risk' },
    { id: 'verify', label: 'Verify against educational policy' },
    { id: 'synthesize', label: 'Synthesize educational response' },
  ]
  const status = state?.copilotStatus ?? 'complete'
  const stepStatus = (index: number): TaskStatus => {
    if (status === 'complete') return 'completed'
    if (status === 'analysing') return index === 0 ? 'running' : 'todo'
    if (status === 'researching') return index === 0 ? 'completed' : index === 1 ? 'running' : 'todo'
    if (status === 'cross-checking') return index <= 1 ? 'completed' : index === 2 ? 'running' : 'todo'
    if (status === 'synthesizing') return index <= 2 ? 'completed' : 'running'
    return 'todo'
  }
  return steps.map((step, index) => ({ ...step, status: stepStatus(index) }))
}

const FOLLOW_UP_OPTIONS: RecommendationOption[] = [
  { id: 'explain-term', label: 'Explain a term', signal: 'positive' },
  { id: 'show-sources', label: 'Show data sources', signal: 'neutral' },
  { id: 'compare-funds', label: 'Compare two funds', signal: 'needs-review' },
]

const FOLLOW_UP_PROMPTS: Record<string, string> = {
  'explain-term': 'Explain the key term from your last answer.',
  'show-sources': 'Show me the data sources for your last answer.',
  'compare-funds': 'Help me compare two funds in my portfolio.',
}

function buildObservedState(): WorkspaceState {
  return {
    copilotStatus: 'analysing',
    agents: getAllAgentNames().map((name) => ({
      name, status: 'idle', currentTask: 'No activity observed', evidence: [], nextStep: 'Awaiting an update',
    })),
    activity: [],
    summary: 'Activity received for this question',
  }
}

function applyObservedEvent(state: WorkspaceState, event: AgentEvent): WorkspaceState {
  if (event.type === 'copilot_status') return { ...state, copilotStatus: event.status }
  if (state.activity.some((item) => item.id === event.id)) return state

  const message = event.type === 'agent_started' ? event.task
    : event.type === 'agent_completed' ? event.summary
      : event.type === 'finding_created' ? event.finding
        : event.type === 'tool_called' ? `Started ${event.tool}`
          : `${event.tool}: ${event.success ? 'result received' : 'result unavailable'}`
  return {
    ...state,
    agents: state.agents.map((agent) => agent.name !== event.agent ? agent : {
      ...agent,
      status: event.type === 'agent_completed' ? 'complete'
        : event.type === 'agent_started' || event.type === 'tool_called' ? 'working'
          : event.type === 'tool_completed' ? 'waiting' : agent.status,
      currentTask: message,
      evidence: event.type === 'finding_created' ? [...agent.evidence, ...event.evidence] : agent.evidence,
      nextStep: event.type === 'agent_completed' ? 'Awaiting the final response' : 'Awaiting an update',
    }),
    activity: [...state.activity, {
      id: event.id, timestamp: event.timestamp, agent: event.agent, message,
      evidence: event.type === 'finding_created' ? event.evidence : undefined,
    }],
  }
}

function buildCompleteState(assistantMessage: string): WorkspaceState {
  return {
    copilotStatus: 'complete',
    agents: [
      { name: 'Portfolio Analyst', status: 'idle', currentTask: 'Standing by', evidence: [], nextStep: 'Will activate if needed' },
      { name: 'Inflation Analyst', status: 'idle', currentTask: 'Standing by', evidence: [], nextStep: 'Will activate if needed' },
      { name: 'Performance Analyst', status: 'idle', currentTask: 'Standing by', evidence: [], nextStep: 'Will activate if needed' },
      { name: 'Fund Research Agent', status: 'idle', currentTask: 'Standing by', evidence: [], nextStep: 'Will activate if needed' },
      { name: 'Risk Analyst', status: 'idle', currentTask: 'Standing by', evidence: [], nextStep: 'Will activate if needed' },
      { name: 'Copilot', status: 'complete', currentTask: 'Synthesis complete', evidence: [{ label: 'Response length', value: `${assistantMessage.length} chars` }], nextStep: 'Deliver final answer' },
    ],
    activity: [
      {
        id: 'copilot-complete',
        timestamp: new Date(),
        agent: 'Copilot',
        message: 'Copilot synthesised the final response',
        evidence: [{ label: 'Response length', value: `${assistantMessage.length} chars` }],
      },
    ],
    summary: 'Your financial team · Analysis complete',
  }
}

// ── main page ─────────────────────────────────────────────────────────────────

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [language, setLanguage] = useState<SupportedLanguage>('en')
  const [loading, setLoading] = useState(false)
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [historyAttempt, setHistoryAttempt] = useState(0)
  const [workspaceState, setWorkspaceState] = useState<WorkspaceState | null>(null)
  const [panelExpanded, setPanelExpanded] = useState(true)
  const [transportError, setTransportError] = useState(false)
  const [newContent, setNewContent] = useState(false)
  const [replyNotice, setReplyNotice] = useState('')
  const [dismissedFollowUp, setDismissedFollowUp] = useState(false)
  const streamCloseRef = useRef<(() => void) | null>(null)
  const requestRef = useRef(0)
  const pendingRef = useRef(false)
  const composingRef = useRef(false)
  const nearEndRef = useRef(true)
  const threadRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // History retries are read-only. Sending waits for history so a late load cannot replace a new turn.
  useEffect(() => {
    const controller = new AbortController()
    async function loadHistory() {
      try {
        const res = await fetch('/api/chat', { signal: controller.signal })
        const json = (await res.json()) as { ok: boolean; data?: { messages: Message[] } }
        if (!res.ok || !json.ok || !Array.isArray(json.data?.messages)) throw new Error('History unavailable')
        if (!controller.signal.aborted) {
          setMessages(json.data.messages)
          setHistoryStatus('ready')
        }
      } catch {
        if (!controller.signal.aborted) setHistoryStatus('error')
      }
    }
    void loadHistory()
    return () => controller.abort()
  }, [historyAttempt])

  useEffect(() => () => {
    requestRef.current += 1
    streamCloseRef.current?.()
    streamCloseRef.current = null
  }, [])

  // Scroll only this region, never the whole page or a reader's position in history.
  useEffect(() => {
    const thread = threadRef.current
    if (!thread) return
    if (nearEndRef.current) thread.scrollTop = thread.scrollHeight
    else setNewContent(true)
  }, [messages, loading])

  useEffect(() => {
    const textarea = inputRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`
  }, [input])

  function sendMessage(e: FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text || pendingRef.current || historyStatus !== 'ready') return

    const draft = input
    const request = ++requestRef.current
    pendingRef.current = true
    setTransportError(false)
    setReplyNotice('')
    setInput('')
    const userMsg: Message = { role: 'user', content: text }
    setMessages((prev) => [...prev, userMsg])
    setLoading(true)
    setWorkspaceState(null)

    const active = () => requestRef.current === request && pendingRef.current
    const finish = () => {
      pendingRef.current = false
      setLoading(false)
      streamCloseRef.current?.()
      streamCloseRef.current = null
    }
    const fail = () => {
      if (!active()) return
      setTransportError(true)
      setInput(draft)
      finish()
    }
    try {
      const closeStream = subscribeToChatStream(
        '/api/chat/stream',
        { message: text, language },
        {
          onEvent: (event) => {
            if (!active()) return
            setWorkspaceState((prev) => applyObservedEvent(prev ?? buildObservedState(), event))
          },
          onStatusChange: (status: CopilotStatus) => {
            if (!active()) return
            setWorkspaceState((prev) => ({ ...(prev ?? buildObservedState()), copilotStatus: status }))
          },
          onComplete: (data: ChatStreamData) => {
            if (!active()) return
            const { assistant_message, tool_traces, citations, workspace_state } = data
            setMessages((prev) => [...prev, {
              role: 'assistant', content: assistant_message, citations, id: data.request_id,
            }])

            if (workspace_state) {
              setWorkspaceState(workspace_state)
            } else if (tool_traces && tool_traces.length > 0) {
              setWorkspaceState(buildWorkspaceState(tool_traces, assistant_message, true))
            } else {
              setWorkspaceState(buildCompleteState(assistant_message))
            }
            setDismissedFollowUp(false)
            setReplyNotice('Response received. Available in the conversation.')
            finish()
          },
          onError: fail,
        },
      )
      // Also handle a synchronous callback without leaving a stale subscription behind.
      if (active()) streamCloseRef.current = closeStream
      else closeStream()
    } catch {
      fail()
    }
  }

  // Auto-grow textarea and auto-detect language from user input
  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const next = e.target.value
    setInput(next)
    const detected = detectDevanagari(next) ? 'hi-en' : 'en'
    if (detected !== language) setLanguage(detected)
  }

  const selectionActionPrompts: Record<SelectionAction, string> = {
    explain: 'Explain this in simpler terms:',
    improve: 'Improve this explanation:',
    shorten: 'Shorten this:',
    tone: 'Rewrite this in a more neutral tone:',
    grammar: 'Fix the grammar of this:',
  }

  function handleSelectionAction(action: SelectionAction, text: string) {
    setInput(`${selectionActionPrompts[action]} "${text}"`)
    setDismissedFollowUp(false)
    inputRef.current?.focus()
  }

  function handleFollowUpSelect(optionId: string) {
    const prompt = FOLLOW_UP_PROMPTS[optionId]
    if (prompt) {
      setInput(prompt)
      inputRef.current?.focus()
    }
  }

  // Submit on Enter (Shift+Enter = newline)
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !composingRef.current && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      void sendMessage(e as unknown as FormEvent)
    }
  }

  const chatThread = (
    <>
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-hairline bg-surface px-4 py-4 sm:px-6">
        <div>
          <h1 className="font-editorial text-2xl text-primary sm:text-3xl">PF Copilot</h1>
          <p className="mt-1 text-sm text-secondary">A closer look at your finances.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <div role="group" aria-label="Response language" className="inline-flex items-center rounded-full border border-hairline bg-canvas p-1">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-label="English"
              aria-pressed={language === 'en'}
              disabled={loading}
              className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${language === 'en'
                ? 'bg-surface text-primary shadow-sm'
                : 'text-secondary hover:text-primary'
                }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi-en')}
              aria-label="Hindi-English"
              aria-pressed={language === 'hi-en'}
              disabled={loading}
              className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${language === 'hi-en'
                ? 'bg-surface text-primary shadow-sm'
                : 'text-secondary hover:text-primary'
                }`}
            >
              हिंदी
            </button>
          </div>
          <a
            href="/chat/audit"
            className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-secondary transition-colors hover:bg-subtle hover:text-primary"
          >
            Audit log
          </a>
          <a
            href="/onboarding"
            className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-secondary transition-colors hover:bg-subtle hover:text-primary"
          >
            Edit profile
          </a>
        </div>
      </header>

      {/* Messages */}
      <div
        ref={threadRef}
        role="region"
        aria-label="Conversation"
        aria-busy={loading || historyStatus === 'loading'}
        tabIndex={0}
        onScroll={(event) => {
          const thread = event.currentTarget
          nearEndRef.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80
          if (nearEndRef.current) setNewContent(false)
        }}
        className="min-h-24 flex-1 overflow-y-auto overscroll-contain bg-canvas px-4 py-6 sm:px-6"
      >
        <div className="mx-auto flex max-w-[72ch] flex-col gap-6">
          {historyStatus === 'loading' && <LoadingIndicator label="Loading conversation…" variant="shimmer" />}
          {historyStatus === 'error' && (
            <StatusMessage tone="error" title="Conversation history is unavailable">
              <p>Your draft is still here. Load history before sending a new message.</p>
              <button type="button" className="mt-3 min-h-11 rounded-lg border border-control bg-surface px-4 py-2 font-semibold transition-colors hover:bg-subtle" onClick={() => {
                setHistoryStatus('loading')
                setHistoryAttempt((attempt) => attempt + 1)
              }}>Retry history</button>
            </StatusMessage>
          )}
          {/* Empty state */}
          {historyStatus === 'ready' && messages.length === 0 && (
            <div className="my-6 flex flex-col items-start gap-4 rounded-2xl border border-hairline bg-surface p-6 shadow-sm sm:my-12 sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-canvas">
                <span aria-hidden="true" className="text-lg">📋</span>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-forest">Your research desk</p>
                <h2 className="mt-1 font-editorial text-2xl text-primary">
                  Ask me about your portfolio
                </h2>
              </div>
              <p className="max-w-prose text-base leading-relaxed text-secondary">
                Try: &ldquo;What does my portfolio look like?&rdquo;,
                &ldquo;What&apos;s my real return on Parag Parikh Flexi?&rdquo;, or
                &ldquo;Explain the expense ratio of HDFC Top 100.&rdquo;
              </p>
              <p className="text-sm text-secondary">
                I explain. I don&apos;t advise. Always verify with your financial advisor.
              </p>
            </div>
          )}

          {messages.map((msg, i) => (
            <ChatBubble key={msg.id ?? i} message={msg} onSelectionAction={handleSelectionAction} />
          ))}

          {/* Educational follow-up suggestions */}
          {historyStatus === 'ready' && !loading && !dismissedFollowUp && messages.some((m) => m.role === 'assistant') && (
            <RecommendationCard
              question="Want to explore further?"
              suggestion="Here are a few educational follow-ups you can ask about the response above."
              options={FOLLOW_UP_OPTIONS}
              confidence="medium"
              onSelectOption={handleFollowUpSelect}
              onDismiss={() => setDismissedFollowUp(true)}
              onAccept={() => {
                setInput(FOLLOW_UP_PROMPTS['explain-term'])
                setDismissedFollowUp(false)
                inputRef.current?.focus()
              }}
            />
          )}

        </div>
      </div>

      {/* Input */}
      <footer className="shrink-0 border-t border-hairline bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto mb-3 max-w-[44rem] space-y-3">
          {newContent && <button type="button" className="min-h-11 rounded-full border border-control bg-surface px-4 py-2 text-sm font-semibold text-forest shadow-sm transition-colors hover:bg-subtle" onClick={() => {
            const thread = threadRef.current
            if (thread) thread.scrollTop = thread.scrollHeight
            nearEndRef.current = true
            setNewContent(false)
          }}>New content · Jump to latest</button>}
          {loading && <LoadingIndicator label="Waiting for the response…" variant="shimmer" />}
          <p role="status" aria-live="polite" className="sr-only">{replyNotice}</p>
          {transportError && (
            <StatusMessage tone="error" title="The response was interrupted">
              Your message may already have been saved, but a final response was not confirmed. Your text is restored below. Nothing will be resent automatically; sending again may create a duplicate.
            </StatusMessage>
          )}
        </div>
        <form
          onSubmit={(e) => void sendMessage(e)}
          className="mx-auto flex max-w-[44rem] items-end gap-2 rounded-2xl border border-hairline bg-canvas p-2 shadow-sm transition-shadow focus-within:border-control focus-within:shadow-md"
        >
          <label htmlFor="chat-message" className="sr-only">Your question</label>
          <textarea
            id="chat-message"
            ref={inputRef}
            aria-describedby="composer-help"
            onCompositionStart={() => { composingRef.current = true }}
            onCompositionEnd={() => { composingRef.current = false }}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your portfolio…"
            rows={1}
            readOnly={loading}
            className="min-h-12 min-w-0 flex-1 resize-none rounded-xl border-0 bg-transparent px-3 py-3 text-base leading-relaxed text-primary placeholder:text-secondary focus:outline-none focus:ring-0 read-only:opacity-70"
          />
          <button
            type="submit"
            disabled={loading || historyStatus !== 'ready' || !input.trim()}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-forest px-3 text-forest-contrast shadow-sm transition-all hover:opacity-90 hover:shadow disabled:cursor-not-allowed disabled:bg-subtle disabled:text-secondary disabled:shadow-none"
            aria-label="Send"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.896 28.896 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
            </svg>
          </button>
        </form>
        <p id="composer-help" className="mx-auto mt-2 max-w-[44rem] text-xs text-secondary">
          {loading ? 'Wait for this response before sending another message.' : historyStatus !== 'ready' ? 'Load conversation history before sending. You can draft your question now.' : 'Enter to send · Shift+Enter for a new line'}
        </p>
        <p className="mx-auto mt-2 max-w-[44rem] text-xs text-secondary">
          Educational only · Not financial advice · Verify with your advisor
        </p>
      </footer>
    </>
  )

  return (
    <AIWorkspaceShell
      panel={
        workspaceState ? (
          <div className="space-y-4">
            <TaskPlan
              title="Analysis plan"
              steps={buildTaskPlan(workspaceState)}
              duration="0:00"
              status={workspaceState.copilotStatus === 'complete' ? 'completed' : 'running'}
              onRun={() => { /* Plan is driven by the live stream; Run is a no-op in this milestone. */ }}
              onAddStep={() => { /* Placeholder for future manual plan editing. */ }}
            />
            <AgentActivityPanel
              state={workspaceState}
              expanded={panelExpanded}
              presentationStatus={transportError ? 'error' : undefined}
              onToggleExpand={() => setPanelExpanded((p) => !p)}
            />
          </div>
        ) : (
          <div className="flex h-full flex-col justify-center rounded-2xl border border-hairline bg-canvas p-6 shadow-sm">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-surface shadow-sm">
              <span aria-hidden="true" className="text-xl">🤖</span>
            </div>
            <div className="mt-4">
              <h2 className="font-editorial text-xl text-primary">
                {transportError ? 'Connection interrupted' : loading ? 'Awaiting activity' : 'Your AI team is standing by'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                {transportError ? 'No agent activity was received before the interruption.' : loading ? 'Only activity received from this request will appear here.' : 'Send a question to see observed activity and source evidence here.'}
              </p>
            </div>
          </div>
        )
      }
    >
      {chatThread}
    </AIWorkspaceShell>
  )
}
