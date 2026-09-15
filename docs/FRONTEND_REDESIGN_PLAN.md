# PF Copilot — frontend audit and redesign plan

> **Implementation verification update — 15 September 2026:** all nine active screens are accounted for. Final scoped regression fixes and automated verification are complete, with conditional manual/authenticated acceptance remaining. See [FRONTEND_REDESIGN_VERIFICATION.md](FRONTEND_REDESIGN_VERIFICATION.md) for the authoritative results: lint/type/build pass, 445 focused tests pass, 17 isolated Chromium checks pass, and separate broad-suite database blockers. Historical “not implemented / nothing executed” statements below describe the original planning audit, not the current application. The report explicitly records unverified portfolio browser data, manual accessibility/visual gaps, fixed rather than collapsible desktop rail, and deferred issues.

## 1. Goal and scope

Redesign the existing application as a refined, minimalist financial editorial workspace: warm paper surfaces, deep ink, restrained forest accents, readable typography, disciplined financial tables, and transparent evidence. Preserve every mounted flow, the existing technology stack, educational safeguards, and backend contracts.

**This deliverable is an audit and implementation plan, not an implementation.** No application code, backend, schema, prompts, dependencies, or tests were changed. No commands, browser sessions, or tests were run. Findings are source-derived; contrast, browser behavior, performance, and screenshots still require verification.

### Assumptions

- Supplied UI snippets are visual and interaction references, not authorization for new integrations or product features.
- Existing routes and destinations remain. A new authentication screen, multiple conversations, model selection, financial actions, and simulation UI are separate product work.
- Preserve automatic system color-scheme behavior. No manual theme switch currently exists; do not invent one as a prerequisite.
- Prefer dependency-free styling and installed icons. Do not copy demo libraries or scripted behavior.
- Preserve current form submission semantics. In particular, do not turn onboarding into an auto-advancing questionnaire or force all CAS uploads through manual review.
- Preserve dormant component interfaces without exposing them to users or connecting missing endpoints.
- Typography initially uses locally available font families; bundled fonts require licensed assets and explicit approval, not a network-font dependency.

## 2. Evidence and source of truth

Inspected repository guidance, manifest/configuration, root layout/styles, all nine application pages, all 21 shared components, relevant contracts and tests, and the standalone sandbox's entry, canvas, and chat surfaces. Sandbox renderer/support files were not comprehensively audited. The main application inventory below is complete for the inspected source.

Guidance: [CLAUDE.md](../CLAUDE.md), [README.md](../README.md), [authentication decision](AUTH_DECISION.md), and [pipeline security review](PIPELINE_SECURITY_REVIEW.md). No additional agent guidance file was found in the earlier search. Some documentation differs from source; use actual route and component behavior as authority.

### Stack and dependency boundaries

| Area | Current source / constraint |
| --- | --- |
| Framework | Next.js 16.2.6 App Router, React 19.2.6, TypeScript 6.0.3 in [package.json](../package.json). Preserve server/client boundaries. |
| Styling | Tailwind 4.3.0, CSS-first through [globals.css](../app/globals.css) and [postcss.config.js](../postcss.config.js). Do not assume legacy [tailwind.config.ts](../tailwind.config.ts) is the theme authority. |
| Icons/charts | Installed Lucide and Recharts. Mounted portfolio charts are custom SVG; Recharts appears in the dormant confidence component. No chart-library migration is required. |
| Fonts/theme/motion | No font loader, theme provider, or motion framework found. Partial dark variants currently follow system preference. Keep motion CSS-first. |
| Backend dependencies | Drizzle/PostgreSQL/pgvector, Supabase auth, Azure OpenAI, Qdrant, Upstash, Inngest, Tavily, PDF parsing and observability remain untouched. |
| Tests/runtime | Node 22 in [.nvmrc](../.nvmrc); Vitest, Testing Library, happy-dom, Playwright. Preserve lockfile and installed versions. |
| Reference-only imports | Glimm, Liveline, central-icons, iconoir and the snippets' local atom/menu/shimmer primitives are not established dependencies. Do not add them. |

## 3. Complete screen inventory and preservation requirements

| Route and source | Current behavior and dependencies | Preserve / redesign |
| --- | --- | --- |
| Home — [app/page.tsx](../app/page.tsx) | Education disclaimer and onboarding CTA under global navigation. | Preserve CTA and disclaimer. Replace oversized fixed padding with a compact editorial introduction and clear next action; no fabricated financial summary. |
| Onboarding — [app/onboarding/page.tsx](../app/onboarding/page.tsx) | Profile prefill from /api/me; five questions; submit to /api/onboarding; renders inflation result. | Preserve age 18–100, city tiers, rent/own, dependents, medical choices and exact mappings. Own means rent zero; prefer-not means false in the existing payload. Label inputs, explain optionality without changing semantics, distinguish prefill failure, retain explicit submit. |
| Portfolio — [app/portfolio/page.tsx](../app/portfolio/page.tsx) | Async server page; authenticated queries, holdings/factsheets, inflation, real returns, snapshots/XIRR, allocation, concentration, latest insight, compact agent workspace. | Preserve all values, confidence, freshness, coverage, exclusions, reference bands and disclaimers. Put heading and portfolio identity before agent activity. Keep server calculations and no render-time LLM. Empty mutual-fund holdings currently return early. |
| CAS upload — [app/portfolio/upload/page.tsx](../app/portfolio/upload/page.tsx) | Existing holdings from /api/portfolio/holdings; PDF ≤10MB to /api/cas/review-session. Low confidence navigates to review; high/medium auto-confirm through /api/cas/confirm. | Preserve branching, count, unmatched schemes and refresh. Accessible file control, explicit request states, recoverable failures, scrollable table. Do not add auto-confirm to low confidence or force review for all files. |
| CAS review — [app/portfolio/review/page.tsx](../app/portfolio/review/page.tsx) | Query carries extraction, confidence, unmatched data, thumbnails and hash. Editable scheme/folio/units/NAV/value; totals and math warnings; confirm then delayed portfolio redirect; cancel to upload. | Preserve all fields, source/date/hash, thumbnails, confidence, totals, validation and destinations. No ISIN editor exists despite documentation wording. Keep edited draft after save failure; use explicit confirmation, never auto-advance. |
| Equity — [app/portfolio/equity/page.tsx](../app/portfolio/equity/page.tsx) | Existing equity holdings from /api/portfolio/equity; PDF ≤10MB to /api/demat/ingest; shows count/cache/error and reloads. | Preserve company/ISIN/quantity/price/value/date, mutual-fund backlink and educational disclaimer. Same accessible upload and table system as CAS. |
| Chat — [app/chat/page.tsx](../app/chat/page.tsx) | History from /api/chat; request to /api/chat/stream; final answer/citations plus agent events. EN and Hindi-English controls, auto-detection, textarea, audit/profile links. | Preserve multiline input, Enter send/Shift+Enter newline, language behavior, citations and stale-source warning. Maintain final workspace fallback precedence and real streaming statuses. Keep full-size conversation, not the reference's fixed-width demo. |
| Chat audit — [app/chat/audit/page.tsx](../app/chat/audit/page.tsx) | /api/chat/audit, 25-row paging, user/assistant messages, timestamps, model/request metadata, refusal reasons, expandable traces and cached chunk text. | Preserve provenance and pagination. Accessible disclosures, readable long identifiers, separate citation loading/error/retry states; do not rewrite audited messages. |
| Safety audit — [app/chat/audit/safety/page.tsx](../app/chat/audit/safety/page.tsx) | /api/chat/audit/safety, up to 100 own unreviewed flags, labels/scores/reasoning; loading/error/empty. | Preserve read-only user-scoped behavior. Not an admin screen. No moderation actions, broader access, or invented pagination. Add discoverability from audit without implying admin permissions. |

### Shared layout and navigation

[app/layout.tsx](../app/layout.tsx) currently supplies the global navigation and otherwise minimal document structure. [components/nav-bar.tsx](../components/nav-bar.tsx) links home through the brand plus Onboarding, Portfolio, Upload CAS and Chat. Portfolio and Upload CAS can both appear active because of overlapping prefix matching. There is no current manual theme setting. No route-level loading, error or not-found surfaces were found in the inspected application.

## 4. Complete shared-component inventory

### Mounted/core: 15

| Component | Existing responsibilities / required treatment |
| --- | --- |
| [nav-bar.tsx](../components/nav-bar.tsx) | Actual route navigation. Preserve links; longest-specific-route selection, current-page semantics and mobile access. |
| [activity-feed.tsx](../components/activity-feed.tsx) | Timestamped events/evidence and polite announcements. Preserve chronology, respect user scroll position, avoid duplicate live regions. |
| [agent-activity-panel.tsx](../components/agent-activity-panel.tsx) | Six agents and Copilot status; compact mode suppresses activity feed. Preserve both modes. |
| [agent-avatar.tsx](../components/agent-avatar.tsx) | Initials/identity for each agent. Reduce rainbow styling; identity must remain textual. |
| [agent-card.tsx](../components/agent-card.tsx) | Status, current task, progress, evidence, next step and expansion. Closed content must not retain focusable descendants. |
| [ai-workspace-shell.tsx](../components/ai-workspace-shell.tsx) | Chat and analysis layout. Replace fixed-height assumptions, duplicate panel rendering and always-visible mobile sheet with one accessible responsive panel. |
| [copilot-status.tsx](../components/copilot-status.tsx) | Analysing/researching/cross-checking/synthesizing/complete states. Preserve names and accessible labels; no synthetic progress. |
| [evidence-chip.tsx](../components/evidence-chip.tsx) | Evidence labels/values/links with secure new-tab behavior. Make full values accessible beyond hover-only titles. |
| [disclaimer-banner.tsx](../components/disclaimer-banner.tsx) | Education boundary. Quieter presentation, not lower readability or removal. |
| [inflation-result.tsx](../components/inflation-result.tsx) | Personal inflation/confidence and sleeve weights/rates/contributions. Preserve complete table. Continue currently returns home. |
| [portfolio-allocation-chart.tsx](../components/portfolio-allocation-chart.tsx) | SVG donut, bucket weights/values and total. Preserve categories; full-circle edge case, accessible description and readable legend. |
| [portfolio-concentration.tsx](../components/portfolio-concentration.tsx) | Holding concentration names/values/weights. Preserve complete names and figures, improve table semantics. |
| [portfolio-table.tsx](../components/portfolio-table.tsx) | Per-holding nominal/real returns, values, dates and summary. Preserve nulls and units; avoid judgmental visual scoring. |
| [portfolio-timeline-chart.tsx](../components/portfolio-timeline-chart.tsx) | Snapshot-value SVG chart. Guard zero/equal-date domains, thin date ticks and supply exact-value textual alternative. |
| [real-vs-nominal.tsx](../components/real-vs-nominal.tsx) | Return comparison, coverage and excluded holdings. Replace decorative gradient and misleading subtraction-like layout; preserve Fisher calculation explanation. |

Chat also contains internal citation, message and typing-indicator presentation in [app/chat/page.tsx](../app/chat/page.tsx); these are part of the audit, not additional shared files.

### Dormant/unmounted: 6

| Component | Contract and exposure boundary |
| --- | --- |
| [audit-table.tsx](../components/audit-table.tsx) | Expects /api/audit and logs envelope; implementation not found. Preserve interface; do not mount or fabricate logs. |
| [confidence-trajectory.tsx](../components/confidence-trajectory.tsx) | Expects /api/pipeline/[runId]/trajectory; route not found. Recharts cycle/confidence/fault/outcome presentation remains dormant. |
| [comparison-report.tsx](../components/comparison-report.tsx) | Prop-driven overlap/returns/cost/tax/friction report. Recommended/add/exit/alpha wording conflicts with education-only positioning. Review copy separately; do not turn it into actionable advice. |
| [drift-report.tsx](../components/drift-report.tsx) | Position changes, SIP detection and allocation drift. Preserve data/interface; neutralize prescriptive rebalancing/urgency copy before any future exposure. |
| [sip-tracker.tsx](../components/sip-tracker.tsx) | Target/detected contributions, score, shortfall, projections and alerts. Preserve data/interface; remove guaranteed-goal and action-step framing from presentation. |
| [goal-hypothesis-card.tsx](../components/goal-hypothesis-card.tsx) | Hypothesis assumptions, inline edits, corrections and confirmation callback. Preserve callback and edit semantics. Hard-dark styling/undefined palette values need normalization; no new portfolio-building workflow. |

### Separate sandbox

[sandbox/office-viz/README.md](../sandbox/office-viz/README.md) explicitly describes a separate React/Vite pixel-office experiment and says not to merge into main. [OfficeCanvas.jsx](../sandbox/office-viz/src/canvas/OfficeCanvas.jsx) supplies live/playback/idle modes, replay and speed controls; [ChatOverlay.jsx](../sandbox/office-viz/src/chat/ChatOverlay.jsx) supplies a floating demo conversation. Its event endpoint is absent in the main application and its response expectations differ. It is not a tenth production route, not part of redesign implementation, and not a source of production financial data. Keep its files untouched.

## 5. Priority findings and risks

### Highest priority: interaction and trust

1. **Mobile chat obstruction:** the fixed bottom analysis sheet is always rendered, may cover the composer, lacks a proper close/focus lifecycle and duplicates desktop content. Fixed viewport subtraction assumes navigation never wraps. Source: [ai-workspace-shell.tsx](../components/ai-workspace-shell.tsx).
2. **Mixed themes:** partial system-dark variants produce dark islands on hard-coded white screens. Root styling lacks semantic color and typography foundations. Sources: [globals.css](../app/globals.css), [layout.tsx](../app/layout.tsx), workspace/report components.
3. **Keyboard/form gaps:** hidden file inputs inside non-focusable labels, placeholder-only fields, unlabeled review cells, missing pressed/expanded/current semantics and focusable collapsed content. These require more than palette changes.
4. **Financial readability:** clipped upload/review tables, tiny metadata/chart labels, overly large KPI numerals, bright category/status colors and inconsistent spacing obscure precision and coverage.
5. **Misleading failures:** history/holdings/prefill failures can resemble empty results; chat failures can look like completed analysis; failed review confirmation loses the ready draft. Error state must not imply successful work.

### Explicit boundaries and pre-existing defects

- **Authentication dependency:** portfolio redirects unauthenticated users to /login, but no matching screen was found. Do not silently build auth or change ownership checks. The unauthenticated journey needs an owner-approved destination before its verification can pass.
- **Sensitive review transport:** extraction/thumbnails/hash in a query string can expose data through history/logs and exceed URL limits. Replacing it requires a separately approved transport/security design. Do not move PDF bytes into browser persistence as a cosmetic fix. Use synthetic data in screenshots.
- **Dormant endpoint gaps:** the audit and trajectory components cannot be promoted into navigation without backend work. The existing API-driven pipeline test does not establish a mounted pipeline interface.
- **Safety scope:** source at [safety route](../app/api/chat/audit/safety/route.ts) filters by authenticated user. Admin-TODO copy is not an implemented admin permission.
- **Chart robustness:** equal dates/all-zero domains and a single 100% donut segment need narrow rendering tests; do not change financial aggregation to fix geometry.
- **No-advice drift:** dormant reports contain prescriptive copy. Relabeling a button alone cannot make prescriptive generated content safe; keep those surfaces unmounted pending contract review.
- **Testing drift:** CAS happy-path expectations differ from the review screen's saved state and redirect; some chat assertions depend on CSS classes rather than behavior. Record baseline problems separately from redesign regressions.

## 6. Visual system: The Financial Fieldbook

A calm research desk rather than a trading terminal or animated agent demo. The distinctive treatment is a serif editorial heading paired with exact, tabular financial figures, a warm ruled-paper structure, and a narrow forest navigation marker. Evidence reads like a source note, not a decorative badge cloud.

### Proposed semantic palette

These are starting tokens, not measured contrast certifications. Validate every foreground/background pair before acceptance.

| Role | Light | System dark | Use |
| --- | --- | --- | --- |
| Canvas | #F5F3EE | #141A18 | Page background |
| Surface | #FFFEFA | #1C2420 | Forms, tables, conversation |
| Subtle surface | #ECEFE8 | #26312B | Hover, grouped metadata |
| Primary ink | #202B25 | #EEF1E9 | Body text and figures |
| Secondary ink | #536158 | #B6C0B7 | Explanations and dates |
| Hairline | #D7DED4 | #3D4B42 | Nonessential dividers only |
| Control border | #78867B | #829387 | Input boundaries where required for recognition |
| Forest action | #245B45 | #A5D5B6 | Primary actions and focus; use dark ink on dark-theme filled actions |
| Warning ink | #805018 | #E4BC7B | Staleness, limited coverage, caution |
| Error ink | #A33335 | #F0A5A3 | Failed requests/invalid fields, always with text |

- Map semantic roles in [globals.css](../app/globals.css), including all state surfaces, rather than scattering raw palette values across components.
- Use forest sparingly: the active route marker, primary action, key chart series. No gradients, glow, shader backgrounds, rainbow agents or decorative animated charts.
- Financial sign is not advice. Positive/negative values retain signed numbers and neutral descriptive language; do not classify a fund as good/bad through color.
- Allocation may need multiple muted hues; pair each with full labels, values and stable ordering. Do not collapse distinct categories into indistinguishable green segments.
- System-dark must cover the complete screen, dialogs, inputs, tables, citations and charts. No manual-toggle dependency or new theme library.

### Typography and numeric discipline

- Editorial headings: locally available Charter, then Bitstream Charter, then Georgia, with a serif fallback. Restrict this voice to headings and a few summary statements.
- UI/body: locally available Optima, then Candara, then Segoe UI, with sans-serif fallback. Validate Windows/Linux fallback metrics; this avoids a remote font request, not all platform variation.
- Technical metadata: locally available SFMono-Regular, then Consolas, then Liberation Mono. Do not make entire paragraphs monospace.
- If cross-platform branded typography becomes mandatory, approve licensed bundled fonts separately. Do not block this plan on downloads.
- Body 16px with 1.5–1.65 line height; dense table text 14px; supporting metadata normally at least 12–13px. Never use the references' tiny labels for critical values.
- Page headings 30–40px fluidly; section headings 20–24px; KPI figures 28–40px rather than dominating the page.
- Right-align numeric table columns; tabular figures; preserve en-IN grouping, rupee units, existing precision, percentage signs and dates. Missing data stays “—” with a plain-language explanation, never zero.
- Retain Devanagari fallback and test mixed-script line height, wrapping and composition.

### Spacing, surfaces and layout

- Use a 4px-derived scale: 4, 8, 12, 16, 24, 32, 48, 64. Page gutters: 16px mobile, 24px tablet, 32px desktop.
- Forms max 640px; chat prose approximately 65–75 characters; portfolio/review work area max 1200–1280px excluding navigation. Avoid forcing wide audit/review data into a narrow marketing column.
- Radius 8px controls, 12px cards, 16px drawer/dialog. Thin borders are primary structure; minimal shadow only for overlays.
- Use section rules and whitespace instead of nesting every fact inside a card. Page identity and date come first, followed by summary, evidence and details.
- Touch controls target 44px; dense desktop controls must still meet accessible target-size requirements. At 320px width and 200% zoom, only genuinely tabular regions may scroll horizontally.

### Navigation and responsive behavior

- Desktop at 1280px and above: collapsible route rail, 224px expanded / 64px collapsed. Brand/home, Onboarding, Portfolio, Upload CAS and Chat retain current destinations. Equity remains discoverable within portfolio; audit within chat; safety within audit.
- Tablet 768–1279px: compact top bar and explicit navigation drawer. Chat analysis opens on demand, not a permanent 384px panel alongside a constrained conversation.
- Mobile below 768px: same navigation drawer, single-column content, reachable composer and explicit Analysis trigger. Analysis is closed by default; never an always-on bottom overlay.
- Desktop chat analysis can be a 320–360px collapsible side panel when sufficient width remains. Smaller screens use one modal drawer with close, Escape, focus containment and restoration. Do not mount duplicated agent/live-region trees.
- Use dynamic viewport height and safe-area spacing, with layout sizing based on actual header placement rather than subtracting a guessed navigation height.
- Closed navigation/analysis/evidence content must be hidden from focus and accessibility trees. Provide a skip link and one primary content landmark.
- Longest matching route wins active styling. Collapsed navigation keeps accessible names and focus-visible labels. No fake workspaces, recent-chat lists, invites, upgrades, settings or sign-out actions.

## 7. Reference adaptation decisions

| Supplied reference | Adopt | Exclude / defer |
| --- | --- | --- |
| Pixel-grid loading | Small restrained indicator and optional elapsed time for a real pending request; static equivalent under reduced motion. | Meme video, network assets, simulated stages, arbitrary percentages and timer-driven success. Do not announce timer ticks. |
| Thinking/trace | Expandable event timeline, source chips, connector rules, explicit completed/error states. | Hidden chain-of-thought, fabricated reasoning, fake coding/search operations or placeholder sources. Label it Activity or Sources, not private reasoning. |
| Streaming text | Readable assistant prose, citation placement and calm arrival of the final answer. | Fake word-by-word streaming. Existing SSE provides events and a final answer, not token deltas. No inert retry/feedback/copy actions. |
| Approval card | Clear choices, progress context only when factual, accessible selected states and explicit CAS confirmation. | Auto-submit, automatic radio advance, skipping required fields, new approval workflow or changed onboarding payload. |
| Tabbed chat | Quiet conversation surface, understated user bubbles, composer separation. | Fixed 288px width, scripted replies, dummy actions or tabs without distinct supported content. |
| Prompt bar | Auto-growing multiline entry, strong send affordance, keyboard behavior and actual language controls. | Model picker, dictation, external source attachments, slash tools and shader effects. Existing CAS upload is not chat attachment support. |
| Recommendation card | Factual insight/evidence presentation and accurately labeled confidence if provided by source data. | Financial recommendations, acceptance/trade actions, fake confidence meters, unsupported alternatives. Confidence in extraction is not confidence in future returns. |
| Sidebar | Restrained rail, clear active row and accessible collapse. | Multi-workspace and multichat management, invite, upgrade and nonfunctional menus. |
| Command search | Useful empty-state and focus styling principles. | Global search or command palette. Current route count does not justify adding a new search feature to this redesign. |
| Insight cards | Calm numeric hierarchy, chart/date pairing and legible source notes. | Liveline, mock live ticks, interpolated financial observations, dollar formatting, synthetic multi-insight pagination or inert prompt pills. Existing source supplies the latest insight. |
| Selection actions | Visual lesson of a small contextual toolbar only. | Rewrite/edit of audited assistant text, fake selection, timed rewrites, keep/discard workflow. Requires separately approved product semantics. |

## 8. Interaction and state specifications

### Shared states

- Hover: subtle surface or underline, never the only indicator of an action.
- Focus: visible high-contrast ring with offset; never remove without an equivalent. Test light/dark and forced-colors environments.
- Loading: label the actual pending operation; preserve layout where possible, mark the affected region busy, and avoid blocking unrelated sections.
- Empty: distinguish no data from unavailable data; describe the existing action that supplies it. Do not show fabricated demonstration balances.
- Error: inline human-readable failure, retained input where safe, supported recovery. Do not automatically retry financial confirmation writes without idempotency guarantees.
- Success: announce concise completion without moving focus unexpectedly. Preserve existing navigation unless a change is explicitly approved.
- Disabled: explain prerequisites rather than using low contrast alone. Hide unsupported controls instead of presenting attractive inert buttons.
- Motion: 120–180ms hover/disclosure transitions; no autoplay carousels, shader animation, bounce or looping answer reveals. Reduced-motion mode removes positional animation and smooth scrolling.

### Upload and review

Clearly separate choosing, processing, confirming, success and failure using actual local request state. Preserve PDF type/10MB checks. Associate every review field with row identity and column label; associate validation text with affected controls. Keep full draft available after failed confirmation, preserving source/date/hash. Prevent concurrent submissions, but do not invent server cancellation or progress percentages. Use a wide, labeled scroll region for review data and stack thumbnail preview below on small screens. Announce computed/reported mismatches without relying on red backgrounds.

### Chat and agent activity

Preserve backend workspace precedence: supplied workspace, then existing trace mapping, then no-trace completion fallback. See [SSE client](../lib/sse-client.ts) and [event contracts](../lib/contracts/agent-events.ts). During the request, display only observed activity or clearly labeled pending tasks. A transport error is a transport error, not a successful analysis completion.

Add composition-safe keyboard handling and unmount cleanup through the existing stream close callback. Do not change SSE framing or backend events. Preserve the failed user's text for recovery without silently duplicating a possibly persisted request. No automatic resend; ambiguous partial failures must be explained.

Scroll new content into view only when the user is already near the end; otherwise expose a new-content affordance. Keep the composer usable with the virtual keyboard. Announce concise agent/status changes once, not full histories or duplicate mobile/desktop messages. Language controls expose selected state; the textarea has a persistent accessible label. Citation metadata and seven-day freshness warning remain available.

### Financial charts and tables

Preserve exact source observations, dates, categories and nulls. No smoothing that implies new data. Each chart needs a meaningful title/description plus visible or expandable exact-value table. Distinguish insufficient history from a flat series. A single 100% allocation bucket must render correctly. If future point inspection is introduced, provide keyboard and touch equivalents; hover-only scrubbing is not required by this plan.

Add table captions, column/row headers where appropriate, readable full names and numeric alignment. Retain full precision required by the existing surface, particularly NAV/units. The return explanation must reflect the Fisher relationship, not nominal return minus inflation as an exact equality.

## 9. Non-negotiable preservation checklist

- Education-only copy and no-advice restrictions in [no-advice contract](../lib/contracts/no-advice.ts). No buy/sell instructions, predicted returns or fund rankings disguised as visual recommendations.
- Strict-RAG numeric citations and refusal when ungrounded; source metadata and audit provenance are not optional decoration.
- CAS all-or-nothing validation in [CAS contract](../lib/contracts/cas-validation.ts): finite positive units/NAV, nonnegative value, valid nonfuture date, ±₹0.50 row reconciliation, ±1% reported total and no empty holdings. Backend remains authority.
- Uploaded PDF bytes remain memory-only. Do not add browser persistence, telemetry payloads or screenshots containing real statements.
- Authentication, ownership and RLS unchanged. Do not weaken checks to render fixtures.
- Fisher real return remains (1 + nominal) / (1 + inflation) − 1. Missing returns remain null. Coverage denominator includes all portfolio value, not only covered holdings.
- Preserve values, confidence, source freshness, reference bands, exclusions, XIRR distinctions, timeline dates and Indian units.
- Pipeline stays private/background and never blocks chat or portfolio. Do not expose dormant simulation features as part of navigation styling.

## 10. Ordered implementation batches

Each numbered batch is a bounded future Code-mode session. Execute in order; record baseline failures before changes. Existing files remain at their paths. New file paths below are proposed, not created by this audit. Keep each batch independently reviewable and avoid unrelated cleanup.

1. **Lock regression contracts and fixtures.** Touch [agent-panel.test.tsx](../tests/unit/agent-panel.test.tsx), [chat-page-workspace.test.tsx](../tests/unit/chat-page-workspace.test.tsx), [portfolio-page-workspace.test.tsx](../tests/unit/portfolio-page-workspace.test.tsx), [happy-path.spec.ts](../tests/e2e/happy-path.spec.ts). Add synthetic edge states and document stale CAS assertions without weakening upload/confirmation behavior. Gate: baseline behavior and known failures are distinguishable. **External dependency:** DB-backed E2E setup.

2. **Establish semantic styles and basic presentation primitives.** Touch [globals.css](../app/globals.css); add [page-header.tsx](../components/ui/page-header.tsx), [status-message.tsx](../components/ui/status-message.tsx), [loading-indicator.tsx](../components/ui/loading-indicator.tsx), [ui-primitives.test.tsx](../tests/unit/ui-primitives.test.tsx). Define complete light/dark tokens, typography, spacing, focus and reduced motion. Keep native controls; no generic design-system package or font downloads. Gate: contrast and state examples validated before page migration.

3. **Build responsive global navigation and home.** Touch [layout.tsx](../app/layout.tsx), [nav-bar.tsx](../components/nav-bar.tsx), [home page](../app/page.tsx), [disclaimer-banner.tsx](../components/disclaimer-banner.tsx); add [navigation-drawer.tsx](../components/ui/navigation-drawer.tsx), [nav-bar.test.tsx](../tests/unit/nav-bar.test.tsx). Establish rail/topbar, skip link, active-route semantics and accessible drawer. Gate: all existing destinations reachable at narrow widths; no fake controls or nested primary landmarks.

4. **Migrate onboarding and inflation result.** Touch [onboarding page](../app/onboarding/page.tsx), [inflation-result.tsx](../components/inflation-result.tsx); add [onboarding-page.test.tsx](../tests/unit/onboarding-page.test.tsx). Preserve payload/prefill/conditional rent and home destination, add labels and explicit prefill/save failures. Gate: all five answers and complete breakdown survive, including prefer-not and owned-home mappings.

5. **Unify CAS and equity upload presentation.** Touch [CAS upload page](../app/portfolio/upload/page.tsx), [equity page](../app/portfolio/equity/page.tsx); add [statement-upload-control.tsx](../components/ui/statement-upload-control.tsx), [statement-upload.test.tsx](../tests/unit/statement-upload.test.tsx). Share only file-selection presentation, not endpoint-specific orchestration. Gate: keyboard selection, PDF limit, low versus medium/high confidence branching, count/cache/unmatched details and distinct load/error/empty states preserved. **Risk:** accidental ingestion behavior changes.

6. **Make CAS review responsive and recoverable.** Touch [review page](../app/portfolio/review/page.tsx); add [portfolio-review-page.test.tsx](../tests/unit/portfolio-review-page.test.tsx). Separate retained draft from save status, label editable cells, improve totals/preview/confirmation and invalid-query recovery. Gate: failed confirmation keeps edits; all validations and payload fields remain; existing cancel and success destinations hold. **Risk:** sensitive query transport remains an explicitly deferred issue, not silently replaced.

7. **Restructure portfolio hierarchy and return tables.** Touch [portfolio page](../app/portfolio/page.tsx), [real-vs-nominal.tsx](../components/real-vs-nominal.tsx), [portfolio-table.tsx](../components/portfolio-table.tsx), [portfolio-concentration.tsx](../components/portfolio-concentration.tsx), [portfolio-page-workspace.test.tsx](../tests/unit/portfolio-page-workspace.test.tsx); add [portfolio-presentation.test.tsx](../tests/unit/portfolio-presentation.test.tsx). Heading → overview/returns → factual insight → history/allocation → holdings; retain compact workspace in a secondary section. Make equity discoverable even from the empty portfolio state. Gate: server queries/calculations untouched and every previous datum/action still available. **Risk:** financial omissions during layout moves.

8. **Harden and restyle existing charts.** Touch [portfolio-timeline-chart.tsx](../components/portfolio-timeline-chart.tsx), [portfolio-allocation-chart.tsx](../components/portfolio-allocation-chart.tsx); add [portfolio-charts.test.tsx](../tests/unit/portfolio-charts.test.tsx). Fix geometry edge cases, tokenized palette, date density, accessible descriptions and exact-value alternatives. Gate: empty/single/all-zero/equal-date/full-circle cases render without invented values. No chart dependency changes.

9. **Replace chat workspace layout mechanics.** Touch [ai-workspace-shell.tsx](../components/ai-workspace-shell.tsx), [chat page](../app/chat/page.tsx); add [ai-workspace-shell.test.tsx](../tests/unit/ai-workspace-shell.test.tsx). Single mounted panel, desktop collapse, smaller-screen modal, viewport-safe composer and one primary landmark. Gate: Escape/focus restoration, hidden content unfocusable, no duplicate announcements, no mobile obstruction. Keep message and stream semantics unchanged in this batch.

10. **Refine chat, real-event activity and request recovery.** Touch [chat page](../app/chat/page.tsx), [chat-page-workspace.test.tsx](../tests/unit/chat-page-workspace.test.tsx); add [chat-interactions.test.tsx](../tests/unit/chat-interactions.test.tsx). Apply composer/message styles, explicit history/transport failures, retained recovery text, composition guard, existing stream cleanup and scroll/reduced-motion rules. Gate: all workspace fallback paths, language behavior, final citations and refusal handling pass. **Risk:** SSE lifecycle and duplicate-send behavior; no protocol or backend edits.

11. **Unify agent/evidence presentation.** Touch [activity-feed.tsx](../components/activity-feed.tsx), [agent-activity-panel.tsx](../components/agent-activity-panel.tsx), [agent-avatar.tsx](../components/agent-avatar.tsx), [agent-card.tsx](../components/agent-card.tsx), [copilot-status.tsx](../components/copilot-status.tsx), [evidence-chip.tsx](../components/evidence-chip.tsx), [agent-panel.test.tsx](../tests/unit/agent-panel.test.tsx). Apply restrained identity/status tokens and observed-event trace treatment, accessible disclosures, evidence and one announcement stream. Gate: all six agents, status labels, progress/evidence/next step and compact-mode omission preserved.

12. **Migrate audit surfaces and error handling.** Touch [chat audit page](../app/chat/audit/page.tsx), [safety audit page](../app/chat/audit/safety/page.tsx); add [chat-audit-pages.test.tsx](../tests/unit/chat-audit-pages.test.tsx). Accessible traces, citation errors/retry, metadata wrapping, pagination feedback and safety link. Gate: user-scoped read-only access, 25-row paging, current safety limit and complete provenance unchanged. No admin controls.

13. **Normalize dormant presentation without enabling features.** Touch only [audit-table.tsx](../components/audit-table.tsx), [confidence-trajectory.tsx](../components/confidence-trajectory.tsx), [comparison-report.tsx](../components/comparison-report.tsx), [drift-report.tsx](../components/drift-report.tsx), [sip-tracker.tsx](../components/sip-tracker.tsx), [goal-hypothesis-card.tsx](../components/goal-hypothesis-card.tsx); add [dormant-reports.test.tsx](../tests/unit/dormant-reports.test.tsx). Preserve interfaces, standardize tokens/labels and neutral educational copy with mocked props/requests. Gate: no new consumers, endpoints or routes; confirmation/edit callbacks preserved. **Dependency:** educational-copy review before future exposure; incomplete APIs remain separately tracked.

14. **Add bounded route-level recovery.** Add [portfolio loading](../app/portfolio/loading.tsx), [portfolio error](../app/portfolio/error.tsx), [chat loading](../app/chat/loading.tsx), [chat error](../app/chat/error.tsx), [route-recovery.test.tsx](../tests/unit/route-recovery.test.tsx). Reuse status presentation and framework recovery; do not leak technical error details or retry writes automatically. These boundaries supplement, not replace, client request-state handling. Gate: transient route failure has a usable recovery path and no auth bypass. No new destination routes or global not-found overhaul.

15. **Verify cross-route accessibility and responsive parity.** Touch [playwright.config.ts](../playwright.config.ts), [happy-path.spec.ts](../tests/e2e/happy-path.spec.ts), [chat-stream.spec.ts](../tests/e2e/chat-stream.spec.ts), [chat-safety.spec.ts](../tests/e2e/chat-safety.spec.ts); add [frontend-responsive.spec.ts](../tests/e2e/frontend-responsive.spec.ts), [frontend-accessibility.spec.ts](../tests/e2e/frontend-accessibility.spec.ts). Update [this plan](FRONTEND_REDESIGN_PLAN.md) with observed results and unresolved baseline defects. Gate: screen/state matrix below passes, financial and safety contracts remain intact, no new runtime dependency. Keep fixes assigned to their owning batches rather than using this session for a broad rewrite.

### Suggested file structure changes

Only add the small shared presentation files under the proposed [components/ui directory](../components/ui), the route boundary files and named tests listed above. Keep all existing route and component paths. Do not create a replacement application, generic UI-kit subsystem, new state-management layer, global search module or simulation route. Keep the standalone sandbox untouched. Proposed links may not resolve until their implementation batch creates the files.

## 11. Verification strategy and environment constraints

### Existing test contracts

- [agent-panel.test.tsx](../tests/unit/agent-panel.test.tsx): six agent identities, status accessible labels, expansion, evidence, next step and compact activity omission.
- [chat-page-workspace.test.tsx](../tests/unit/chat-page-workspace.test.tsx): backend workspace preference, local trace fallback, no-trace completion and mapping parity.
- [portfolio-page-workspace.test.tsx](../tests/unit/portfolio-page-workspace.test.tsx): compact workspace remains available with and without an insight.
- [review-session.test.ts](../tests/unit/review-session.test.ts), [sse-client.test.ts](../tests/unit/sse-client.test.ts), [real-returns.test.ts](../tests/unit/real-returns.test.ts) and relevant integration tests remain regression guards; no financial or transport contract changes are planned.
- [happy-path.spec.ts](../tests/e2e/happy-path.spec.ts): onboarding → CAS → returns → chat, second-upload insight refresh and no-advice behavior. Existing manual-review expectation says holdings imported while the current review says Holdings saved and redirects. Resolve the assertion deliberately, preserving the flow.
- [chat-stream.spec.ts](../tests/e2e/chat-stream.spec.ts) and [chat-safety.spec.ts](../tests/e2e/chat-safety.spec.ts): actual agent events, final responses and refusal behavior.
- [pipeline-happy-path.spec.ts](../tests/e2e/pipeline-happy-path.spec.ts) starts the pipeline through APIs after onboarding, not through a mounted pipeline UI. Its polling budget also exceeds the configured test timeout; track separately.

Preserve existing test hooks for agent cards/evidence/next steps/activity, portfolio workspace, insight and freshness, or migrate them deliberately in the same batch. The mobile-sheet hook may migrate to a real drawer, but the test must assert closed-by-default behavior and unobstructed composer rather than merely finding a hidden element. Replace fragile styling-class selectors with role/name or stable behavior hooks. Keep Send, language, citations and input semantics covered; do not delete assertions to accommodate a layout.

### Screen and state matrix

| Surface | Required cases |
| --- | --- |
| Global | All nine routes; navigation expanded/collapsed; active nested route; keyboard drawer; light/dark; no duplicate landmarks or hidden focus targets. |
| Onboarding | Existing/no profile, prefill failure, rent/own, prefer-not, invalid age, pending/error/success, full result breakdown. |
| Upload/equity | Empty/populated holdings, fetch failure, wrong type, over limit, pending/failure/success; CAS low versus medium/high confidence; unmatched schemes; equity cache status. |
| Review | Missing/invalid query, editable draft, row math warning, totals mismatch, thumbnails absent/present, failure retaining edits, duplicate-submit prevention, cancel/success redirect. |
| Portfolio | No holdings, no insight, stale factsheet, low confidence, partial/no return coverage, missing categories, full values/dates/exclusions, large names/numbers and equity navigation. |
| Charts | No points, one point, identical dates, zero values, sparse observations, single 100% bucket, many categories and textual exact-value access. |
| Chat | History loading/error/empty, EN/Hindi-English, composition input, multiline, pending events, final answer/refusal, citations/staleness, transport interruption, unmount, scroll-away and mobile keyboard. |
| Audit | Loading/error/empty, multiple pages, long identifiers, trace open/closed, chunk loading/failure/retry, safety flags and no administrative actions. |
| Dormant | Isolated fixtures only; presentational states, callbacks and neutral wording. No route-level promotion. |

Test representative widths of 320, 375/390, 768, 1024 and 1440px, portrait/landscape where useful, and 200% zoom. Check system light/dark, reduced motion, keyboard-only operation, touch sizing, screen-reader announcements, Devanagari and forced colors. Verify body text contrast of at least 4.5:1 and large text/nontext control indicators against their applicable 3:1 criteria. These targets are not current measured results.

Use synthetic deterministic holdings, timestamps and messages for screenshots. Freeze animated indicators in visual fixtures and avoid live market/model data. Browser/manual checks are still needed for screen readers, mobile virtual keyboards, viewport units and chart readability; DOM tests alone are insufficient. Existing dependencies support semantic/keyboard checks; do not add an accessibility package without approval or claim automated tests establish complete WCAG compliance.

### Environment and execution boundaries

- **Nothing was executed during this audit.** Later implementation requires separate authorization for commands, servers and tests.
- [playwright.config.ts](../playwright.config.ts) currently targets Desktop Chrome, en-IN locale and Asia/Kolkata timezone, one worker and no retries. Mobile/tablet/theme coverage is proposed, not already present.
- [global-setup.ts](../tests/e2e/global-setup.ts) inserts a deterministic user into a real database and writes authenticated storage state. Use a disposable authorized database and synthetic data, not production.
- Browser setup loads local environment configuration. Never print or copy secrets into the plan, fixtures or screenshots. Supabase production auth and the explicitly gated legacy local user are different paths; no auth weakening for visual testing.
- The Playwright web server starts development mode with mocked LLM and legacy-user flags, but reusing an already running server may reuse different flags. Confirm server provenance before interpreting results.
- [vitest.config.ts](../vitest.config.ts) includes unit and integration tests despite a stale exclusion comment. Integration execution may require services. [unit setup](../tests/unit/setup.ts) supplies limited setup and a fallback database URL, not comprehensive API mocking.
- Existing coverage thresholds apply to library code, not frontend completeness: 70% lines/statements and 60% branches/functions. Passing library coverage is not evidence of UI parity.
- Component-test contention is documented for agent-panel and chat-workspace suites; run them in isolation when diagnosing a failure rather than assuming the redesign caused every timeout.
- Real ingestion/evaluation may depend on PostgreSQL/pgvector, Azure or explicit mocks, factsheet data and PDF tooling. Keep service-dependent verification separately reported from deterministic component checks. Documentation differs on PostgreSQL minimum version; use repository/deployment requirements for the test environment rather than assuming equivalence.
- Later checks should include installed lint/type/build tooling, focused component tests, relevant financial/SSE regressions and approved browser journeys. Read current scripts before execution.
- **Do not use the deployment build as a harmless visual check:** [package.json](../package.json:15) runs database migrations before that build. No migrations, database push, ingestion jobs, scheduler operations or production deployment belong in the redesign verification scope.
- Avoid new font/network dependencies, render-time LLM work and additional API requests just for visual effects. Compare layout stability and bundle/network behavior once a browser baseline is available; no performance improvement is claimed from source inspection alone.

## 12. Decisions and open questions before implementation

The audit itself has no remaining blocker. The following decisions constrain future work:

1. **Design sign-off:** approve or revise the Financial Fieldbook direction, locally available typography, system-driven dark mode and responsive route rail before foundation/navigation implementation. The plan supplies explicit defaults so this is a design review, not an unresolved technical specification.
2. **Authentication destination:** identify the intended unauthenticated destination for the existing /login redirect. This blocks complete unauthenticated journey acceptance, not isolated visual work. Do not invent auth behavior in Code mode.
3. **Review privacy follow-up:** assign a separate owner and scope for sensitive query transport. The frontend redesign preserves the current contract and cannot claim to resolve that risk.
4. **Dormant features:** confirm that unmounted reports remain unmounted. Their missing endpoints and educational-copy concerns require separate approval before integration, regardless of visual polish.
5. **Verification authorization:** approve the disposable database, test account, mocked-service configuration and command execution before running DB-backed or external-service tests. No production data or secrets in visual artifacts.

No approval is assumed for a new theme toggle, font download, global search, model picker, dictation, external attachments, recommendation acceptance, conversation rewriting, admin actions or additional backend routes.

## 13. Recommended starting point

After design sign-off and implementation authorization, execute batches 1–3: lock current contracts, establish semantic foundations, then migrate navigation/home. Address the upload/review accessibility and mobile chat shell in their bounded batches without mixing those changes with backend or financial computation work. Keep existing missing-route and transport risks visible as separate follow-ups.

**Audit completion:** complete nine-screen and 21-component inventory; source-grounded risk assessment; reference-adaptation boundaries; visual/state specifications; exact-file implementation batches; and verification/environment constraints. Only this planning document is created by this audit. Application behavior remains unchanged.
