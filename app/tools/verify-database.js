/**
 * Database Schema Verification Script
 * 
 * This script checks if the required tables exist in Supabase
 * and provides instructions for setting them up if missing.
 * 
 * Usage: node tools/verify-database.js
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env.local manually
function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(envPath)) {
    console.error('❌ .env.local file not found');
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
const supabaseKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  console.error('   Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const REQUIRED_TABLES = [
  'profiles',
  'businesses',
  'social_accounts',
  'contacts',
  'messages',
  'posts',
  'daily_stats',
  'subscriptions',
  'payments',
  'waitlist',
];

async function checkTableExists(tableName) {
  try {
    const { error } = await supabase
      .from(tableName)
      .select('id')
      .limit(1);
    
    // If error code is 42P01, table doesn't exist
    // If permission denied, table exists but RLS is blocking
    if (error) {
      if (error.code === '42P01' || error.message.includes('does not exist')) {
        return { exists: false, reason: 'Table does not exist' };
      }
      // RLS might be blocking, but table exists
      if (error.code === 'PGRST301' || error.message.includes('permission')) {
        return { exists: true, reason: 'Table exists (RLS protected)' };
      }
      return { exists: false, reason: error.message };
    }
    return { exists: true, reason: 'Table exists and accessible' };
  } catch (err) {
    return { exists: false, reason: err.message };
  }
}

async function main() {
  console.log('\n🔍 Visibiz AI - Database Schema Verification\n');
  console.log(`Supabase URL: ${supabaseUrl}\n`);
  console.log('Checking required tables...\n');

  const results = [];
  let allExist = true;

  for (const table of REQUIRED_TABLES) {
    const result = await checkTableExists(table);
    results.push({ table, ...result });
    
    const icon = result.exists ? '✅' : '❌';
    console.log(`  ${icon} ${table}: ${result.reason}`);
    
    if (!result.exists) {
      allExist = false;
    }
  }

  console.log('\n' + '='.repeat(50) + '\n');

  if (allExist) {
    console.log('✅ All required tables exist!\n');
    console.log('You can now test the business creation flow:');
    console.log('  1. Go to http://localhost:3001/login');
    console.log('  2. Log in or create an account');
    console.log('  3. Click "+ Nouvelle entreprise" on the dashboard');
    console.log('  4. Enter a business name and click "Créer"\n');
  } else {
    console.log('❌ Some tables are missing. Please run the migration in Supabase:\n');
    console.log('Steps to create the tables:');
    console.log('  1. Go to https://app.supabase.com');
    console.log('  2. Select your project');
    console.log('  3. Go to SQL Editor');
    console.log('  4. Copy the contents of: supabase/migrations/001_initial_schema.sql');
    console.log('  5. Paste and click "Run"\n');
    console.log('Or use the Supabase CLI:');
    console.log('  npx supabase db push\n');
  }

  // Test auth status
  console.log('='.repeat(50) + '\n');
  console.log('Testing authentication status...\n');
  
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.log('  ℹ️  No active session (this is expected for anonymous access)');
  } else if (session) {
    console.log(`  ✅ Active session for: ${session.user.email}`);
  } else {
    console.log('  ℹ️  No active session (this is expected for anonymous access)');
  }

  console.log('\n' + '='.repeat(50) + '\n');
}

main().catch(console.error);
