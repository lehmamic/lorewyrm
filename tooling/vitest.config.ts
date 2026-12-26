import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: import.meta.dirname,
    environment: 'node',
    include: ['**/*.test.ts'],
    env: { VERIFY_STEP_TIMEOUT: '3000' },
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
