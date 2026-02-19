-- Migration 006: Bootstrap WhatsApp template tables if missing
-- Safe migration: does not drop data and only creates missing structures.

-- 1) Core templates table used by /api/templates
CREATE TABLE IF NOT EXISTS whatsapp_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    template_name TEXT NOT NULL,
    category TEXT NOT NULL,
    language TEXT DEFAULT 'fr',
    header_type TEXT,
    header_text TEXT,
    body TEXT NOT NULL,
    footer TEXT,
    variables JSONB DEFAULT '[]',
    buttons JSONB DEFAULT '[]',
    meta_template_id TEXT,
    meta_status TEXT DEFAULT 'pending',
    rejection_reason TEXT,
    quality_score TEXT,
    times_used INT DEFAULT 0,
    last_used_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Ensure expected columns exist when table was created partially.
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'fr';
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS header_type TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS header_text TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS body TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS footer TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS variables JSONB DEFAULT '[]';
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS buttons JSONB DEFAULT '[]';
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS meta_template_id TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS meta_status TEXT DEFAULT 'pending';
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS quality_score TEXT;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS times_used INT DEFAULT 0;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT false;
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE whatsapp_templates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_whatsapp_templates_business ON whatsapp_templates(business_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_templates_category ON whatsapp_templates(category);
CREATE INDEX IF NOT EXISTS idx_whatsapp_templates_status ON whatsapp_templates(meta_status);
CREATE INDEX IF NOT EXISTS idx_whatsapp_templates_language ON whatsapp_templates(language);
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_templates_business_name_language
    ON whatsapp_templates(business_id, template_name, language);

-- 2) Default templates table used by /api/templates/default
CREATE TABLE IF NOT EXISTS default_templates (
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
    is_togo_optimized BOOLEAN DEFAULT false,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'fr';
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS header_type TEXT;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS header_text TEXT;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS body TEXT;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS footer TEXT;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS variables JSONB DEFAULT '[]';
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS buttons JSONB DEFAULT '[]';
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS is_togo_optimized BOOLEAN DEFAULT false;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE default_templates ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 3) RLS for custom templates
ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'whatsapp_templates'
          AND policyname = 'Users can manage their whatsapp templates'
    ) THEN
        CREATE POLICY "Users can manage their whatsapp templates"
            ON whatsapp_templates
            FOR ALL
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
          AND tablename = 'whatsapp_templates'
          AND policyname = 'Service role full access to whatsapp_templates'
    ) THEN
        CREATE POLICY "Service role full access to whatsapp_templates"
            ON whatsapp_templates
            FOR ALL
            USING (auth.jwt() ->> 'role' = 'service_role');
    END IF;
END $$;

-- 4) updated_at trigger for templates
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
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'update_whatsapp_templates_updated_at'
    ) THEN
        CREATE TRIGGER update_whatsapp_templates_updated_at
            BEFORE UPDATE ON whatsapp_templates
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- 5) Seed a few default templates (idempotent)
INSERT INTO default_templates (
    template_name, category, language, body, variables, is_togo_optimized, description
)
SELECT
    'promo_flash',
    'MARKETING',
    'fr',
    'Flash {{1}}! {{2}} a {{3}} FCFA au lieu de {{4}} FCFA. Offre valable jusqu''au {{5}}.',
    '[{"position":1,"name":"product_name"},{"position":2,"name":"product"},{"position":3,"name":"sale_price"},{"position":4,"name":"original_price"},{"position":5,"name":"end_date"}]'::jsonb,
    true,
    'Promotion flash avec reduction'
WHERE NOT EXISTS (
    SELECT 1 FROM default_templates WHERE template_name = 'promo_flash'
);

INSERT INTO default_templates (
    template_name, category, language, body, variables, is_togo_optimized, description
)
SELECT
    'relance_24h',
    'MARKETING',
    'fr',
    'Bonjour {{1}}, vous avez consulte nos {{2}}. Souhaitez-vous plus d informations ?',
    '[{"position":1,"name":"customer_name"},{"position":2,"name":"product_category"}]'::jsonb,
    true,
    'Relance client apres consultation'
WHERE NOT EXISTS (
    SELECT 1 FROM default_templates WHERE template_name = 'relance_24h'
);

INSERT INTO default_templates (
    template_name, category, language, body, variables, is_togo_optimized, description
)
SELECT
    'bienvenue',
    'MARKETING',
    'fr',
    'Bienvenue chez {{1}}! Merci de votre interet. Repondez a ce message pour toute question.',
    '[{"position":1,"name":"business_name"}]'::jsonb,
    true,
    'Message de bienvenue'
WHERE NOT EXISTS (
    SELECT 1 FROM default_templates WHERE template_name = 'bienvenue'
);

INSERT INTO default_templates (
    template_name, category, language, body, variables, is_togo_optimized, description
)
SELECT
    'merci_achat',
    'UTILITY',
    'fr',
    'Merci {{1}} pour votre commande! Votre {{2}} est en preparation.',
    '[{"position":1,"name":"customer_name"},{"position":2,"name":"product"}]'::jsonb,
    true,
    'Confirmation de commande'
WHERE NOT EXISTS (
    SELECT 1 FROM default_templates WHERE template_name = 'merci_achat'
);

-- 6) Ask PostgREST to reload schema cache immediately
NOTIFY pgrst, 'reload schema';
