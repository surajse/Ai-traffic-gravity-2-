import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

export default defineConfig({
  root: __dirname,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@aitrafficgravity/shared-types': path.resolve(repoRoot, 'packages/shared-types/src/index.ts'),
      '@aitrafficgravity/bot-registry': path.resolve(repoRoot, 'packages/bot-registry/src/index.ts'),
      '@aitrafficgravity/policy': path.resolve(repoRoot, 'packages/policy/src/index.ts'),
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1800,
  },
});
