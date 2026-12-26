import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const nextBin = path.join(repoRoot, 'node_modules', '.bin', 'next');

const rawArgs = process.argv.slice(2);
const nextArgs = ['dev'];
let explicitPort = null;

for (let i = 0; i < rawArgs.length; i += 1) {
  const arg = rawArgs[i];
  if (!arg || arg === '--') continue;

  if (arg === '--host') {
    const nextVal = rawArgs[i + 1];
    if (nextVal && !nextVal.startsWith('-')) {
      nextArgs.push('-H', nextVal);
      i += 1;
    } else {
      nextArgs.push('-H', '0.0.0.0');
    }
    continue;
  }

  if (arg.startsWith('--host=')) {
    const value = arg.slice('--host='.length) || '0.0.0.0';
    nextArgs.push('-H', value);
    continue;
  }

  if (arg === '-p' || arg === '--port') {
    const nextVal = rawArgs[i + 1];
    if (nextVal && /^\d+$/.test(nextVal)) {
      explicitPort = nextVal;
      nextArgs.push('-p', nextVal);
      i += 1;
    }
    continue;
  }

  if (arg.startsWith('--port=')) {
    const value = arg.slice('--port='.length);
    if (/^\d+$/.test(value)) {
      explicitPort = value;
      nextArgs.push('-p', value);
    }
    continue;
  }

  nextArgs.push(arg);
}

const resolvedPort = explicitPort || process.env.DEFAULT_APP_PORT || '3000';
if (!explicitPort) {
  nextArgs.push('-p', resolvedPort);
}

const child = spawn(nextBin, nextArgs, {
  cwd: repoRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: resolvedPort,
  },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
}

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
