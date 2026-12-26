#!/usr/bin/env node
/**
 * Deterministic Open-Core Boundary Checker
 * Enforces:
 * 1. packages/* and OSS apps/* NEVER import/re-export/require from proprietary ee/.
 * 2. MIT packages/* and MIT apps/marketing-site NEVER import from AGPLv3 apps/*.
 * 3. Verifier, ingestion, and client SDK code NEVER trusts raw X-Forwarded-For.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OSS_DIRS = ['packages', 'apps', 'lib', 'components', 'app'];
const CODE_EXTS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.astro', '.mdx']);
const IGNORED_DIRS = new Set(['node_modules', '.next', 'dist', '.git', '.playwright-cli', 'ee']);

const SPECIFIER_RE = /(?:(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?|import\s*\(|require\s*\()\s*(['"`])([^'"`]+)\1/g;
const RAW_XFF_RE = /['"]x-forwarded-for['"]/gi;

const violations = [];

function stripCommentsPreserveLines(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    // Preserve strings/template literals so URLs like https:// are never treated as comments
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      out += ch;
      i += 1;
      while (i < src.length) {
        const c = src[i];
        out += c;
        if (c === '\\' && i + 1 < src.length) {
          out += src[i + 1];
          i += 2;
          continue;
        }
        i += 1;
        if (c === quote) break;
      }
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function lineNumberAt(text, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}

function isMitZone(rel) {
  return rel.startsWith('packages/') || rel.startsWith('apps/marketing-site/');
}

function resolvesInto(relFile, specifier, targetPrefix) {
  if (specifier.startsWith('.')) {
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(relFile), specifier));
    return resolved === targetPrefix.slice(0, -1) || resolved.startsWith(targetPrefix);
  }
  return false;
}

function isEeSpecifier(relFile, specifier) {
  if (/^@?ee(?:\/|$)/.test(specifier)) return true;
  if (/(?:^|\/)ee(?:\/|$)/.test(specifier)) return true;
  return resolvesInto(relFile, specifier, 'ee/');
}

function isAgplAppSpecifier(relFile, specifier) {
  if (/^@aitrafficgravity\/(?:api|ingest-worker|dashboard)(?:\/|$)/.test(specifier)) return true;
  if (/(?:^|\/)apps\/(?:api|ingest-worker|dashboard)(?:\/|$)/.test(specifier)) return true;
  return (
    resolvesInto(relFile, specifier, 'apps/api/') ||
    resolvesInto(relFile, specifier, 'apps/ingest-worker/') ||
    resolvesInto(relFile, specifier, 'apps/dashboard/')
  );
}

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
  if (rel.endsWith('.test.ts') || rel.endsWith('.test.mjs')) return;

  const cleaned = stripCommentsPreserveLines(fs.readFileSync(filePath, 'utf8'));

  SPECIFIER_RE.lastIndex = 0;
  let match;
  while ((match = SPECIFIER_RE.exec(cleaned)) !== null) {
    const specifier = match[2] ?? '';
    const line = lineNumberAt(cleaned, match.index);
    if (isEeSpecifier(rel, specifier)) {
      violations.push({
        file: rel,
        line,
        rule: 'no-oss-to-ee-import',
        message: 'OSS code must never import from proprietary ee/. Extract a public interface or optional adapter hook instead.',
      });
    } else if (isMitZone(rel) && isAgplAppSpecifier(rel, specifier)) {
      violations.push({
        file: rel,
        line,
        rule: 'no-mit-to-agpl-import',
        message: `MIT module must not import AGPLv3 app code (${specifier}). Promote shared logic into MIT packages/*.`,
      });
    }
  }

  if (rel.includes('verifier') || rel.includes('ingest') || rel.includes('sdk-')) {
    const lines = cleaned.split('\n');
    lines.forEach((lineText, idx) => {
      RAW_XFF_RE.lastIndex = 0;
      if (RAW_XFF_RE.test(lineText)) {
        violations.push({
          file: rel,
          line: idx + 1,
          rule: 'no-raw-x-forwarded-for',
          message: 'Never trust raw X-Forwarded-For for bot verification. Use getTrustedClientIp() (CF-Connecting-IP / x-vercel-forwarded-for / socket address).',
        });
      }
    });
  }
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
