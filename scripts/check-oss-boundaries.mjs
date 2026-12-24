#!/usr/bin/env node
/**
 * Deterministic Open-Core Boundary Checker
 * Ensures packages/* and open-source apps/* NEVER import from proprietary ee/,
 * and flags raw X-Forwarded-For reads in verifier/ingestion code.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OSS_DIRS = ['packages', 'apps', 'lib', 'components', 'app'];
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const IGNORED_DIRS = new Set(['node_modules', '.next', 'dist', '.git', '.playwright-cli', 'ee']);

const EE_IMPORT_RE = /(?:import\s+[^'"]*from\s+|import\s*\(|require\s*\()\s*['"](?:[^'"]*\/)?ee(?:\/|['"])/g;
const RAW_XFF_RE = /['"]x-forwarded-for['"]/gi;

const violations = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (CODE_EXTS.has(path.extname(entry.name))) {
      scanFile(full);
    }
  }
}

function scanFile(filePath) {
  const rel = path.relative(ROOT, filePath).replaceAll(path.sep, '/');
  // Allow test files or boundary checker itself to contain literal test strings
  if (rel.endsWith('.test.ts') || rel.endsWith('.test.mjs')) return;

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;

    if (EE_IMPORT_RE.test(line)) {
      EE_IMPORT_RE.lastIndex = 0;
      violations.push({
        file: rel,
        line: idx + 1,
        rule: 'no-oss-to-ee-import',
        message: 'OSS code must never import from proprietary ee/. Extract a public interface or optional adapter hook instead.',
      });
    }
    EE_IMPORT_RE.lastIndex = 0;

    if (
      RAW_XFF_RE.test(line) &&
      (rel.includes('verifier') || rel.includes('ingest') || rel.includes('sdk-'))
    ) {
      RAW_XFF_RE.lastIndex = 0;
      violations.push({
        file: rel,
        line: idx + 1,
        rule: 'no-raw-x-forwarded-for',
        message: 'Never trust raw X-Forwarded-For for bot verification. Use getTrustedClientIp() (CF-Connecting-IP / x-vercel-forwarded-for / socket address).',
      });
    }
    RAW_XFF_RE.lastIndex = 0;
  });
}

for (const dir of OSS_DIRS) {
  walk(path.join(ROOT, dir));
}

if (violations.length > 0) {
  console.error(`OSS boundary check FAILED with ${violations.length} violation(s):`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} [${v.rule}] ${v.message}`);
  }
  process.exit(1);
}

console.log(`OSS boundary check PASSED (scanned: ${OSS_DIRS.join(', ')}; 0 violations).`);
