import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: import.meta.dirname,
    environment: 'node',
    include: ['scripts/**/*.test.ts'],
    env: { VERIFY_STEP_TIMEOUT: '3000' },
  },
});
