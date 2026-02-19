-- Document: SQL Migrations for Visibiz AI Database
-- Execute this in Supabase SQL Editor (https://app.supabase.com/project/YOUR_PROJECT/sql)

-- 1. Create profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    phone TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create businesses table
CREATE TABLE IF NOT EXISTS businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    slug TEXT UNIQUE,
    description TEXT,
    phone TEXT,
    city TEXT DEFAULT 'Lomé',
    country TEXT DEFAULT 'TG',
    timezone TEXT DEFAULT 'Africa/Lome',
    plan TEXT DEFAULT 'free', -- free, start, growth
    status TEXT DEFAULT 'active', -- active, suspended, deleted
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create social_accounts table
CREATE TABLE IF NOT EXISTS social_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    platform TEXT NOT NULL, -- whatsapp, facebook, tiktok
    account_id TEXT NOT NULL,
    account_name TEXT,
    access_token TEXT, -- chiffré en production
    refresh_token TEXT,
    token_expires_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}',
    connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(business_id, platform, account_id)
);

-- 4. Create contacts table
CREATE TABLE IF NOT EXISTS contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    platform TEXT NOT NULL, -- whatsapp, facebook, tiktok
    external_id TEXT,
    name TEXT,
    phone TEXT,
    email TEXT,
    profile_picture_url TEXT,
    notes TEXT,
    tags TEXT[] DEFAULT '{}'::TEXT[],
    segment TEXT DEFAULT 'new', -- new, warm, hot, inactive
    first_contact_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_contact_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(business_id, external_id, platform)
);

-- 5. Create messages table
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
    social_account_id UUID REFERENCES social_accounts(id) ON DELETE SET NULL,
    platform TEXT NOT NULL,
    direction TEXT NOT NULL, -- inbound, outbound
    message_type TEXT DEFAULT 'text', -- text, image, video, audio, file
    content TEXT,
    media_url TEXT,
    media_type TEXT,
    status TEXT DEFAULT 'sent', -- sent, delivered, read, failed
    external_message_id TEXT,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Create posts table
CREATE TABLE IF NOT EXISTS posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    social_account_id UUID REFERENCES social_accounts(id) ON DELETE SET NULL,
    platform TEXT NOT NULL, -- whatsapp, facebook, tiktok
    post_type TEXT NOT NULL, -- reel, story, feed, carousel
    content TEXT NOT NULL,
    media_url TEXT,
    media_type TEXT,
    hashtags TEXT[] DEFAULT '{}'::TEXT[],
    mentions TEXT[] DEFAULT '{}'::TEXT[],
    status TEXT DEFAULT 'draft', -- draft, scheduled, published, archived
    scheduled_at TIMESTAMP WITH TIME ZONE,
    published_at TIMESTAMP WITH TIME ZONE,
    external_post_id TEXT,
    engagement_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Create daily_stats table (pour analytics simplifiées)
CREATE TABLE IF NOT EXISTS daily_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    stats_date DATE NOT NULL,
    platform TEXT NOT NULL,
    messages_received INT DEFAULT 0,
    messages_sent INT DEFAULT 0,
    new_contacts INT DEFAULT 0,
    post_engagements INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(business_id, stats_date, platform)
);

-- 8. Create subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL UNIQUE,
    plan_type TEXT NOT NULL, -- free, start, growth
    status TEXT DEFAULT 'active', -- active, paused, cancelled
    current_period_start TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    current_period_end TIMESTAMP WITH TIME ZONE DEFAULT NOW() + INTERVAL '1 month',
    auto_renew BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    cancelled_at TIMESTAMP WITH TIME ZONE
);

-- 9. Create payments table
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
    subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
    amount_xof INT NOT NULL,
    currency TEXT DEFAULT 'XOF',
    provider TEXT NOT NULL, -- tmoney, flooz, manual, paystack
    provider_transaction_id TEXT,
    provider_reference TEXT,
    status TEXT DEFAULT 'pending', -- pending, processing, success, failed, refunded
    failure_reason TEXT,
    paid_at TIMESTAMP WITH TIME ZONE,
    refunded_at TIMESTAMP WITH TIME ZONE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 10. Create waitlist table (MVP-specific)
CREATE TABLE IF NOT EXISTS waitlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    business_name TEXT NOT NULL,
    whatsapp_number TEXT,
    business_type TEXT,
    status TEXT DEFAULT 'pending', -- pending, invited, activated, declined
    invited_at TIMESTAMP WITH TIME ZONE,
    activated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_businesses_owner ON businesses(owner_id);
CREATE INDEX idx_businesses_plan ON businesses(plan);
CREATE INDEX idx_social_accounts_business ON social_accounts(business_id);
CREATE INDEX idx_social_accounts_platform ON social_accounts(platform);
CREATE INDEX idx_contacts_business ON contacts(business_id);
CREATE INDEX idx_contacts_segment ON contacts(segment);
CREATE INDEX idx_messages_business ON messages(business_id);
CREATE INDEX idx_messages_contact ON messages(contact_id);
CREATE INDEX idx_messages_platform ON messages(platform);
CREATE INDEX idx_messages_sent_at ON messages(sent_at);
CREATE INDEX idx_posts_business ON posts(business_id);
CREATE INDEX idx_posts_platform ON posts(platform);
CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_daily_stats_business_date ON daily_stats(business_id, stats_date);
CREATE INDEX idx_subscriptions_business ON subscriptions(business_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_payments_business ON payments(business_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_waitlist_email ON waitlist(email);
CREATE INDEX idx_waitlist_status ON waitlist(status);

-- Enable Row Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for businesses (users can only see their own)
CREATE POLICY "Users can view their own businesses"
    ON businesses FOR SELECT
    USING (owner_id = auth.uid());

CREATE POLICY "Users can insert their own businesses"
    ON businesses FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update their own businesses"
    ON businesses FOR UPDATE
    USING (owner_id = auth.uid());

-- RLS Policies for social_accounts
CREATE POLICY "Users can manage social accounts for their businesses"
    ON social_accounts FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = social_accounts.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for contacts
CREATE POLICY "Users can manage contacts for their businesses"
    ON contacts FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = contacts.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for messages
CREATE POLICY "Users can view messages from their businesses"
    ON messages FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = messages.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert messages for their businesses"
    ON messages FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = messages.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

CREATE POLICY "Users can update messages for their businesses"
    ON messages FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = messages.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for profiles (users can manage their own profile)
CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (id = auth.uid());

CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (id = auth.uid());

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (id = auth.uid());

-- RLS Policies for posts (users can manage posts for their businesses)
CREATE POLICY "Users can manage posts for their businesses"
    ON posts FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = posts.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for daily_stats (users can view stats for their businesses)
CREATE POLICY "Users can view daily_stats for their businesses"
    ON daily_stats FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = daily_stats.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for subscriptions (users can view subscriptions for their businesses)
CREATE POLICY "Users can view subscriptions for their businesses"
    ON subscriptions FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = subscriptions.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for payments (users can view payments for their businesses)
CREATE POLICY "Users can view payments for their businesses"
    ON payments FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = payments.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- RLS Policies for waitlist (anonymous users can insert, no read access)
CREATE POLICY "Anyone can insert into waitlist"
    ON waitlist FOR INSERT
    WITH CHECK (true);

-- Log date triggers (auto update updated_at)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_businesses_updated_at BEFORE UPDATE ON businesses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_social_accounts_updated_at BEFORE UPDATE ON social_accounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_contacts_updated_at BEFORE UPDATE ON contacts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_posts_updated_at BEFORE UPDATE ON posts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seed with admin user (optional - comment out for production)
-- INSERT INTO auth.users (email, password, user_metadata)
-- VALUES ('admin@visibiz.ai', 'REPLACE_WITH_HASHED_PASSWORD', '{"is_admin": true}');
