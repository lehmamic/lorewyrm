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
    'smoke/test-results/',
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
          'src/packages/design-system/tsconfig.json',
          'src/packages/design-system/scripts/tsconfig.json',
          'src/packages/shared/tsconfig.json',
          'src/packages/system-api/tsconfig.json',
          'smoke/tsconfig.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // Why: the ambient *.po module type lives in @dm-tool/shared and is pulled in by path where it is needed.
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
        { groups: [['^\\u0000'], ['^node:'], ['^@(?!dm-tool/)\\w', '^\\w'], ['^@dm-tool/'], ['^'], ['^\\.']] },
      ],
      'simple-import-sort/exports': 'error',
    },
  },
  {
    files: [
      'src/packages/*/src/**/*.{ts,tsx}',
      'src/packages/design-system/showcase/**/*.{ts,tsx}',
      'src/web/src/**/*.{ts,tsx}',
      'src/web/spike/**/*.ts',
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
    files: [
      'src/studio/src/main/**',
      'src/studio/src/preload/**',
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
    // Why: host scripts and plugins are classic scripts evaluated by Jint and the plugin worker, not ES modules.
    files: ['src/packages/system-api/{host,plugins,fixtures}/**/*.js'],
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
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/web/src/**',
      'src/web/spike/**',
      'src/studio/src/renderer/**',
      'src/packages/shared/src/rule-engine/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@dm-tool/shared',
              importNames: ['createWorkerPluginHost'],
              message: 'Only the composition roots pick the plugin host adapter. Use usePluginHost().',
            },
            {
              name: '@dm-tool/shared/rule-engine',
              importNames: ['createWorkerPluginHost'],
              message: 'Only the composition roots pick the plugin host adapter. Use usePluginHost().',
            },
          ],
          patterns: [
            {
              group: ['**/create-worker-plugin-host'],
              message: 'Only the composition roots pick the plugin host adapter. Use usePluginHost().',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
