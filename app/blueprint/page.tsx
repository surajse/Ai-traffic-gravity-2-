import fs from 'node:fs';
import path from 'node:path';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

function readSafe(relPath: string): string {
  try {
    const full = path.join(process.cwd(), relPath);
    return fs.readFileSync(full, 'utf8');
  } catch {
    return `(Unable to read ${relPath})`;
  }
}

function listSkills(): { name: string; description: string }[] {
  const dir = path.join(process.cwd(), '.agents', 'skills');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const content = readSafe(path.join('.agents', 'skills', d.name, 'SKILL.md'));
      const descMatch = /^description:\s*(.+)$/m.exec(content);
      return {
        name: d.name,
        description: descMatch?.[1]?.trim() ?? 'Custom Antigravity 2.0 skill',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default function BlueprintPage() {
  const stateMd = readSafe('STATE.md');
  const agentsMd = readSafe('AGENTS.md');
  const taskBoardMd = readSafe('TASK_BOARD.md');
  const decisionLogMd = readSafe('DECISION_LOG.md');
  const hooksJson = readSafe('.agents/hooks.json');
  const skills = listSkills();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/50 dark:bg-slate-950">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-[1180px] px-6 py-10 space-y-8">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Live workspace mirror · Phase 0 operating system
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Antigravity 2.0 Phase 0 Cockpit
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Read-only live view of the scaffolded open-core rules, hooks, custom slash-command
            skills, and persistent memory files inside this repository.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-6 py-3.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Custom Slash-Command Skills ({skills.length})
          </div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {skills.map((skill) => (
              <li key={skill.name} className="px-6 py-3.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-6">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 w-36 shrink-0">
                  /{skill.name}
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {skill.description}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
              STATE.md
            </div>
            <pre className="p-5 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {stateMd}
            </pre>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
              .agents/hooks.json
            </div>
            <pre className="p-5 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {hooksJson}
            </pre>
          </section>
        </div>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
            AGENTS.md (&lt;60 lines)
          </div>
          <pre className="p-5 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {agentsMd}
          </pre>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
            TASK_BOARD.md
          </div>
          <pre className="p-5 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {taskBoardMd}
          </pre>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
            DECISION_LOG.md
          </div>
          <pre className="p-5 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {decisionLogMd}
          </pre>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
