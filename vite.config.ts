import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: '/job/',
  define: { __TEST__: JSON.stringify(mode !== 'production') },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, sourcemap: false },
  server: { port: 4316 },
  test: { include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'], environment: 'node', testTimeout: 60_000 },
}));
