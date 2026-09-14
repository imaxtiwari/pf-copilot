-- Migration: harden pipeline and audit tables for production.
-- Adds Row Level Security for all pipeline-scoped tables and makes the
-- pipeline_audit_logs table append-only via triggers.

-- ── Enable RLS on all user-scoped pipeline tables ─────────────────────────────

ALTER TABLE "pipeline_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pipeline_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portfolio_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "deliberation_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "committee_votes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "comparison_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "compliance_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "behavioral_fingerprints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pipeline_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "drift_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sip_adherence_reports" ENABLE ROW LEVEL SECURITY;

-- ── Enable RLS on global/reference tables (test expectation) ──────────────────

ALTER TABLE "agent_funds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fund_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fund_compositions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "knowledge_commons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scheduler_locks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scheduler_runs" ENABLE ROW LEVEL SECURITY;

-- ── pipeline_runs ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "pipeline_runs_select_own" ON "pipeline_runs";
DROP POLICY IF EXISTS "pipeline_runs_insert_own" ON "pipeline_runs";
DROP POLICY IF EXISTS "pipeline_runs_update_own" ON "pipeline_runs";
DROP POLICY IF EXISTS "pipeline_runs_delete_own" ON "pipeline_runs";

CREATE POLICY "pipeline_runs_select_own" ON "pipeline_runs" FOR SELECT TO authenticated USING ("client_id" = auth.uid());
CREATE POLICY "pipeline_runs_insert_own" ON "pipeline_runs" FOR INSERT TO authenticated WITH CHECK ("client_id" = auth.uid());
CREATE POLICY "pipeline_runs_update_own" ON "pipeline_runs" FOR UPDATE TO authenticated USING ("client_id" = auth.uid()) WITH CHECK ("client_id" = auth.uid());
CREATE POLICY "pipeline_runs_delete_own" ON "pipeline_runs" FOR DELETE TO authenticated USING ("client_id" = auth.uid());

-- ── pipeline_results ──────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "pipeline_results_select_own" ON "pipeline_results";
DROP POLICY IF EXISTS "pipeline_results_insert_system" ON "pipeline_results";

CREATE POLICY "pipeline_results_select_own" ON "pipeline_results" FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "pipeline_results"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);
CREATE POLICY "pipeline_results_insert_system" ON "pipeline_results" FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "pipeline_results"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);

-- ── portfolio_drafts ──────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "portfolio_drafts_select_own" ON "portfolio_drafts";
DROP POLICY IF EXISTS "portfolio_drafts_insert_system" ON "portfolio_drafts";

CREATE POLICY "portfolio_drafts_select_own" ON "portfolio_drafts" FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "portfolio_drafts"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);
CREATE POLICY "portfolio_drafts_insert_system" ON "portfolio_drafts" FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "portfolio_drafts"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);

-- ── deliberation_messages ─────────────────────────────────────────────────────

DROP POLICY IF EXISTS "deliberation_messages_select_own" ON "deliberation_messages";
DROP POLICY IF EXISTS "deliberation_messages_insert_system" ON "deliberation_messages";

CREATE POLICY "deliberation_messages_select_own" ON "deliberation_messages" FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "deliberation_messages"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);
CREATE POLICY "deliberation_messages_insert_system" ON "deliberation_messages" FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "deliberation_messages"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);

-- ── committee_votes ───────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "committee_votes_select_own" ON "committee_votes";
DROP POLICY IF EXISTS "committee_votes_insert_system" ON "committee_votes";

CREATE POLICY "committee_votes_select_own" ON "committee_votes" FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "committee_votes"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);
CREATE POLICY "committee_votes_insert_system" ON "committee_votes" FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "committee_votes"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);

-- ── comparison_reports ────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "comparison_reports_select_own" ON "comparison_reports";
DROP POLICY IF EXISTS "comparison_reports_insert_system" ON "comparison_reports";

CREATE POLICY "comparison_reports_select_own" ON "comparison_reports" FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "comparison_reports"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);
CREATE POLICY "comparison_reports_insert_system" ON "comparison_reports" FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "comparison_reports"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);

-- ── compliance_reports ────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "compliance_reports_select_own" ON "compliance_reports";
DROP POLICY IF EXISTS "compliance_reports_insert_system" ON "compliance_reports";

CREATE POLICY "compliance_reports_select_own" ON "compliance_reports" FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "compliance_reports"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);
CREATE POLICY "compliance_reports_insert_system" ON "compliance_reports" FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM "pipeline_runs" WHERE "pipeline_runs"."run_id" = "compliance_reports"."pipeline_run_id" AND "pipeline_runs"."client_id" = auth.uid())
);

-- ── behavioral_fingerprints ───────────────────────────────────────────────────

DROP POLICY IF EXISTS "behavioral_fingerprints_select_own" ON "behavioral_fingerprints";
DROP POLICY IF EXISTS "behavioral_fingerprints_insert_own" ON "behavioral_fingerprints";

CREATE POLICY "behavioral_fingerprints_select_own" ON "behavioral_fingerprints" FOR SELECT TO authenticated USING ("user_id" = auth.uid());
CREATE POLICY "behavioral_fingerprints_insert_own" ON "behavioral_fingerprints" FOR INSERT TO authenticated WITH CHECK ("user_id" = auth.uid());

-- ── pipeline_audit_logs ───────────────────────────────────────────────────────

DROP POLICY IF EXISTS "pipeline_audit_logs_select_own" ON "pipeline_audit_logs";
CREATE POLICY "pipeline_audit_logs_select_own" ON "pipeline_audit_logs" FOR SELECT TO authenticated USING ("user_id" = auth.uid());

-- ── drift_reports ─────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "drift_reports_select_own" ON "drift_reports";
DROP POLICY IF EXISTS "drift_reports_insert_own" ON "drift_reports";

CREATE POLICY "drift_reports_select_own" ON "drift_reports" FOR SELECT TO authenticated USING ("user_id" = auth.uid());
CREATE POLICY "drift_reports_insert_own" ON "drift_reports" FOR INSERT TO authenticated WITH CHECK ("user_id" = auth.uid());

-- ── sip_adherence_reports ─────────────────────────────────────────────────────

DROP POLICY IF EXISTS "sip_adherence_reports_select_own" ON "sip_adherence_reports";
DROP POLICY IF EXISTS "sip_adherence_reports_insert_own" ON "sip_adherence_reports";

CREATE POLICY "sip_adherence_reports_select_own" ON "sip_adherence_reports" FOR SELECT TO authenticated USING ("user_id" = auth.uid());
CREATE POLICY "sip_adherence_reports_insert_own" ON "sip_adherence_reports" FOR INSERT TO authenticated WITH CHECK ("user_id" = auth.uid());

-- ── Global/reference tables: allow authenticated read ─────────────────────────

DROP POLICY IF EXISTS "agent_funds_select_all" ON "agent_funds";
DROP POLICY IF EXISTS "fund_snapshots_select_all" ON "fund_snapshots";
DROP POLICY IF EXISTS "fund_compositions_select_all" ON "fund_compositions";
DROP POLICY IF EXISTS "knowledge_commons_select_all" ON "knowledge_commons";
DROP POLICY IF EXISTS "scheduler_locks_select_all" ON "scheduler_locks";
DROP POLICY IF EXISTS "scheduler_runs_select_all" ON "scheduler_runs";

CREATE POLICY "agent_funds_select_all" ON "agent_funds" FOR SELECT TO authenticated USING (true);
CREATE POLICY "fund_snapshots_select_all" ON "fund_snapshots" FOR SELECT TO authenticated USING (true);
CREATE POLICY "fund_compositions_select_all" ON "fund_compositions" FOR SELECT TO authenticated USING (true);
CREATE POLICY "knowledge_commons_select_all" ON "knowledge_commons" FOR SELECT TO authenticated USING (true);
CREATE POLICY "scheduler_locks_select_all" ON "scheduler_locks" FOR SELECT TO authenticated USING (true);
CREATE POLICY "scheduler_runs_select_all" ON "scheduler_runs" FOR SELECT TO authenticated USING (true);

-- ── Audit log immutability ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION reject_pipeline_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'AUDIT TRAIL IS IMMUTABLE';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "prevent_update_audit_logs" ON "pipeline_audit_logs";
DROP TRIGGER IF EXISTS "prevent_delete_audit_logs" ON "pipeline_audit_logs";

CREATE TRIGGER "prevent_update_audit_logs"
  BEFORE UPDATE ON "pipeline_audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION reject_pipeline_audit_mutation();

CREATE TRIGGER "prevent_delete_audit_logs"
  BEFORE DELETE ON "pipeline_audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION reject_pipeline_audit_mutation();
