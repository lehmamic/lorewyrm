import { defineConfig } from '@lingui/conf';
import { formatter } from '@lingui/format-po';

export default defineConfig({
  sourceLocale: 'en',
  locales: ['en', 'de'],
  fallbackLocales: { default: 'en' },
  catalogs: [
    {
      path: '<rootDir>/src/packages/shared/src/locales/{locale}',
      include: ['<rootDir>/src/packages/shared/src'],
      exclude: ['**/*.test.tsx', '**/*.test.ts', '**/test/**'],
    },
    {
      path: '<rootDir>/src/packages/plugin-preview/src/locales/{locale}',
      include: ['<rootDir>/src/packages/plugin-preview/src'],
      exclude: ['**/*.test.tsx', '**/*.test.ts'],
    },
    {
      path: '<rootDir>/src/studio/src/renderer/src/locales/{locale}',
      include: ['<rootDir>/src/studio/src/renderer/src'],
    },
    {
      path: '<rootDir>/src/web/src/locales/{locale}',
      include: ['<rootDir>/src/web/src'],
      exclude: ['**/*.test.tsx', '**/*.test.ts'],
    },
  ],
  format: formatter({ lineNumbers: false }),
});
