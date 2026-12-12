import { defineConfig } from 'vitest/config';

/** Balance simulations (plan §11). Slow and local; not part of `npm test` or CI. */
export default defineConfig({
  test: {
    include: ['tests/balance/**/*.sim.ts'],
    environment: 'node',
    testTimeout: 1_800_000,
  },
});
