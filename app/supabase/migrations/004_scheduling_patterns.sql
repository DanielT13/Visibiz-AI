-- Migration 004: AI Scheduling and Bulk Sending Tables
-- Execute this in Supabase SQL Editor
-- Part of Phase 1: WhatsApp Marketing Avancé

-- ============================================================
-- 0. Clean up any partial tables from previous attempts
-- ============================================================

DROP TABLE IF EXISTS campaign_messages CASCADE;
DROP TABLE IF EXISTS campaign_send_jobs CASCADE;
DROP TABLE IF EXISTS business_scheduling_insights CASCADE;
DROP TABLE IF EXISTS response_patterns CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS whatsapp_templates CASCADE;
DROP TABLE IF EXISTS default_templates CASCADE;

-- ============================================================
-- 1. Response Patterns for AI Scheduling
-- ============================================================

-- Tracks response patterns per contact per hour/day
-- Used by AI to calculate optimal send times
CREATE TABLE response_patterns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
    
    -- Time analysis
    hour_of_day INT CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
    day_of_week INT CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0=Sunday
    
    -- Response metrics
    messages_sent INT DEFAULT 0,
    messages_responded INT DEFAULT 0,
    total_response_time_seconds INT DEFAULT 0, -- Cumulative for average calculation
    
    -- Timestamps
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Unique constraint per business/contact/time slot
    UNIQUE(business_id, contact_id, hour_of_day, day_of_week)
);

-- Aggregate business-level scheduling insights
CREATE TABLE business_scheduling_insights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE UNIQUE NOT NULL,
    
    -- Best times JSON structure:
    -- {"weekday": {"best_hour": 9, "response_rate": 0.45}, "weekend": {"best_hour": 10}, "overall": {"best_hour": 9, "best_day": 1}}
    best_times JSONB DEFAULT '{}',
    
    -- AI-generated recommendation (human-readable)
    ai_recommendation TEXT,
    
    -- Confidence score (0.0 to 1.0)
    confidence_score DECIMAL(3,2) DEFAULT 0.0,
    
    -- Data maturity indicator
    total_messages_analyzed INT DEFAULT 0,
    total_responses_analyzed INT DEFAULT 0,
    
    -- Hourly heatmap data
    hourly_response_rates JSONB DEFAULT '{}',
    
    last_calculated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- 2. Bulk Sending Job Tracking
-- ============================================================

-- Campaign send jobs (for bulk sending with progress)
CREATE TABLE campaign_send_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE NOT NULL,
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    
    -- Job status
    status TEXT DEFAULT 'pending', -- pending, processing, completed, failed, cancelled
    total_recipients INT DEFAULT 0,
    sent_count INT DEFAULT 0,
    delivered_count INT DEFAULT 0,
    read_count INT DEFAULT 0,
    failed_count INT DEFAULT 0,
    
    -- Timing
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    estimated_completion_at TIMESTAMP WITH TIME ZONE,
    
    -- Error tracking
    errors JSONB DEFAULT '[]',
    
    -- Rate limiting
    messages_per_second INT DEFAULT 10,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Individual message tracking within a job
CREATE TABLE campaign_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES campaign_send_jobs(id) ON DELETE CASCADE NOT NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE NOT NULL,
    
    -- Message details
    external_message_id TEXT,
    message_content TEXT,
    
    -- Status tracking
    status TEXT DEFAULT 'pending',
    error_message TEXT,
    error_code TEXT,
    
    -- Timestamps
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    failed_at TIMESTAMP WITH TIME ZONE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- 3. WhatsApp Templates Library
-- ============================================================

-- WhatsApp message templates (Meta-approved)
CREATE TABLE whatsapp_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    
    -- Template identification
    template_name TEXT NOT NULL,
    category TEXT NOT NULL, -- MARKETING, UTILITY, AUTHENTICATION
    
    -- Content
    language TEXT DEFAULT 'fr',
    header_type TEXT,
    header_text TEXT,
    body TEXT NOT NULL,
    footer TEXT,
    
    -- Variables
    variables JSONB DEFAULT '[]',
    
    -- Buttons
    buttons JSONB DEFAULT '[]',
    
    -- Meta approval status
    meta_template_id TEXT,
    meta_status TEXT DEFAULT 'pending',
    rejection_reason TEXT,
    quality_score TEXT,
    
    -- Usage tracking
    times_used INT DEFAULT 0,
    last_used_at TIMESTAMP WITH TIME ZONE,
    
    -- Template status
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(business_id, template_name, language)
);

-- Pre-built default templates for new businesses
CREATE TABLE default_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    template_name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    language TEXT DEFAULT 'fr',
    
    header_type TEXT,
    header_text TEXT,
    body TEXT NOT NULL,
    footer TEXT,
    variables JSONB DEFAULT '[]',
    buttons JSONB DEFAULT '[]',
    
    -- For Togolese market optimization
    is_togo_optimized BOOLEAN DEFAULT false,
    description TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- 4. Product Catalog
-- ============================================================

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    
    -- Product details
    name TEXT NOT NULL,
    sku TEXT,
    description TEXT,
    price_xof INT NOT NULL,
    currency TEXT DEFAULT 'XOF',
    category TEXT,
    
    -- Media
    images JSONB DEFAULT '[]',
    video_url TEXT,
    
    -- WhatsApp catalog integration
    whatsapp_product_id TEXT,
    whatsapp_catalog_id TEXT,
    is_synced_to_whatsapp BOOLEAN DEFAULT false,
    last_synced_at TIMESTAMP WITH TIME ZONE,
    sync_status TEXT DEFAULT 'pending',
    sync_error TEXT,
    
    -- Inventory
    is_active BOOLEAN DEFAULT true,
    is_available BOOLEAN DEFAULT true,
    stock_quantity INT,
    low_stock_threshold INT DEFAULT 5,
    
    -- Additional metadata
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- 5. Indexes for Performance
-- ============================================================

CREATE INDEX idx_response_patterns_business ON response_patterns(business_id);
CREATE INDEX idx_response_patterns_contact ON response_patterns(contact_id);
CREATE INDEX idx_response_patterns_hour ON response_patterns(hour_of_day);
CREATE INDEX idx_response_patterns_day ON response_patterns(day_of_week);

CREATE INDEX idx_scheduling_insights_business ON business_scheduling_insights(business_id);

CREATE INDEX idx_campaign_send_jobs_campaign ON campaign_send_jobs(campaign_id);
CREATE INDEX idx_campaign_send_jobs_business ON campaign_send_jobs(business_id);
CREATE INDEX idx_campaign_send_jobs_status ON campaign_send_jobs(status);
CREATE INDEX idx_campaign_messages_job ON campaign_messages(job_id);
CREATE INDEX idx_campaign_messages_contact ON campaign_messages(contact_id);
CREATE INDEX idx_campaign_messages_status ON campaign_messages(status);

CREATE INDEX idx_whatsapp_templates_business ON whatsapp_templates(business_id);
CREATE INDEX idx_whatsapp_templates_category ON whatsapp_templates(category);
CREATE INDEX idx_whatsapp_templates_status ON whatsapp_templates(meta_status);
CREATE INDEX idx_whatsapp_templates_language ON whatsapp_templates(language);

CREATE INDEX idx_products_business ON products(business_id);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_whatsapp ON products(whatsapp_product_id);
CREATE INDEX idx_products_active ON products(is_active);

-- ============================================================
-- 6. Row Level Security (RLS) Policies
-- ============================================================

ALTER TABLE response_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_scheduling_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_send_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Response patterns policies
CREATE POLICY "Users can view their business response patterns"
    ON response_patterns FOR SELECT
    USING (
        business_id IN (
            SELECT id FROM businesses WHERE owner_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to response_patterns"
    ON response_patterns FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Scheduling insights policies
CREATE POLICY "Users can view their business scheduling insights"
    ON business_scheduling_insights FOR SELECT
    USING (
        business_id IN (
            SELECT id FROM businesses WHERE owner_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to business_scheduling_insights"
    ON business_scheduling_insights FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Campaign send jobs policies
CREATE POLICY "Users can view their campaign send jobs"
    ON campaign_send_jobs FOR SELECT
    USING (
        business_id IN (
            SELECT id FROM businesses WHERE owner_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to campaign_send_jobs"
    ON campaign_send_jobs FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Campaign messages policies
CREATE POLICY "Users can view their campaign messages"
    ON campaign_messages FOR SELECT
    USING (
        campaign_id IN (
            SELECT c.id FROM campaigns c
            JOIN businesses b ON b.id = c.business_id
            WHERE b.owner_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to campaign_messages"
    ON campaign_messages FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- WhatsApp templates policies
CREATE POLICY "Users can manage their whatsapp templates"
    ON whatsapp_templates FOR ALL
    USING (
        business_id IN (
            SELECT id FROM businesses WHERE owner_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to whatsapp_templates"
    ON whatsapp_templates FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Products policies
CREATE POLICY "Users can manage their products"
    ON products FOR ALL
    USING (
        business_id IN (
            SELECT id FROM businesses WHERE owner_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to products"
    ON products FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- ============================================================
-- 7. Insert Default Templates for Togolese Market
-- ============================================================

INSERT INTO default_templates (template_name, category, language, body, variables, is_togo_optimized, description) VALUES
('promo_flash', 'MARKETING', 'fr', 
 'Flash {{1}}! {{2}} à {{3}} FCFA au lieu de {{4}} FCFA. Offre valable jusqu''au {{5}}. Répondez OUI pour commander.',
 '[{"position": 1, "name": "product_name", "example": "iPhone 12"}, {"position": 2, "name": "product", "example": "cet iPhone"}, {"position": 3, "name": "sale_price", "example": "250000"}, {"position": 4, "name": "original_price", "example": "300000"}, {"position": 5, "name": "end_date", "example": "vendredi"}]',
 true, 'Promotion flash avec réduction'),

('relance_24h', 'MARKETING', 'fr',
 'Bonjour {{1}}, vous avez consulté nos {{2}} récemment. Souhaitez-vous plus d''informations ou passer commande?',
 '[{"position": 1, "name": "customer_name", "example": "Jean"}, {"position": 2, "name": "product_category", "example": "smartphones"}]',
 true, 'Relance client après consultation produit'),

('bienvenue', 'MARKETING', 'fr',
 'Bienvenue chez {{1}}! Merci de votre intérêt. Nous sommes là pour vous aider. Répondez à ce message pour toute question.',
 '[{"position": 1, "name": "business_name", "example": "TechShop Lomé"}]',
 true, 'Message de bienvenue pour nouveau contact'),

('nouveau_produit', 'MARKETING', 'fr',
 'Nouveauté! {{1}} est arrivé. {{2}} Découvrez-le maintenant: {{3}}',
 '[{"position": 1, "name": "product_name", "example": "iPhone 15"}, {"position": 2, "name": "description", "example": "Le smartphone le plus avancé."}, {"position": 3, "name": "link", "example": "https://wa.me/c/123456"}]',
 true, 'Annonce de nouveau produit'),

('offre_speciale', 'MARKETING', 'fr',
 '{{1}}, offre spéciale rien que pour vous! {{2}} à {{3}} FCFA. Cette offre expire dans {{4}} heures. Commandez maintenant!',
 '[{"position": 1, "name": "customer_name", "example": "Chère cliente"}, {"position": 2, "name": "product", "example": "Notre collection été"}, {"position": 3, "name": "price", "example": "15000"}, {"position": 4, "name": "hours", "example": "24"}]',
 true, 'Offre spéciale personnalisée'),

('merci_achat', 'UTILITY', 'fr',
 'Merci {{1}} pour votre commande! Votre {{2}} est en préparation. Vous serez notifié lors de l''expédition.',
 '[{"position": 1, "name": "customer_name", "example": "Jean"}, {"position": 2, "name": "product", "example": "iPhone 12"}]',
 true, 'Confirmation de commande'),

('confirmation_livraison', 'UTILITY', 'fr',
 'Bonjour {{1}}, votre commande est en route! Livraison prévue le {{2}}. Adresse: {{3}}.',
 '[{"position": 1, "name": "customer_name", "example": "Jean"}, {"position": 2, "name": "delivery_date", "example": "20 février"}, {"position": 3, "name": "address", "example": "Adidogomé"}]',
 true, 'Notification de livraison'),

('rappel_paiement', 'UTILITY', 'fr',
 'Rappel: votre commande de {{1}} est en attente de paiement. Montant: {{2}} FCFA. Paiement via T-Money ou Flooz au numéro {{3}}.',
 '[{"position": 1, "name": "product", "example": "iPhone 12"}, {"position": 2, "name": "amount", "example": "250000"}, {"position": 3, "name": "payment_number", "example": "90 XX XX XX"}]',
 true, 'Rappel de paiement avec options locales');

-- ============================================================
-- 8. Triggers for updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_campaign_send_jobs_updated_at
    BEFORE UPDATE ON campaign_send_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_whatsapp_templates_updated_at
    BEFORE UPDATE ON whatsapp_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 9. Comments for Documentation
-- ============================================================

COMMENT ON TABLE response_patterns IS 'Tracks message response patterns per contact per hour/day for AI scheduling optimization';
COMMENT ON TABLE business_scheduling_insights IS 'Aggregated scheduling insights and AI recommendations per business';
COMMENT ON TABLE campaign_send_jobs IS 'Bulk sending job tracking with progress and error handling';
COMMENT ON TABLE campaign_messages IS 'Individual message tracking within bulk send jobs';
COMMENT ON TABLE whatsapp_templates IS 'WhatsApp message templates with Meta approval status';
COMMENT ON TABLE default_templates IS 'Pre-built templates optimized for Togolese market';
COMMENT ON TABLE products IS 'Product catalog for WhatsApp Business catalog sync';
