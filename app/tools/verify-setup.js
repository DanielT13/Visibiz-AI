#!/usr/bin/env node

/**
 * verify-setup.js
 * 
 * Validates Visibiz AI project configuration and setup.
 * Run this after cloning to verify everything is in place.
 * 
 * Usage:
 *   node tools/verify-setup.js
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const appDir = path.join(rootDir, 'app');

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
  bold: '\x1b[1m',
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

function check(name, fn) {
  try {
    const result = fn();
    if (result) {
      log(`  ✓ ${name}`, 'green');
      return true;
    } else {
      log(`  ✗ ${name}`, 'red');
      return false;
    }
  } catch (err) {
    log(`  ✗ ${name} (${err.message})`, 'red');
    return false;
  }
}

function fileExists(filePath) {
  return fs.existsSync(filePath);
}

function fileHasContent(filePath, searchStr) {
  if (!fs.existsSync(filePath)) return false;
  const content = fs.readFileSync(filePath, 'utf8');
  return content.includes(searchStr);
}

// Start verification
log('\n╔══════════════════════════════════════╗', 'blue');
log('║   Visibiz AI Setup Verification      ║', 'blue');
log('╚══════════════════════════════════════╝\n', 'blue');

let passCount = 0;
let totalCount = 0;

// Section 1: Core Files
log('1. Core Project Files:', 'bold');
const coreFiles = [
  ('package.json', path.join(appDir, 'package.json')),
  ('tsconfig.json', path.join(appDir, 'tsconfig.json')),
  ('next.config.js', path.join(appDir, 'next.config.js')),
];
coreFiles.forEach(([name, filePath]) => {
  totalCount++;
  if (check(name, () => fileExists(filePath))) passCount++;
});

// Section 2: Environment
log('\n2. Environment Configuration:', 'bold');
const envChecks = [
  ['.env.local', () => fileExists(path.join(appDir, '.env.local'))],
  ['NEXT_PUBLIC_SUPABASE_URL set', () => fileHasContent(path.join(appDir, '.env.local'), 'NEXT_PUBLIC_SUPABASE_URL')],
  ['NEXT_PUBLIC_SUPABASE_ANON_KEY set', () => fileHasContent(path.join(appDir, '.env.local'), 'NEXT_PUBLIC_SUPABASE_ANON_KEY')],
];
envChecks.forEach(([name, fn]) => {
  totalCount++;
  if (check(name, fn)) passCount++;
});

// Section 3: Components
log('\n3. UI Components:', 'bold');
const components = [
  ('OptimizedImage', path.join(appDir, 'components/ui/OptimizedImage.tsx')),
  ('Header', path.join(appDir, 'components/layout/Header.tsx')),
  ('Footer', path.join(appDir, 'components/layout/Footer.tsx')),
  ('LoginForm', path.join(appDir, 'components/auth/LoginForm.tsx')),
  ('RegisterForm', path.join(appDir, 'components/auth/RegisterForm.tsx')),
];
components.forEach(([name, filePath]) => {
  totalCount++;
  if (check(name, () => fileExists(filePath))) passCount++;
});

// Section 4: Pages & App Structure
log('\n4. Pages & Routes:', 'bold');
const pages = [
  ('Landing page', path.join(appDir, 'app/page.tsx')),
  ('Layout', path.join(appDir, 'app/layout.tsx')),
  ('Auth layout', path.join(appDir, 'app/(auth)/layout.tsx')),
  ('Login page', path.join(appDir, 'app/(auth)/login/page.tsx')),
  ('Register page', path.join(appDir, 'app/(auth)/register/page.tsx')),
  ('Dashboard', path.join(appDir, 'app/(dashboard)/dashboard/page.tsx')),
];
pages.forEach(([name, filePath]) => {
  totalCount++;
  if (check(name, () => fileExists(filePath))) passCount++;
});

// Section 5: APIs & Backend
log('\n5. API Routes & Services:', 'bold');
const apis = [
  ('Waitlist API', path.join(appDir, 'app/api/waitlist/route.ts')),
  ('Supabase client', path.join(appDir, 'lib/supabase.ts')),
  ('Auth context', path.join(appDir, 'lib/auth-context.tsx')),
];
apis.forEach(([name, filePath]) => {
  totalCount++;
  if (check(name, () => fileExists(filePath))) passCount++;
});

// Section 6: Styling
log('\n6. Styling & CSS:', 'bold');
const styling = [
  ('Global styles', path.join(appDir, 'app/globals.css')),
  ('Tailwind config', path.join(appDir, 'tailwind.config.ts')),
  ('PostCSS config', path.join(appDir, 'postcss.config.js')),
];
styling.forEach(([name, filePath]) => {
  totalCount++;
  if (check(name, () => fileExists(filePath))) passCount++;
});

// Section 7: Image Optimization Tools
log('\n7. Image Optimization Tools:', 'bold');
const tools = [
  ('convert-images.js script', path.join(appDir, 'tools/convert-images.js')),
  ('replace-imgs.js script', path.join(appDir, 'tools/replace-imgs.js')),
  ('replace-imgs-preview.js', path.join(appDir, 'tools/replace-imgs-preview.js')),
  ('IMAGE_WORKFLOW.md', path.join(appDir, 'tools/IMAGE_WORKFLOW.md')),
  ('tools/README.md', path.join(appDir, 'tools/README.md')),
];
tools.forEach(([name, filePath]) => {
  totalCount++;
  if (check(name, () => fileExists(filePath))) passCount++;
});

// Section 8: Package.json Scripts
log('\n8. NPM Scripts Configured:', 'bold');
const packageJsonPath = path.join(appDir, 'package.json');
const pkgScripts = [
  ('dev', () => fileHasContent(packageJsonPath, '"dev"')),
  ('build', () => fileHasContent(packageJsonPath, '"build"')),
  ('start', () => fileHasContent(packageJsonPath, '"start"')),
  ('optimize-images', () => fileHasContent(packageJsonPath, '"optimize-images"')),
  ('replace-imgs', () => fileHasContent(packageJsonPath, '"replace-imgs"')),
];
pkgScripts.forEach(([name, fn]) => {
  totalCount++;
  if (check(name, fn)) passCount++;
});

// Section 9: Dependencies
log('\n9. Key Dependencies:', 'bold');
const depsToCheck = [
  ('next in package.json', () => fileHasContent(packageJsonPath, '"next"')),
  ('react in package.json', () => fileHasContent(packageJsonPath, '"react"')),
  ('tailwindcss in package.json', () => fileHasContent(packageJsonPath, '"tailwindcss"')),
  ('@supabase/supabase-js', () => fileHasContent(packageJsonPath, '"@supabase/supabase-js"')),
];
depsToCheck.forEach(([name, fn]) => {
  totalCount++;
  if (check(name, fn)) passCount++;
});

// Summary
log('\n' + '═'.repeat(40), 'blue');
const percentage = Math.round((passCount / totalCount) * 100);
const statusColor = percentage === 100 ? 'green' : percentage >= 80 ? 'yellow' : 'red';
log(`Results: ${passCount}/${totalCount} checks passed (${percentage}%)`, statusColor);
log('═'.repeat(40) + '\n', 'blue');

if (percentage === 100) {
  log('✓ All checks passed! Project is ready.', 'green');
  log('\nNext steps:', 'bold');
  log('  1. npm install                    (if not done)');
  log('  2. npm run dev                    (start dev server)');
  log('  3. Open http://localhost:3000    (in browser)');
} else if (percentage >= 80) {
  log('⚠ Most checks passed. Review failures above.', 'yellow');
} else {
  log('✗ Some checks failed. Please review the errors above.', 'red');
}

log('\nFor detailed setup instructions, see SETUP_CHECKLIST.md', 'bold');
log('For image optimization, see tools/IMAGE_WORKFLOW.md\n', 'bold');

process.exit(percentage === 100 ? 0 : 1);
