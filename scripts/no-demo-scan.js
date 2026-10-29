#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Scan target directories
const TARGET_DIRS = [
  path.join(rootDir, 'apps', 'web', 'src'),
  path.join(rootDir, 'apps', 'api', 'src'),
];

// Patterns strictly prohibited in production code
// (e.g. demo login buttons, fake seeded demo credentials, demo user bypasses)
const FORBIDDEN_PATTERNS = [
  { pattern: /demo[_-]?account/i, label: 'demo account references' },
  { pattern: /demo[_-]?login/i, label: 'demo login buttons or bypasses' },
  { pattern: /demo[_-]?user/i, label: 'demo user accounts' },
  { pattern: /fillDemoCredentials/i, label: 'auto-fill demo credentials' },
  { pattern: /john\.doe@/i, label: 'hardcoded sample user email' },
  { pattern: /lorem\s+ipsum/i, label: 'lorem ipsum placeholder text' }
];

let violationCount = 0;

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.pattern.test(line)) {
        console.error(`[NO-DEMO VIOLATION] ${filePath}:${index + 1}`);
        console.error(`  Reason: ${rule.label}`);
        console.error(`  Line: ${line.trim()}`);
        violationCount++;
      }
    }
  });
}

function walkDir(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '.git' && entry.name !== 'dist') {
        walkDir(fullPath);
      }
    } else if (entry.isFile() && /\.(jsx?|tsx?|mjs|cjs)$/.test(entry.name)) {
      scanFile(fullPath);
    }
  }
}

console.log('Running CI No-Demo Security Scanner...');
for (const dir of TARGET_DIRS) {
  walkDir(dir);
}

if (violationCount > 0) {
  console.error(`\n❌ Scan failed: ${violationCount} forbidden demo pattern(s) detected.`);
  process.exit(1);
} else {
  console.log('✓ No demo accounts, buttons, or bypass patterns found across src directories.');
  process.exit(0);
}
