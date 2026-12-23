import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const dateMessage = 'Use js-joda instead of Date, see docs/14-decision-log/adr-002-js-joda-for-dates-and-times.md.';

export default defineConfig(
  globalIgnores([
    'prototype/',
    'infrastructure/',
    'src/DmTool.*/',
    '**/dist/',
    '**/dist-showcase/',
    '**/out/',
    '**/release/',
    '**/__generated__/',
    '.claude/',
    '.verify/',
    'smoke/test-results/',
    'src/studio/skills/',
  ]),

  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        project: [
          'tsconfig.json',
          'src/web/tsconfig.json',
          'src/studio/tsconfig.node.json',
          'src/studio/tsconfig.web.json',
          'src/packages/browser-sign-in/tsconfig.json',
          'src/packages/cli/tsconfig.json',
          'src/packages/design-system/tsconfig.json',
          'src/packages/design-system/scripts/tsconfig.json',
          'src/packages/plugin-host-worker/tsconfig.json',
          'src/packages/shared/tsconfig.json',
          'src/packages/plugin-api/tsconfig.json',
          'src/systems/*/tsconfig.json',
          'smoke/tsconfig.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // Why: the ambient *.po module type lives in @lorewyrm/shared and is pulled in by path where it is needed.
      '@typescript-eslint/triple-slash-reference': ['error', { path: 'always', types: 'prefer-import', lib: 'always' }],
      // Why: React ignores what an event handler returns, so an async onClick is fine.
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
    },
  },
  {
    plugins: { 'simple-import-sort': simpleImportSort },
    rules: {
      'max-classes-per-file': ['error', 1],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'simple-import-sort/imports': [
        'error',
        { groups: [['^\\u0000'], ['^node:'], ['^@(?!lorewyrm/)\\w', '^\\w'], ['^@lorewyrm/'], ['^'], ['^\\.']] },
      ],
      'simple-import-sort/exports': 'error',
    },
  },
  {
    files: [
      'src/packages/*/src/**/*.{ts,tsx}',
      'src/packages/design-system/showcase/**/*.{ts,tsx}',
      'src/web/src/**/*.{ts,tsx}',
      'src/studio/src/renderer/**/*.{ts,tsx}',
    ],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: globals.browser },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/scripts/**', '**/*.config.ts'],
    rules: {
      'no-restricted-globals': ['error', { name: 'Date', message: dateMessage }],
      'no-restricted-properties': [
        'error',
        { object: 'globalThis', property: 'Date', message: dateMessage },
        { object: 'window', property: 'Date', message: dateMessage },
      ],
      '@typescript-eslint/no-restricted-types': ['error', { types: { Date: { message: dateMessage } } }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          name: 'react-router',
          importNames: ['useSearchParams'],
          message: 'Use useUrlState, see docs/14-decision-log/adr-032-view-state-in-the-url.md.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.name='useLazyLoadQuery'] Property[key.name='fetchPolicy'][value.value='network-only']",
          message: 'Use useFreshQuery, see docs/14-decision-log/adr-037-refreshing-data.md.',
        },
      ],
    },
  },
  {
    files: [
      'src/studio/src/main/**',
      'src/studio/src/preload/**',
      'src/packages/{browser-sign-in,cli}/src/**',
      '**/scripts/**',
      'tooling/**',
      '*.config.{js,ts}',
      '**/vite.config.ts',
      '**/vitest.config.ts',
      '**/electron.vite.config.ts',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/packages/cli/src/inspect/report/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['smoke/**'],
    languageOptions: { globals: globals.node },
    // Why: Playwright reads the fixtures from the first parameter, so a hook without fixtures needs `{}`.
    rules: { 'no-empty-pattern': 'off' },
  },
  {
    files: ['**/*.test.{ts,tsx}', '**/src/test/**'],
    rules: { 'max-classes-per-file': 'off' },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // Why: host scripts and hostile fixtures are classic scripts evaluated by Jint and the plugin worker, not ES modules.
    files: ['src/packages/plugin-api/{host,fixtures}/**/*.js', 'tooling/verify/fixtures/plugins/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        __hostGetEntry: 'readonly',
        __primitives: 'writable',
        __shims: 'writable',
        __plugins: 'writable',
        definePlugin: 'readonly',
        host: 'readonly',
      },
    },
    rules: {
      'no-var': 'off',
      'no-redeclare': ['error', { builtinGlobals: false }],
      '@typescript-eslint/no-unused-vars': ['error', { vars: 'local' }],
    },
  },
  prettier,
);
