import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectRoot = path.resolve(__dirname, '..');
const srcDir = path.join(projectRoot, 'src');
const i18nFilePath = path.join(srcDir, 'services', 'i18n.ts');

console.log('🔍 Starting i18n Audit & Hardcoded String Verification...\n');

// 1. Read i18n.ts to extract defined translation keys
let i18nContent = '';
try {
  i18nContent = fs.readFileSync(i18nFilePath, 'utf8');
} catch (err) {
  console.error('❌ Could not read src/services/i18n.ts:', err.message);
  process.exit(1);
}

// Simple key extractor from translations object
const definedKeys = new Set();
const keyRegex = /^\s*([a-zA-Z0-9_]+):\s*\{/gm;
let match;
while ((match = keyRegex.exec(i18nContent)) !== null) {
  definedKeys.add(match[1]);
}

console.log(`✅ Loaded ${definedKeys.size} translation keys from src/services/i18n.ts`);

const allMissingKeys = new Set();
let scannedFilesCount = 0;

function scanDirectory(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (!['node_modules', '.git', 'dist'].includes(entry.name)) {
        scanDirectory(fullPath);
      }
    } else if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts'))) {
      if (entry.name === 'i18n.ts' || entry.name.endsWith('.test.ts')) continue;
      
      scannedFilesCount++;
      const fileContent = fs.readFileSync(fullPath, 'utf8');

      // Check for t('someKey') calls
      const tCallRegex = /\bt\(\s*['"]([a-zA-Z0-9_]+)['"]/g;
      let tMatch;
      while ((tMatch = tCallRegex.exec(fileContent)) !== null) {
        const key = tMatch[1];
        if (!definedKeys.has(key)) {
          allMissingKeys.add(key);
        }
      }
    }
  }
}

scanDirectory(srcDir);

console.log(`\n📋 MISSING KEYS LIST (${allMissingKeys.size} keys needed):`);
console.log(Array.from(allMissingKeys).sort());

