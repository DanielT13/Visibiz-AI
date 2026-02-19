-- Migration 007: Scheduled messages queue for reliable campaign dispatch
-- Adds a queue table and claim function to process scheduled campaigns with retries.

CREATE TABLE IF NOT EXISTS scheduled_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE NOT NULL UNIQUE,
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,

    -- Queue lifecycle
    status TEXT NOT NULL DEFAULT 'pending',
    scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
    next_retry_at TIMESTAMP WITH TIME ZONE,
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,

    -- Diagnostics and processing details
    last_error TEXT,
    last_error_code TEXT,
    last_attempt_at TIMESTAMP WITH TIME ZONE,
    processing_started_at TIMESTAMP WITH TIME ZONE,
    processed_at TIMESTAMP WITH TIME ZONE,
    dispatched_job_id UUID,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    CONSTRAINT scheduled_messages_status_check
        CHECK (status IN ('pending', 'processing', 'retrying', 'sent', 'failed', 'cancelled')),
    CONSTRAINT scheduled_messages_attempts_check
        CHECK (attempts >= 0),
    CONSTRAINT scheduled_messages_max_attempts_check
        CHECK (max_attempts >= 1)
);

CREATE INDEX IF NOT EXISTS idx_scheduled_messages_due
    ON scheduled_messages(status, scheduled_for)
    WHERE status IN ('pending', 'retrying');

CREATE INDEX IF NOT EXISTS idx_scheduled_messages_retry_due
    ON scheduled_messages(next_retry_at)
    WHERE status = 'retrying';

CREATE INDEX IF NOT EXISTS idx_scheduled_messages_business
    ON scheduled_messages(business_id);

CREATE INDEX IF NOT EXISTS idx_scheduled_messages_campaign
    ON scheduled_messages(campaign_id);

ALTER TABLE scheduled_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    -- Add FK only if campaign_send_jobs exists in this environment.
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'campaign_send_jobs'
    ) THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'scheduled_messages_dispatched_job_id_fkey'
              AND conrelid = 'public.scheduled_messages'::regclass
        ) THEN
            ALTER TABLE scheduled_messages
                ADD CONSTRAINT scheduled_messages_dispatched_job_id_fkey
                FOREIGN KEY (dispatched_job_id)
                REFERENCES campaign_send_jobs(id)
                ON DELETE SET NULL;
        END IF;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'scheduled_messages'
          AND policyname = 'Users can view their scheduled messages'
    ) THEN
        CREATE POLICY "Users can view their scheduled messages"
            ON scheduled_messages
            FOR SELECT
            USING (
                business_id IN (
                    SELECT id FROM businesses WHERE owner_id = auth.uid()
                )
            );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'scheduled_messages'
          AND policyname = 'Service role full access to scheduled_messages'
    ) THEN
        CREATE POLICY "Service role full access to scheduled_messages"
            ON scheduled_messages
            FOR ALL
            USING (auth.jwt() ->> 'role' = 'service_role');
    END IF;
END $$;

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'update_scheduled_messages_updated_at'
    ) THEN
        CREATE TRIGGER update_scheduled_messages_updated_at
            BEFORE UPDATE ON scheduled_messages
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Atomically claim due queue items so multiple workers do not process the same row.
CREATE OR REPLACE FUNCTION claim_due_scheduled_messages(p_limit INT DEFAULT 20)
RETURNS SETOF scheduled_messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    WITH due AS (
        SELECT sm.id
        FROM scheduled_messages sm
        WHERE (
            (sm.status = 'pending' AND sm.scheduled_for <= NOW())
            OR (
                sm.status = 'retrying'
                AND COALESCE(sm.next_retry_at, sm.scheduled_for) <= NOW()
            )
        )
        ORDER BY sm.scheduled_for ASC, sm.created_at ASC
        LIMIT LEAST(GREATEST(p_limit, 1), 200)
        FOR UPDATE SKIP LOCKED
    ),
    claimed AS (
        UPDATE scheduled_messages sm
        SET
            status = 'processing',
            attempts = sm.attempts + 1,
            last_attempt_at = NOW(),
            processing_started_at = NOW(),
            next_retry_at = NULL,
            updated_at = NOW()
        FROM due
        WHERE sm.id = due.id
        RETURNING sm.*
    )
    SELECT * FROM claimed;
END;
$$;

-- Backfill already scheduled campaigns so the queue starts with existing data.
INSERT INTO scheduled_messages (
    campaign_id,
    business_id,
    status,
    scheduled_for,
    max_attempts,
    metadata
)
SELECT
    c.id,
    c.business_id,
    'pending',
    c.scheduled_at,
    5,
    jsonb_build_object('source', 'migration_007_backfill')
FROM campaigns c
WHERE c.status = 'scheduled'
  AND c.scheduled_at IS NOT NULL
ON CONFLICT (campaign_id)
DO UPDATE SET
    status = CASE
        WHEN scheduled_messages.status IN ('sent', 'processing') THEN scheduled_messages.status
        ELSE 'pending'
    END,
    scheduled_for = EXCLUDED.scheduled_for,
    next_retry_at = NULL,
    last_error = NULL,
    last_error_code = NULL,
    processed_at = NULL,
    updated_at = NOW();

COMMENT ON TABLE scheduled_messages IS
    'Queue of scheduled campaign dispatches with retry metadata.';

COMMENT ON FUNCTION claim_due_scheduled_messages(INT) IS
    'Claims due scheduled queue rows atomically (status pending/retrying -> processing).';
