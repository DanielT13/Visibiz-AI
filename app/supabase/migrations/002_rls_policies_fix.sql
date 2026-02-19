-- Document: RLS Policies Fix for Visibiz AI Database
-- Execute this in Supabase SQL Editor AFTER running 001_initial_schema.sql
-- This fixes missing RLS policies identified during security audit

-- ============================================================================
-- ISSUE 1: waitlist table has NO RLS enabled
-- Anyone can read all waitlist entries (emails, phone numbers, etc.)
-- ============================================================================

-- Enable RLS on waitlist (CRITICAL SECURITY FIX)
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;

-- Allow anonymous inserts (for landing page waitlist form)
-- This policy already exists but let's make sure it's correct
DO $$
BEGIN
    -- Drop existing policy if it exists
    DROP POLICY IF EXISTS "Anyone can insert into waitlist" ON waitlist;
END $$;

CREATE POLICY "Anyone can insert into waitlist"
    ON waitlist FOR INSERT
    WITH CHECK (true);

-- No one can read waitlist entries (not even authenticated users)
-- Only service role should be able to read (for admin purposes)
CREATE POLICY "No direct read access to waitlist"
    ON waitlist FOR SELECT
    USING (false);

-- No updates or deletes from frontend
CREATE POLICY "No direct update to waitlist"
    ON waitlist FOR UPDATE
    USING (false);

CREATE POLICY "No direct delete from waitlist"
    ON waitlist FOR DELETE
    USING (false);

-- ============================================================================
-- ISSUE 2: daily_stats missing INSERT policy
-- Stats are usually inserted by system/edge functions
-- ============================================================================

-- Allow service role to insert stats (for background jobs)
-- For now, we'll allow authenticated users to insert for their businesses
-- This can be restricted later when Edge Functions are implemented
CREATE POLICY "Users can insert daily_stats for their businesses"
    ON daily_stats FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = daily_stats.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to update stats for their businesses (for corrections)
CREATE POLICY "Users can update daily_stats for their businesses"
    ON daily_stats FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = daily_stats.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- ============================================================================
-- ISSUE 3: subscriptions missing INSERT and UPDATE policies
-- ============================================================================

-- Allow users to create subscriptions for their businesses
CREATE POLICY "Users can insert subscriptions for their businesses"
    ON subscriptions FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = subscriptions.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to update subscriptions for their businesses
CREATE POLICY "Users can update subscriptions for their businesses"
    ON subscriptions FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = subscriptions.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- ============================================================================
-- ISSUE 4: payments missing INSERT policy
-- ============================================================================

-- Allow users to create payment records for their businesses
CREATE POLICY "Users can insert payments for their businesses"
    ON payments FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = payments.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to update payments for their businesses (for status tracking)
CREATE POLICY "Users can update payments for their businesses"
    ON payments FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = payments.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- ============================================================================
-- ADDITIONAL: Delete policies for data management
-- ============================================================================

-- Allow users to delete their contacts
CREATE POLICY "Users can delete contacts for their businesses"
    ON contacts FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = contacts.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to delete messages
CREATE POLICY "Users can delete messages for their businesses"
    ON messages FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = messages.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to delete posts
CREATE POLICY "Users can delete posts for their businesses"
    ON posts FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = posts.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to delete social accounts (disconnect)
CREATE POLICY "Users can delete social accounts for their businesses"
    ON social_accounts FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM businesses
            WHERE businesses.id = social_accounts.business_id
            AND businesses.owner_id = auth.uid()
        )
    );

-- Allow users to delete their businesses (cascade will handle related data)
CREATE POLICY "Users can delete their own businesses"
    ON businesses FOR DELETE
    USING (owner_id = auth.uid());

-- ============================================================================
-- VERIFICATION: Query to check all RLS policies
-- ============================================================================

-- Run this query to verify all policies are in place:
-- SELECT 
--     schemaname, 
--     tablename, 
--     policyname, 
--     permissive, 
--     roles, 
--     cmd, 
--     qual, 
--     with_check
-- FROM pg_policies 
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;

-- ============================================================================
-- NOTES FOR PRODUCTION
-- ============================================================================

-- 1. For production, consider using service_role for:
--    - Inserting daily_stats (from Edge Functions)
--    - Managing subscriptions (from payment webhooks)
--    - Managing payments (from payment webhooks)
--
-- 2. The waitlist table should only be writable by anonymous users
--    and readable only by service_role (admin dashboard)
--
-- 3. Consider adding audit logging for sensitive operations:
--    - Payment status changes
--    - Subscription changes
--    - Business deletions
