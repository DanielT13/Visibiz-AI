-- Migration 005: Normalize campaign message IDs across legacy and bulk flows
-- Adds external_message_id to campaign_recipients for consistency with messages/campaign_messages.

ALTER TABLE campaign_recipients
    ADD COLUMN IF NOT EXISTS external_message_id TEXT;

-- Backfill existing rows so webhook matching can use the normalized field.
UPDATE campaign_recipients
SET external_message_id = whatsapp_message_id
WHERE external_message_id IS NULL
  AND whatsapp_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_campaign_recipients_external_id
    ON campaign_recipients(external_message_id)
    WHERE external_message_id IS NOT NULL;

COMMENT ON COLUMN campaign_recipients.external_message_id IS
    'Normalized external provider message identifier (WhatsApp message id).';
