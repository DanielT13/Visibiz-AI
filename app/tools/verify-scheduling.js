/**
 * Verification Script for Phase 1 Implementation
 * 
 * Run with: node tools/verify-scheduling.js
 * 
 * This script checks:
 * 1. Database migration files exist
 * 2. API endpoints are properly structured
 * 3. TypeScript types are defined
 * 4. Frontend components exist
 */

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')

// Colors for console output
const colors = {
    reset: '\x1b[0m',
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
}

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`)
}

function checkFileExists(filePath, description) {
    const fullPath = path.join(ROOT, filePath)
    if (fs.existsSync(fullPath)) {
        log(`  [OK] ${description}`, 'green')
        return true
    } else {
        log(`  [MISSING] ${description}`, 'red')
        log(`    Expected: ${filePath}`, 'yellow')
        return false
    }
}

function checkFileContains(filePath, searchStrings, description) {
    const fullPath = path.join(ROOT, filePath)
    if (!fs.existsSync(fullPath)) {
        log(`  [MISSING] ${description}`, 'red')
        return false
    }

    const content = fs.readFileSync(fullPath, 'utf-8')
    const missing = searchStrings.filter(s => !content.includes(s))

    if (missing.length === 0) {
        log(`  [OK] ${description}`, 'green')
        return true
    } else {
        log(`  [PARTIAL] ${description}`, 'yellow')
        missing.forEach(s => log(`    Missing: "${s}"`, 'yellow'))
        return false
    }
}

console.log('\n========================================')
log('Phase 1 Implementation Verification', 'blue')
console.log('========================================\n')

let totalChecks = 0
let passedChecks = 0

// 1. Database Migration
log('\n1. Database Migration', 'blue')
totalChecks++
if (checkFileExists(
    'supabase/migrations/004_scheduling_patterns.sql',
    'Scheduling migration file'
)) {
    totalChecks++
    if (checkFileContains(
        'supabase/migrations/004_scheduling_patterns.sql',
        ['response_patterns', 'business_scheduling_insights', 'campaign_send_jobs', 'whatsapp_templates', 'products'],
        'Required tables defined'
    )) {
        passedChecks++
    }
    passedChecks++
}

totalChecks++
if (checkFileExists(
    'supabase/migrations/007_scheduled_messages_queue.sql',
    'Scheduled queue migration file'
)) {
    totalChecks++
    if (checkFileContains(
        'supabase/migrations/007_scheduled_messages_queue.sql',
        ['scheduled_messages', 'claim_due_scheduled_messages', 'retrying'],
        'Scheduled queue structures defined'
    )) {
        passedChecks++
    }
    passedChecks++
}

// 2. AI Scheduling Algorithm
log('\n2. AI Scheduling Algorithm', 'blue')
totalChecks++
if (checkFileExists('lib/ai.ts', 'AI service file')) {
    totalChecks++
    if (checkFileContains(
        'lib/ai.ts',
        ['calculateBestSendTime', 'SchedulingRecommendation', 'getSchedulingInsights'],
        'Scheduling functions defined'
    )) {
        passedChecks++
    }
    passedChecks++
}

// 3. API Endpoints
log('\n3. API Endpoints', 'blue')

totalChecks++
if (checkFileExists('app/api/scheduling/best-times/route.ts', 'Best times endpoint')) {
    passedChecks++
}

totalChecks++
if (checkFileExists('app/api/scheduling/smart-schedule/route.ts', 'Smart schedule endpoint')) {
    passedChecks++
}

totalChecks++
if (checkFileExists('app/api/campaigns/[id]/bulk-send/route.ts', 'Bulk send endpoint')) {
    passedChecks++
}

// 4. Bulk Sending Service
log('\n4. Bulk Sending Service', 'blue')
totalChecks++
if (checkFileExists('lib/bulk-sending.ts', 'Bulk sending service')) {
    totalChecks++
    if (checkFileContains(
        'lib/bulk-sending.ts',
        ['startBulkSendJob', 'processBulkSendJob', 'getJobProgress', 'cancelJob'],
        'Bulk sending functions defined'
    )) {
        passedChecks++
    }
    passedChecks++
}

totalChecks++
if (checkFileExists('lib/scheduled-messages.ts', 'Scheduled queue service')) {
    totalChecks++
    if (checkFileContains(
        'lib/scheduled-messages.ts',
        ['queueCampaignForScheduledDispatch', 'processScheduledMessageQueue', 'cancelScheduledCampaignMessage'],
        'Queue service functions defined'
    )) {
        passedChecks++
    }
    passedChecks++
}

// 5. TypeScript Types
log('\n5. TypeScript Types', 'blue')
totalChecks++
if (checkFileExists('types/scheduling.ts', 'Scheduling types file')) {
    totalChecks++
    if (checkFileContains(
        'types/scheduling.ts',
        ['SchedulingRecommendation', 'CampaignSendJob', 'WhatsAppTemplate', 'Product'],
        'Required types defined'
    )) {
        passedChecks++
    }
    passedChecks++
}

// 6. Frontend Components
log('\n6. Frontend Components', 'blue')

totalChecks++
if (checkFileExists('components/campaigns/SmartScheduleButton.tsx', 'Smart schedule component')) {
    passedChecks++
}

totalChecks++
if (checkFileExists('components/campaigns/SendProgress.tsx', 'Send progress component')) {
    passedChecks++
}

totalChecks++
if (checkFileExists('components/campaigns/TemplateSelector.tsx', 'Template selector component')) {
    passedChecks++
}

// Summary
console.log('\n========================================')
log('Summary', 'blue')
console.log('========================================')
log(`Total checks: ${totalChecks}`, 'reset')
log(`Passed: ${passedChecks}`, 'green')
log(`Failed: ${totalChecks - passedChecks}`, 'red')

const percentage = Math.round((passedChecks / totalChecks) * 100)
if (percentage === 100) {
    log(`\nAll checks passed! ${percentage}%`, 'green')
} else if (percentage >= 80) {
    log(`\nMost checks passed. ${percentage}%`, 'yellow')
} else {
    log(`\nMany checks failed. ${percentage}%`, 'red')
}

console.log('\n')

// Exit with appropriate code
process.exit(percentage === 100 ? 0 : 1)
