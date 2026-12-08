-- Per-account login lockout reads recent sign-in results by action and time.
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");
