import { defineConfig } from 'vitest/config';

// Relative base so the build works on GitHub Pages under /deadsignal/ and from any static host.
export default defineConfig({
  base: './',
  build: { target: 'es2022', sourcemap: true, assetsDir: 'build' },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
