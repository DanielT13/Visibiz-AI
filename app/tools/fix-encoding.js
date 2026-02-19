/**
 * Script to fix UTF-8 encoding issues in TypeScript/TSX files
 * 
 * This script converts mojibake (double-encoded UTF-8) back to proper UTF-8 characters.
 * Common issues: "Ã©" should be "é", "Ã¨" should be "è", etc.
 * 
 * Usage: node tools/fix-encoding.js
 */

const fs = require('fs')
const path = require('path')

// Mapping of mojibake to correct UTF-8 characters
const ENCODING_FIXES = {
  // French accents - using escape sequences to avoid encoding issues in this file
  '\u00C3\u00A9': '\u00E9', // é
  '\u00C3\u00A8': '\u00E8', // è
  '\u00C3\u00AA': '\u00EA', // ê
  '\u00C3\u00AB': '\u00EB', // ë
  '\u00C3\u00A0': '\u00E0', // à
  '\u00C3\u00B9': '\u00F9', // ù
  '\u00C3\u00BB': '\u00FB', // û
  '\u00C3\u00BC': '\u00FC', // ü
  '\u00C3\u00B4': '\u00F4', // ô
  '\u00C3\u00B6': '\u00F6', // ö
  '\u00C3\u00AE': '\u00EE', // î
  '\u00C3\u00AF': '\u00EF', // ï
  '\u00C3\u00A7': '\u00E7', // ç
  '\u00C5\u201C': '\u0153', // oe ligature
  '\u00C3\u2030': '\u00C9', // É
  '\u00C3\u02C6': '\u00C8', // È
  '\u00C3\u2020': '\u00C0', // À
  
  // Emoji patterns (common mojibake)
  '\u00F0\u0178\u201C\u009D': '\uD83D\uDCDD', // ðð" -> ð (memo)
  '\u00E2\u02DC\u00B0': '\u23F0', // â° -> â° (clock)
  '\u00F0\u0178\u0161\u20AC': '\uD83D\uDE80', // ðð -> ð (rocket)
  '\u00E2\u02DC\u2026': '\u2705', // â -> â (check)
  '\u00E2\u02DC\u0152': '\u274C', // â -> â (x)
  '\u00F0\u0178\u201C\u00A5': '\uD83D\uDD25', // ðð"¥ -> ð (fire)
  '\u00E2\u02DC\u0160': '\u2728', // â -> â (sparkles)
  '\u00F0\u0178\u201C\u201E': '\uD83D\uDD04', // ðð -> ð (refresh)
}

// Files to process
const FILES_TO_FIX = [
  'app/(dashboard)/dashboard/campaigns/page.tsx',
  'app/(dashboard)/dashboard/contacts/page.tsx',
  'app/(dashboard)/dashboard/messages/page.tsx',
  'app/(dashboard)/dashboard/business/[id]/page.tsx',
  'app/components/campaigns/TemplateSelector.tsx',
  'app/components/business/ConnectSocialAccountModal.tsx',
]

function fixEncoding(content) {
  let fixed = content
  for (const [wrong, correct] of Object.entries(ENCODING_FIXES)) {
    fixed = fixed.split(wrong).join(correct)
  }
  return fixed
}

function processFile(filePath) {
  const fullPath = path.join(__dirname, '..', filePath)
  
  try {
    // Read file as buffer
    const buffer = fs.readFileSync(fullPath)
    
    // Try to decode as UTF-8
    let content = buffer.toString('utf8')
    
    // Fix encoding
    const fixedContent = fixEncoding(content)
    
    if (content !== fixedContent) {
      // Write back as proper UTF-8 without BOM
      fs.writeFileSync(fullPath, fixedContent, 'utf8')
      console.log(`Fixed: ${filePath}`)
      return true
    } else {
      console.log(`No changes: ${filePath}`)
      return false
    }
  } catch (error) {
    console.error(`Error processing ${filePath}:`, error.message)
    return false
  }
}

// Run
console.log('Fixing UTF-8 encoding issues...\n')
let fixedCount = 0
for (const file of FILES_TO_FIX) {
  if (processFile(file)) {
    fixedCount++
  }
}
console.log(`\nDone! Fixed ${fixedCount} files.`)
