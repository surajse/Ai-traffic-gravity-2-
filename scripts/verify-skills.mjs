#!/usr/bin/env node
/**
 * Validates YAML frontmatter (name + description) for all .agents/skills/<name>/SKILL.md files.
 */
import fs from 'node:fs';
import path from 'node:path';

const SKILLS_DIR = path.join(process.cwd(), '.agents', 'skills');
const EXPECTED_SKILLS = [
  'next-prompt',
  'reframe',
  'sharpen',
  'verify',
  'correct',
  'hostile-review',
  'no-prose',
];

const errors = [];

if (!fs.existsSync(SKILLS_DIR)) {
  console.error('Missing .agents/skills directory.');
  process.exit(1);
}

for (const skill of EXPECTED_SKILLS) {
  const file = path.join(SKILLS_DIR, skill, 'SKILL.md');
  if (!fs.existsSync(file)) {
    errors.push(`Missing skill file: .agents/skills/${skill}/SKILL.md`);
    continue;
  }
  const content = fs.readFileSync(file, 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (!match) {
    errors.push(`${skill}: Missing valid YAML frontmatter delimiters (---).`);
    continue;
  }
  const fm = match[1] ?? '';
  const hasName = new RegExp(`^name:\\s*${skill}\\s*$`, 'm').test(fm);
  const hasDesc = /^description:\s*.{20,}/m.test(fm);
  if (!hasName) errors.push(`${skill}: Frontmatter name must match folder "${skill}".`);
  if (!hasDesc) errors.push(`${skill}: Frontmatter description missing or too short.`);
}

if (errors.length > 0) {
  console.error('Skill validation FAILED:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`Skill validation PASSED (${EXPECTED_SKILLS.length}/${EXPECTED_SKILLS.length} skills valid).`);
