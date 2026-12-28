CREATE TABLE IF NOT EXISTS email_outbox (
    job_key text PRIMARY KEY,
    source_id uuid NOT NULL,
    kind text NOT NULL,
    due_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    fee bigint,
    refund bigint,
    ticket_ids uuid[],
    attempts int NOT NULL DEFAULT 0,
    result text CHECK (result IN ('sent','skipped','failed')),
    finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS ix_email_outbox_due ON email_outbox(due_at) WHERE result IS NULL;
