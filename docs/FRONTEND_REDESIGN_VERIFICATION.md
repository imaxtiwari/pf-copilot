# Frontend redesign verification

## Status and scope — 15 September 2026

**Scoped verification complete; release acceptance remains conditional on the manual and authenticated checks below.** This is the source of truth for observed results, superseding the planning document's historical “nothing executed” statements. It is not a claim of full WCAG compliance or full live end-to-end coverage.

Baseline: HEAD dd0ca13, with existing uncommitted chat/workspace/component/test changes. Those changes were preserved. No reset, commit, dependency change, schema change, backend redesign, migration, ingestion or deployment was performed. The separate sandbox remains untouched.

Guidance reviewed: [CLAUDE.md](../CLAUDE.md), [README.md](../README.md), [approved plan](FRONTEND_REDESIGN_PLAN.md), route inventory, current diff, test and build configuration. The Financial Fieldbook direction remains unchanged.

## Targeted fixes in this verification pass

| Category | Files | Fix / evidence |
| --- | --- | --- |
| Generated semantic utilities | [global CSS](../app/globals.css) | Registered color tokens with Tailwind's CSS theme. Previously plain utility-layer classes did not generate semantic variants/opacity modifiers, and the Send icon inherited dark body ink on a forest button. Production browser checks now verify action foreground, hover surface and focus outline. Existing light/dark token values retained. |
| Root and navigation geometry | [root layout](../app/layout.tsx), [home](../app/page.tsx), [navigation](../components/nav-bar.tsx) | Removed the extra full-viewport root below the mobile header; made the skip target programmatically focusable; aligned the rail with the planned 1280px breakpoint and 224px width; retained the tablet top bar; enlarged navigation controls to 44px. Mobile chat document height is now contained within the tested viewport. |
| Navigation modal lifecycle | [navigation drawer](../components/ui/navigation-drawer.tsx) | Native modal dialog, inert background, explicit close/Escape restoration, preservation of previous body overflow, scrollable drawer, and desktop-breakpoint cleanup. No hidden modal remains after resize. |
| Landmarks | [chat audit](../app/chat/audit/page.tsx), [safety audit](../app/chat/audit/safety/page.tsx), [audit tests](../tests/unit/chat-audit-pages.test.tsx) | Added the missing main landmarks. Root is a non-landmark wrapper, so each active screen now has one main. Replaced a stale test that incorrectly required the safety screen to lack a main. |
| Review mobile overflow | [CAS review](../app/portfolio/review/page.tsx:283) | Positioned the existing horizontal scroll region. Absolutely positioned screen-reader labels previously escaped the unpositioned container and extended the document to 669px at 320/375px widths. The table remains horizontally scrollable and all financial inputs remain available. |
| Browser regression harness | [isolated Playwright config](../playwright.frontend.config.ts), [responsive smoke spec](../tests/e2e/frontend-responsive.spec.ts) | Uses existing Playwright, production assets, deterministic client API interception and synthetic statement data. No database-writing global setup or authenticated storage state. Unknown API requests are blocked rather than sent live. |
| Completion documentation | [this report](FRONTEND_REDESIGN_VERIFICATION.md), [plan annotation](FRONTEND_REDESIGN_PLAN.md) | Actual evidence, counts, limitations and remaining acceptance checklist. |

The shell breakpoint test warning was investigated using two helper variants; neither fixed it. The original helper was restored, diagnostics were not suppressed, and the warning remains documented below. No net change to that test was made by this pass.

### Existing redesign changes preserved, not attributed to this pass

The incoming working tree already included chat request/recovery changes; activity, agent, evidence, workspace and dormant-component presentation changes; chat loading/error boundaries; and their tests. Earlier route/form/portfolio/chart redesign work was already committed. Current diff alone is therefore not a complete inventory of the redesign. All nine active pages were included in source inventory; dormant reports remain unmounted (no consumers found in application page sources).

## Screen coverage

Each of the eight browser-covered screens was checked at **320×900, 375×900, 768×900 and 1440×900**, in **both system light and dark**, with reduced motion enabled: **64 route/width/theme combinations**. Checks include one main and one level-one heading, document horizontal overflow, existing internal link destinations, representative synthetic content and JavaScript page errors. This is not exhaustive validation of every descendant's typography or every possible dataset.

| Screen | Browser evidence | Additional isolated coverage / limitations |
| --- | --- | --- |
| [Home](../app/page.tsx) | CTA destinations, disclaimer, responsive layout, action/hover/focus colors | No fabricated balances. |
| [Onboarding](../app/onboarding/page.tsx) | Empty-profile form in all matrix cells | Component tests cover prefill/failure, age validation, owned-home/rent and prefer-not mappings, explicit submit, result/error states and inflation breakdown. Submission was not exercised in the browser. |
| [Portfolio](../app/portfolio/page.tsx) | **Not data-verified in a browser** | Async server page requires real auth/DB; client request interception cannot replace server queries. Six isolated page tests cover empty/no-insight, hierarchy, compact workspace, partial failure and stale/low-confidence/missing-coverage safeguards. Seven presentation tests and ten chart tests cover exact values, signs/nulls, coverage/exclusions, finite geometry, same dates, all-zero/single-point/full-circle cases and exact-data alternatives. No production bypass added. |
| [CAS upload](../app/portfolio/upload/page.tsx) | Populated table, empty state, keyboard file chooser; low confidence enters review without confirming; medium/high confirm once with unchanged holdings | Browser PDF is a synthetic in-memory fixture and parsing/confirmation are intercepted. Unit tests cover type/size limits, pending/error/count/unmatched behavior. |
| [CAS review](../app/portfolio/review/page.tsx) | Synthetic draft/confidence/unmatched data, labels, table containment, missing-query recovery, failed save retains edited scheme | Existing tests cover payload/source/date/hash, math and total warnings, retained draft, cancel, saved state/redirect and duplicate-submit prevention. Browser fixture has no thumbnails; thumbnail rendering and live save remain manual. |
| [Equity](../app/portfolio/equity/page.tsx) | Populated company/ISIN/quantity/price/value/date table and empty state | Component tests cover upload, count/cache, validation and request failures. Actual demat parsing was not run. |
| [Chat](../app/chat/page.tsx) | History/source/staleness, multiline and Enter send, language selection after composition, pending/final mocked SSE, retained input on transport failure, loading/error/retry/empty, viewport-safe composer, analysis modal | Unit tests cover IME guard, workspace precedence/fallbacks, cleanup and additional scroll/request behavior. No live LLM or real financial request. |
| [Chat audit](../app/chat/audit/page.tsx) | Long identifiers, complete recorded mixed-script text, trace and citation disclosure/fetch | Component tests cover 25-row paging, retained previous page on failure, citation pending/error/retry/cache. |
| [Safety audit](../app/chat/audit/safety/page.tsx) | Long identifiers, read-only synthetic flag/reasoning/score, empty | Component tests cover up-to-100 read contract, failures/retry and no moderation actions. Ownership enforcement is not established by mocked browser data. |

The internal-link inventory contains no newly introduced destination outside the existing route set. This verifies link targets, not authenticated navigation success. The known missing login destination remains a separate unresolved issue.

## Browser execution and evidence

Environment: macOS, Node **22.22.3**, Playwright **1.60.0**, Chromium **148.0.7778.96**. Browser caches initially contained other revisions; the checkout-required revision 1223 was missing. The matching Chromium/headless shell was installed successfully using the existing Playwright installation.

No application server was listening initially. A dedicated local development server was used for baseline measurements, then stopped. Its CSS hot reload served stale output after a token edit; production builds/server were used for the durable checks instead. The isolated config refuses to reuse an existing server and disables legacy-user auth. Runtime database and Supabase endpoints are deliberately unusable local addresses. No real financial writes were made.

**Final browser result: 17 passed, 0 failed, 0 skipped, no retries (18.8 seconds on the final production build; preceding complete run also passed in 18.6 seconds).** Evidence links and final diff whitespace checks passed; the dedicated server was stopped after verification.

Beyond the matrix:

- Keyboard skip-link activation focuses the root target.
- At 375×812: navigation open/close, forward/reverse Tab and Escape restoration.
- Native Chromium dialogs briefly move focus to browser chrome at the end of a tab cycle, then return to the dialog; no background page control receives focus. Tests assert native modal status and that distinction explicitly.
- Resizing an open navigation drawer to 1440px closes it and restores page scrolling.
- At 768px: analysis is modal; Escape restores its trigger. Resizing it to 1440px changes to a single nonmodal panel without duplicating its tree; Close restores focus.
- Chat loading and failure are distinct from empty; read-only history retry works. Review failure keeps edits. Low/medium/high CAS confidence branching remains intact.
- Production generated action foreground, hover background and focus outline are checked, and reduced-motion transition duration is verified.

### Evidence locations (local, ignored generated artifacts)

- [Browser JSON report](../test-results/frontend-results.json): exact test results and attached semantic contrast measurements.
- [Browser artifact directory](../test-results/frontend): **64 full-page PNG screenshots**, grouped by matrix test; route names identify each image. Examples: [375px light home](../test-results/frontend/frontend-responsive-375px--eedf1-ontent-and-contained-tables/-.png), [375px light review](../test-results/frontend/frontend-responsive-375px--eedf1-ontent-and-contained-tables/-portfolio-review.png).
- [Focused Vitest JSON](../test-results/frontend-vitest-focused.json) and [broad Vitest JSON](../test-results/frontend-vitest-full.json).

These artifacts were generated locally and are not committed. Re-running Playwright replaces its output directory. Screenshots were **captured, not visually inspected as raster images**: the available interface allowed browser execution, computed-style/bounds measurements and accessibility/DOM snapshots, but no direct image-viewing tool. Pixel-level design sign-off is still manual. No screenshot inspection, screen-reader certification, performance gain or full WCAG compliance is claimed.

### Measured contrast, not a compliance certification

Twelve semantic foreground/background pairs were measured from the production browser's current theme tokens in each theme. Nine text pairs meet 4.5:1; the three control/focus pairs meet 3:1.

| Pair | Light | Dark |
| --- | ---: | ---: |
| Secondary ink / subtle surface (lowest measured text pair) | 5.62:1 | 7.20:1 |
| Filled action foreground / forest | 7.90:1 | 10.74:1 |
| Warning ink / warning surface | 6.21:1 | 7.43:1 |
| Error ink / error surface | 6.03:1 | 7.61:1 |
| Control border / canvas | 3.45:1 | 5.44:1 |
| Control border / surface | 3.79:1 | 4.89:1 |

This does not certify every composited opacity state, disabled control, chart category or arbitrary dynamic content. Decorative hairlines are not treated as input boundaries.

## Exact final automated commands and results

Run from the repository root. No deployment-build command was used; that command would migrate the database.

| Command | Observed result |
| --- | --- |
| `npx playwright install chromium` | Installed matching Chromium/headless shell revision 1223. |
| `npm run lint` | Exit 0, no reported lint diagnostics. |
| `npx tsc --noEmit` | Exit 0, no type errors. |
| `npm run build` | Exit 0; compiled, typechecked, generated 36/36 static entries; all nine application screens in route output, portfolio dynamic. Final build repeated after test additions. |
| `npx playwright test --config playwright.frontend.config.ts` | **17/17 pass**; 64 matrix captures plus keyboard, state, CAS, stream and contrast checks. |
| `git diff --check` | Exit 0 at final source review. |

Focused command (existing frontend components plus financial/SSE/RAG/API contracts):

```sh
DATABASE_URL=postgres://127.0.0.1:1/frontend_verification npx vitest run \
  tests/unit/*.test.tsx \
  tests/unit/agent-mapping.test.ts tests/unit/sse-client.test.ts \
  tests/unit/real-returns.test.ts tests/unit/inflation.test.ts \
  tests/unit/cas-validation.test.ts tests/unit/demat-validation.test.ts \
  tests/unit/review-session.test.ts tests/unit/allocation.test.ts \
  tests/unit/xirr.test.ts tests/unit/validate-rag-response.test.ts \
  tests/unit/arg-schemas.test.ts tests/unit/freshness.test.ts \
  tests/unit/insights.test.ts tests/unit/chat-api-workspace.test.ts \
  tests/integration/cas-ingest.test.ts tests/integration/chat-api.test.ts \
  tests/integration/me-api.test.ts tests/integration/portfolio-api.test.ts \
  --maxWorkers=2 --reporter=default --reporter=json \
  --outputFile=test-results/frontend-vitest-focused.json
```

Result: **445 passed, 0 failed, 35/35 files passed** (12.25 seconds). Includes mocked API integration tests; these are not live service validation. The non-failing shell warning below remains.

Broad command:

```sh
DATABASE_URL=postgres://127.0.0.1:1/frontend_verification npx vitest run \
  --maxWorkers=2 --reporter=default --reporter=json \
  --outputFile=test-results/frontend-vitest-full.json
```

Result: **786 passed, 9 failed, 15 skipped / 810 tests**; **88 files passed, 6 failed, 1 skipped / 95 files** (36.21 seconds). Counts here use Vitest's terminal file summary, not JSON's nested describe-suite count.

All failures were environmental database dependencies, intentionally not retried against a real database:

- [Auth/RLS tests](../tests/unit/auth.test.ts): one failed test requiring a database insert.
- [Scheduler mutex tests](../tests/unit/scheduler-mutex.test.ts): three failed tests plus cleanup failure. Lock acquisition falls back to false/null when the connection is unavailable; query/cleanup also fail.
- [Pipeline schema tests](../tests/unit/schema-pipeline.test.ts): five failed RLS/policy/trigger tests.
- [Audit trail](../tests/unit/audit-trail.test.ts), [deliberation room](../tests/unit/deliberation-room.test.ts), [pipeline state machine](../tests/unit/pipeline-state-machine.test.ts): setup inserts fail; their 4 + 5 + 5 tests are skipped.
- [Token-budget context](../tests/unit/token-budget-context.test.ts): one pre-existing skipped test/file.

The connection blocker is ECONNREFUSED at the deliberately isolated local endpoint. No evidence here establishes that live DB-dependent suites pass or fail against an authorized, correctly migrated disposable database.

During development, the browser harness first exposed selector assumptions (field label, framework route announcer, native tab cycling, auto-detected language and minified hex); these were corrected without changing application contracts. Its mobile matrix then caught and verified the actual review-label overflow fix. The earlier failures are not hidden or counted as final passes.

## Remaining limitations and deferred issues

1. **Portfolio real route data:** not browser-verified with real auth/DB. Browser API mocking cannot reach server queries. Isolated page/component tests pass; no auth bypass, fixture route or production test flag was added.
2. **Authentication destination:** the existing unauthenticated portfolio redirect points to a missing login screen. Left unchanged as requested.
3. **Sensitive legacy review query transport:** extraction/thumbnails/hash still use the existing query contract. Synthetic fixtures only; privacy/URL-length redesign is deferred.
4. **Backend stream EOF edge:** unchanged and deferred. Browser tests cover a final SSE event and explicit failed response, not successful recovery from unexpected EOF without a terminal event.
5. **Non-failing React warning:** [shell breakpoint test](../tests/unit/ai-workspace-shell.test.tsx) still emits the suspended/unawaited act-scope warning despite awaiting the resize helper. Two narrow helper variants did not resolve it, so the original was restored rather than suppressing diagnostics. Three shell tests and native-browser breakpoint tests pass.
6. **Plan deviations not introduced as new features:** desktop rail is fixed-width, not collapsible. The current redesign does not supply the plan's proposed collapsed-rail state; it was not added in this final regression pass. Home's minimum-height calculation still assumes the standard topbar size; browser zoom/font scaling deserves manual review.
7. **Visual/manual gaps:** no raster screenshot sign-off, real screen reader, forced-colors browser run, Safari/Firefox run, 1024px/landscape sweep, actual 200% browser zoom, touch device or virtual-keyboard testing. Mixed-script content is present and overflow-tested, but Devanagari font shaping/readability still needs visual review.
8. **Charts:** finite geometry and data alternatives are covered by isolated tests, not a browser-rendered authenticated portfolio/chart screen. Actual chart clipping and category distinguishability with production-sized datasets remain manual checks.
9. **No external evals:** no live model/factsheet/vision evaluation or original DB-writing end-to-end global setup was run. Financial/RAG validation contracts passed in deterministic tests; this is not live grounding or ingestion certification.

## Succinct final manual acceptance checklist

- [ ] On an authorized disposable database/test account, visit portfolio empty/populated/no-insight/stale/partial-coverage states; reconcile all holdings, XIRR, coverage, exclusions, reference bands and chart exact-value alternatives.
- [ ] Visually review the 64 synthetic captures, especially 320px review/audit text and both themes; inspect full names, Indian grouping, signs, NAV precision and mixed-script text.
- [ ] Test 200% zoom, 1024px/landscape, Safari/Firefox and real mobile virtual keyboards; verify composer and confirmation controls remain reachable with safe-area insets.
- [ ] Use a screen reader and forced colors: skip link, headings, table headers, form errors, native dialog opening/closing, focus restoration, disclosure names and single live announcements.
- [ ] With authorized synthetic PDFs, complete onboarding, high/medium auto-confirm, low-confidence review with thumbnails, failure retention, final save/cancel and equity cache/error paths; verify no partial writes.
- [ ] Exercise paged audit history and citation retry with long real-format identifiers, plus chat scroll-away/new-content behavior and IME composition.
- [ ] Assign separate owners for the missing auth destination, review-query privacy, backend EOF edge, shell-test warning and proposed rail-collapse acceptance gap.
