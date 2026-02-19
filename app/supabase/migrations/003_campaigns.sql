-- Migration 003: Campaigns tables for WhatsApp Marketing
-- Execute in Supabase SQL Editor

-- 1. Create campaigns table
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    message_content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text',           -- text, template, image
    template_name TEXT,                         -- if message_type = 'template'
    media_url TEXT,                             -- if message_type = 'image'
    target_segment TEXT DEFAULT 'all',          -- all, new, warm, hot, inactive
    target_tags TEXT[] DEFAULT '{}'::TEXT[],    -- filter by contact tags
    status TEXT DEFAULT 'draft',                -- draft, scheduled, sending, sent, failed
    scheduled_at TIMESTAMP WITH TIME ZONE,
    sent_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    total_recipients INT DEFAULT 0,
    sent_count INT DEFAULT 0,
    delivered_count INT DEFAULT 0,
    read_count INT DEFAULT 0,
    failed_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create campaign_recipients table (per-recipient tracking)
CREATE TABLE IF NOT EXISTS campaign_recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE NOT NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
    phone TEXT NOT NULL,
    whatsapp_message_id TEXT,
    status TEXT DEFAULT 'pending',              -- pending, sent, delivered, read, failed
    error_message TEXT,
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(campaign_id, contact_id)
);

-- 3. Indexes
CREATE INDEX idx_campaigns_business ON campaigns(business_id);
CREATE INDEX idx_campaigns_status ON campaigns(status);
CREATE INDEX idx_campaigns_scheduled ON campaigns(scheduled_at) WHERE status = 'scheduled';
CREATE INDEX idx_campaign_recipients_campaign ON campaign_recipients(campaign_id);
CREATE INDEX idx_campaign_recipients_status ON campaign_recipients(status);
CREATE INDEX idx_campaign_recipients_wa_id ON campaign_recipients(whatsapp_message_id) WHERE whatsapp_message_id IS NOT NULL;

-- 4. Enable RLS
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_recipients ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for campaigns
CREATE POLICY "Users can manage campaigns for their businesses"
    ON campaigns FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = campaigns.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- 6. RLS Policies for campaign_recipients
CREATE POLICY "Users can view campaign recipients for their campaigns"
    ON campaign_recipients FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM campaigns
            JOIN businesses ON businesses.id = campaigns.business_id
            WHERE campaigns.id = campaign_recipients.campaign_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- 7. Trigger for updated_at
CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON campaigns
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
