# Pipeline Security Review

**Scope:** DHRUV educational simulation pipeline, portfolio APIs, chat orchestrator, and supporting data layer.
**Date:** 2026-09-12
**Status:** Review complete; mitigations applied in `db/migrations/0006_pipeline_security.sql` and across `app/api/*`.

---

## 1. Row Level Security (RLS)

### Checklist

| Table | RLS enabled | Policy owner | Notes |
| ------- | ------------- | -------------- | ------- |
| `users` | N/A (service only) | — | Created by Supabase Auth; app never inserts directly. |
| `user_profile` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `cas_uploads` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `portfolio_holdings` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `portfolio_snapshots` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `demat_holdings` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `portfolio_insights` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `chat_messages` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `safety_review_queue` | ✅ | `auth.uid()` | `0001_rls_policies.sql` |
| `pipeline_runs` | ✅ | `client_id = auth.uid()` | `0006_pipeline_security.sql` |
| `pipeline_results` | ✅ | via `pipeline_runs` | `0006_pipeline_security.sql` |
| `portfolio_drafts` | ✅ | via `pipeline_runs` | `0006_pipeline_security.sql` |
| `deliberation_messages` | ✅ | via `pipeline_runs` | `0006_pipeline_security.sql` |
| `committee_votes` | ✅ | via `pipeline_runs` | `0006_pipeline_security.sql` |
| `comparison_reports` | ✅ | via `pipeline_runs` | `0006_pipeline_security.sql` |
| `compliance_reports` | ✅ | via `pipeline_runs` | `0006_pipeline_security.sql` |
| `behavioral_fingerprints` | ✅ | `user_id = auth.uid()` | `0006_pipeline_security.sql` |
| `drift_reports` | ✅ | `user_id = auth.uid()` | `0006_pipeline_security.sql` |
| `sip_adherence_reports` | ✅ | `user_id = auth.uid()` | `0006_pipeline_security.sql` |
| `pipeline_audit_logs` | ✅ | `user_id = auth.uid()` SELECT only | Append-only via triggers; no user mutation path. |
| `agent_funds` | ✅ | authenticated SELECT ALL | Global reference data; writes via service role only. |
| `fund_snapshots` | ✅ | authenticated SELECT ALL | Global reference data; writes via service role only. |
| `fund_compositions` | ✅ | authenticated SELECT ALL | Global reference data; writes via service role only. |
| `knowledge_commons` | ✅ | authenticated SELECT ALL | Shared agent memory; writes via service role only. |
| `scheduler_locks` / `scheduler_runs` | ✅ | authenticated SELECT ALL | Internal scheduler tables; writes via service role only. |

### Verification

Run in `psql`:

```sql
SELECT relname, relrowsecurity
FROM pg_class
WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace;
```

All user-scoped tables must show `relrowsecurity = t`.

---

## 2. Authentication on all routes

| Route group | Auth check | Notes |
| ------------- | ------------ | ------- |
| `/api/chat/*` | `getCurrentUser()` | Returns `401` if missing. |
| `/api/cas/*` | `getCurrentUser()` | Uploads scoped to user. |
| `/api/demat/*` | `getCurrentUser()` | Uploads scoped to user. |
| `/api/pipeline/*` | `getCurrentUser()` | All pipeline routes validate user and use `withAuthContext`. |
| `/api/portfolio/*` | `getCurrentUser()` | Holdings/insights/drift scoped to user. |
| `/api/me/*` | `getCurrentUser()` | User-scoped. |
| `/api/onboarding` | `getCurrentUser()` | Creates/updates own profile. |
| `/api/health` | None | Public liveness probe. |
| `/api/health/deep` | None | Public deep health probe (no PII). |
| `/api/alert/webhook` | HMAC secret | External alerting integration. |
| `/api/inngest` | Inngest signature | Background job handler. |

### Notes

- `app/api/chat/audit/safety/page.tsx` notes admin auth is a TODO; the underlying API route (`app/api/chat/audit/safety/route.ts`) still requires authentication.
- Legacy dev-user cookie fallback is gated by `ALLOW_LEGACY_DEV_USER=true` and `NODE_ENV !== 'production'`.

---

## 3. Secrets in environment only

| Secret | Source | Verified |
| -------- | -------- | ---------- |
| `DATABASE_URL` | Env | ✅ No default in source. |
| `AZURE_OPENAI_API_KEY` | Env | ✅ Required at runtime in production. |
| `AZURE_OPENAI_ENDPOINT` | Env | ✅ Required at runtime in production. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Env | ✅ Public key only. |
| `SUPABASE_SERVICE_ROLE_KEY` | Env | ✅ Never exposed to browser. |
| `UPSTASH_REDIS_REST_TOKEN` | Env | ✅ Required in production. |
| `COOKIE_SECRET` | Env | ✅ Required. |
| `TAVILY_API_KEY` (if used) | Env | ✅ No hardcoded value. |

### Mitigations

- `lib/db.ts` throws if `DATABASE_URL` is missing outside test.
- `lib/azure-openai.ts` throws if Azure keys are missing in production.
- Logger redacts `password`, `token`, `apiKey`, `authorization`, `pan`, `aadhaar`, `accountNumber`, `ifsc`, `marketValue`, `units`, and chat message content.

---

## 4. Audit logs immutable

| Table | Mutation guard | Implementation |
|-------|----------------|----------------|
| `pipeline_audit_logs` | Append-only | `BEFORE UPDATE` and `BEFORE DELETE` triggers in `0006_pipeline_security.sql`. |

```sql
-- Triggers reject any update or delete with:
-- ERROR: pipeline_audit_logs is append-only
```

Application code writes audit rows via `auditTrail.log()` in `lib/audit/audit-trail.ts`.

---

## 5. No arbitrary URL calls

| Outbound call | Destination | Controlled by | Notes |
| --------------- | ------------- | --------------- | ------- |
| Azure OpenAI | `AZURE_OPENAI_ENDPOINT` | Env var | Fixed deployment endpoint. |
| Tavily web search | `api.tavily.com` | `@tavily/core` | No user-supplied URL fetch. |
| Qdrant | `QDRANT_URL` | Env var | Fixed vector store endpoint. |
| Upstash Redis | `UPSTASH_REDIS_REST_URL` | Env var | Fixed rate-limit endpoint. |
| Supabase Auth | `NEXT_PUBLIC_SUPABASE_URL` | Env var | Fixed auth endpoint. |
| AMFI / BSE / NSE | Hardcoded sync URLs in scripts | Source | Admin-only ingestion scripts. |

### Mitigations

- No API route accepts a user-provided URL and fetches it.
- `WebResearchTool` uses Tavily SDK with query text only; URLs come from Tavily's curated results.
- Source URLs in RAG chunks are validated to be HTTPS and from known domains where possible.

---

## 6. Performance review

### N+1 queries

| Area | Status | Mitigation |
| ------ | -------- | ------------ |
| `SOMA.compareFunds` | ⚠️ Sequential `getFundProfile` calls | Acceptable for small scheme lists; could be batched. |
| `PRIYA` overlap check | ⚠️ Per-allocation `auditComposition` call | Cached in `audits` map; still sequential. |
| `pipeline start` holdings load | ✅ Single query by `(userId, casUploadId)` | `db.query.portfolioHoldings.findMany`. |
| Chat history | ✅ Limited to 10 messages | `ORDER BY ts DESC LIMIT 10`. |
| Portfolio insights | ✅ Single insert per insight | `generateInsight` + `persistInsight`. |

### Query limits

- Chat history: `LIMIT 10`.
- Rate limits: `pipeline:start` 5/hour; `chat:user` 20/min; `chat:ip` 60/min.
- Pipeline revision cycles: capped at 5 in `lib/agents/dhruv.ts`.
- Tool iterations: capped at 5 in `DEFAULT_ORCHESTRATOR_CONFIG`.
- Token budget: capped at 4,000 tokens per chat turn.

### Recommendations

1. Batch `getFundProfile` calls in `SOMA.compareFunds` when scheme list > 5.
2. Consider a single `IN` query for `PRIYA` composition audits.
3. Add database query timeout at the pool level for production.

---

## 7. Remaining risks

| Risk | Impact | Mitigation / next step |
| ------ | -------- | ------------------------ |
| LLM hallucinates advisory language despite prompts. | Medium | Safety classifier + refusal fallback; monitor `chat_refusal_total`. |
| RLS policies bypassed by service-role connections. | Low | Use `authenticated` role in app; service role only for migrations/admin. |
| Local dev uses `MOCK_LLM=true` without classifier. | Low | Mock classifier still runs in `lib/azure-openai-mock-impl.ts`. |
| Admin safety review UI lacks admin auth. | Low | API route requires auth; UI TODO tracked in code comment. |

---

## 8. Sign-off

- RLS: ✅ All user-scoped tables covered.
- Auth: ✅ All non-public routes require authenticated user.
- Secrets: ✅ Environment-only; logger redacts sensitive fields.
- Audit immutability: ✅ Triggers applied.
- Arbitrary URL calls: ✅ No user-controlled outbound fetches.
