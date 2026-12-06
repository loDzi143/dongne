import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
  },
  server: {
    port: 5173,
  },
  build: {
    target: 'es2022',
    // PixiJS is large by nature (~220 kB gzip with Assets and Text for the map and its labels).
    // It lives in its own lazily loaded chunk, so the warning threshold is raised just above it
    // rather than silenced.
    chunkSizeWarningLimit: 760,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'pixi', test: /node_modules[\\/](pixi\.js|@pixi)/ }],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/testing/setup.ts'],
    css: {
      modules: { classNameStrategy: 'non-scoped' },
    },
    restoreMocks: true,
  },
});
