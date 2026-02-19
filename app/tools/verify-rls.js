/**
 * RLS Policies Verification Script
 * 
 * This script checks if Row Level Security is properly configured
 * for all tables in the Visibiz AI database.
 * 
 * Usage: node tools/verify-rls.js
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env.local manually
function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(envPath)) {
    console.error('[31m[1mCross Mark (U+274C, bold variant) .env.local file not found');
    process.exit(1);
  }
  
  const envContent = fs.readFileSync(envPath, 'utf8');
  const envVars = {};
  
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && valueParts.length > 0) {
        envVars[key.trim()] = valueParts.join('=').trim();
      }
    }
  });
  
  return envVars;
}

const env = loadEnvFile();
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = env.SUPABASE_SERVICE_ROLE_KEY; // Optional, for deeper checks

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables');
  console.error('   Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in .env.local');
  process.exit(1);
}

// Create anon client (simulates regular user)
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Table configuration for RLS checks
const TABLE_CONFIG = {
  profiles: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: false },
    description: 'User profiles - users can only access their own profile'
  },
  businesses: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: 'own' },
    description: 'Businesses - owners can manage their own businesses'
  },
  social_accounts: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: 'own' },
    description: 'Social accounts - managed through business ownership'
  },
  contacts: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: 'own' },
    description: 'Contacts - managed through business ownership'
  },
  messages: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: 'own' },
    description: 'Messages - managed through business ownership'
  },
  posts: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: 'own' },
    description: 'Posts - managed through business ownership'
  },
  daily_stats: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: false },
    description: 'Daily stats - managed through business ownership'
  },
  subscriptions: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: false },
    description: 'Subscriptions - managed through business ownership'
  },
  payments: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: false, update: false, delete: false },
    authenticatedAccess: { select: 'own', insert: 'own', update: 'own', delete: false },
    description: 'Payments - managed through business ownership'
  },
  waitlist: {
    rlsEnabled: true,
    anonymousAccess: { select: false, insert: true, update: false, delete: false },
    authenticatedAccess: { select: false, insert: true, update: false, delete: false },
    description: 'Waitlist - anonymous inserts only, no read access'
  }
};

// Test anonymous access to a table
async function testAnonymousAccess(tableName, operation) {
  try {
    let result;
    switch (operation) {
      case 'select':
        result = await supabase.from(tableName).select('id').limit(1);
        break;
      case 'insert':
        // We don't actually insert, just check if we get permission error
        result = await supabase.from(tableName).select('id').limit(1);
        break;
      default:
        result = { error: null };
    }
    
    // If we get data without error, access is granted
    if (!result.error) {
      return { granted: true, reason: 'Access granted (or table empty)' };
    }
    
    // Check for specific error types
    if (result.error.code === 'PGRST301' || 
        result.error.message.includes('permission') ||
        result.error.message.includes('policy')) {
      return { granted: false, reason: 'Blocked by RLS policy' };
    }
    
    if (result.error.code === '42P01') {
      return { granted: false, reason: 'Table does not exist' };
    }
    
    return { granted: false, reason: result.error.message };
  } catch (err) {
    return { granted: false, reason: err.message };
  }
}

// Check if RLS is enabled on a table
async function checkRLSEnabled(tableName) {
  try {
    // Try to access the table - if RLS is enabled and no policy allows access,
    // we should get a permission error
    const { error } = await supabase.from(tableName).select('id').limit(1);
    
    if (!error) {
      // Either RLS is not enabled, or there's a policy allowing anonymous read
      // We need to check the table configuration
      const config = TABLE_CONFIG[tableName];
      if (config && config.anonymousAccess.select === false) {
        // If anonymous should NOT have access but we got no error,
        // RLS might not be properly configured
        return { enabled: 'unknown', reason: 'No error but anonymous should not have access' };
      }
      return { enabled: true, reason: 'RLS enabled with appropriate policy' };
    }
    
    if (error.code === 'PGRST301' || error.message.includes('permission')) {
      return { enabled: true, reason: 'RLS is blocking anonymous access' };
    }
    
    if (error.code === '42P01') {
      return { enabled: false, reason: 'Table does not exist' };
    }
    
    return { enabled: 'unknown', reason: error.message };
  } catch (err) {
    return { enabled: false, reason: err.message };
  }
}

async function main() {
  console.log('\nVisibiz AI - RLS Policies Verification\n');
  console.log('Supabase URL:', supabaseUrl, '\n');
  console.log('Checking Row Level Security configuration...\n');
  console.log('='.repeat(60), '\n');

  const results = [];
  let allTablesExist = true;
  let allRLSEnabled = true;

  // Check each table
  for (const [tableName, config] of Object.entries(TABLE_CONFIG)) {
    console.log('Table:', tableName);
    console.log('  Description:', config.description);
    
    // Check if table exists and RLS is enabled
    const rlsCheck = await checkRLSEnabled(tableName);
    console.log('  RLS Status:', rlsCheck.enabled === true ? 'Enabled' : rlsCheck.enabled === false ? 'Disabled/Missing' : 'Unknown');
    console.log('  Reason:', rlsCheck.reason);
    
    if (rlsCheck.enabled === false) {
      allTablesExist = false;
      allRLSEnabled = false;
    } else if (rlsCheck.enabled !== true) {
      allRLSEnabled = false;
    }
    
    // Test anonymous SELECT access
    const selectTest = await testAnonymousAccess(tableName, 'select');
    const expectedSelect = config.anonymousAccess.select;
    const selectOk = selectTest.granted === expectedSelect;
    console.log('  Anonymous SELECT:', selectTest.granted ? 'Allowed' : 'Blocked', 
                selectOk ? '(correct)' : '(WARNING: expected ' + (expectedSelect ? 'Allowed' : 'Blocked') + ')');
    
    results.push({
      table: tableName,
      rlsEnabled: rlsCheck.enabled,
      selectTest: selectTest.granted,
      selectExpected: expectedSelect,
      selectOk
    });
    
    console.log('');
  }

  console.log('='.repeat(60), '\n');
  
  // Summary
  if (allTablesExist && allRLSEnabled) {
    console.log('All tables have RLS enabled!\n');
  } else {
    console.log('Some tables are missing or RLS is not properly configured.\n');
  }

  // Check for potential issues
  const issues = results.filter(r => !r.selectOk);
  if (issues.length > 0) {
    console.log('Potential RLS policy issues detected:\n');
    issues.forEach(issue => {
      console.log('  - ' + issue.table + ': Anonymous SELECT is ' + (issue.selectTest ? 'allowed' : 'blocked') + 
                  ' but should be ' + (issue.selectExpected ? 'allowed' : 'blocked'));
    });
    console.log('');
  }

  // Instructions
  console.log('To apply RLS policies, run the migration in Supabase SQL Editor:\n');
  console.log('  1. Go to https://app.supabase.com');
  console.log('  2. Select your project');
  console.log('  3. Go to SQL Editor');
  console.log('  4. Run: supabase/migrations/001_initial_schema.sql');
  console.log('  5. Run: supabase/migrations/002_rls_policies_fix.sql\n');
  
  // Verification query
  console.log('To verify policies in Supabase SQL Editor, run:\n');
  console.log('  SELECT schemaname, tablename, policyname, permissive, roles, cmd');
  console.log('  FROM pg_policies');
  console.log('  WHERE schemaname = \'public\'');
  console.log('  ORDER BY tablename, policyname;\n');

  console.log('='.repeat(60), '\n');
}

main().catch(console.error);