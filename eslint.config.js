import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { noLongComments } from './tooling/eslint/no-long-comments.js';
import { noRawDimensions } from './tooling/eslint/no-raw-dimensions.js';
import { noSilentLimit } from './tooling/eslint/no-silent-limit.js';

const local = {
  rules: {
    'no-long-comments': noLongComments,
    'no-raw-dimensions': noRawDimensions,
    'no-silent-limit': noSilentLimit,
  },
};

const dateMessage = 'Use js-joda instead of Date, see docs/14-decision-log/adr-002-js-joda-for-dates-and-times.md.';

const restrictedDate = { name: 'Date', message: dateMessage };

const restrictedDateProperties = [
  { object: 'globalThis', property: 'Date', message: dateMessage },
  { object: 'window', property: 'Date', message: dateMessage },
];

const restrictedServiceWorker = {
  property: 'serviceWorker',
  message:
    'Only the web app has a service worker, the Studio gets none. It belongs in src/web/service-worker/ and src/web/src/service-worker/.',
};

const restrictedSearchParams = {
  name: 'react-router',
  importNames: ['useSearchParams'],
  message: 'Use useUrlState from routing/url-state in @lorewyrm/shared.',
};

const restrictedThemeScope = {
  name: '@lorewyrm/design-system',
  importNames: ['ThemeScope'],
  message:
    'Show content of a rule system inside PluginDisplay from plugin-display/, not inside a ThemeScope of its own.',
};

const restrictedTrace = {
  name: '@lorewyrm/plugin-api',
  importNames: ['traceEntries', 'openChoices', 'characterEntryIds'],
  message: 'Import it from rule-engine/character-entries, which passes the levels of the entries on.',
};

const restrictedStyled = {
  name: 'next-yak',
  importNames: ['styled'],
  message: 'Styled components go into <name>.styled.tsx.',
};

const restrictedSyntax = [
  {
    selector:
      "CallExpression[callee.name='useLazyLoadQuery'] Property[key.name='fetchPolicy'][value.value='network-only']",
    message: 'Use useFreshQuery.',
  },
  {
    selector:
      "CallExpression[callee.name='useLazyLoadQuery'] Property[key.name='fetchPolicy'] Literal[value='store-and-network']:not(FunctionDeclaration[id.name='useRevisitedQuery'] *)",
    message: 'Use useRevisitedQuery, so that a page that is opened again always asks the server.',
  },
  {
    selector: 'CallExpression[callee.name=/^(useQueryLoader|usePreloadedQuery)$/]',
    message: 'Load the data of a view with useLazyLoadQuery, so that a refresh finds the query.',
  },
  {
    selector: 'TSEnumDeclaration',
    message: "Build an enum as `export const X = { A: 'a' as X }` with `export type X = 'a'`.",
  },
  {
    selector: "JSXAttribute[name.name='style']",
    message: 'No inline styles. Put a styled component into <name>.styled.tsx.',
  },
  {
    selector: "JSXOpeningElement[name.name='select']",
    message: 'Use Select or Combobox from @lorewyrm/design-system.',
  },
  {
    selector:
      "JSXOpeningElement[name.name=/^(input|Input)$/] JSXAttribute[name.name='type'][value.value=/^(date|time|datetime-local|month|week)$/]",
    message: 'Use DatePicker, TimePicker or DateTimePicker from @lorewyrm/design-system.',
  },
  {
    selector: 'VariableDeclarator[id.name=/^[A-Z].*(Btn|Img|Hdr|Lbl|Wrp|Cntr|Ctn)([A-Z]|$)/]',
    message: 'Do not abbreviate the names of components.',
  },
];

const mutationOutsideOfItsHook = {
  selector: "CallExpression[callee.name='useMutation']",
  message: 'Wrap a mutation in a use<Name>Mutation hook in use-<name>-mutation.ts.',
};

const shownErrorMessage = {
  selector:
    ":matches(ConditionalExpression, IfStatement)[test.operator='instanceof'][test.right.name=/Error$/] MemberExpression[property.name='message']",
  message: 'Show an error with useErrorMessage from feedback/use-error-message in @lorewyrm/shared.',
};

const rawColor = {
  selector: 'TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}\\b|\\b(rgba?|hsla?|oklch)[(]/]',
  message: 'Use a color token from @lorewyrm/design-system.',
};

export default defineConfig(
  globalIgnores([
    'prototype/',
    'infrastructure/',
    'src/DmTool.*/',
    '**/dist/',
    'src/packages/cli/preview/',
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
          'src/web/service-worker/tsconfig.json',
          'src/studio/tsconfig.node.json',
          'src/studio/tsconfig.web.json',
          'src/packages/browser-sign-in/tsconfig.json',
          'src/packages/cli/tsconfig.json',
          'src/packages/design-system/tsconfig.json',
          'src/packages/design-system/scripts/tsconfig.json',
          'src/packages/markdown-headings/tsconfig.json',
          'src/packages/plugin-host-worker/tsconfig.json',
          'src/packages/plugin-preview/tsconfig.json',
          'src/packages/shared/tsconfig.json',
          'src/packages/plugin-api/tsconfig.json',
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
      'no-restricted-globals': ['error', restrictedDate],
      'no-restricted-properties': ['error', ...restrictedDateProperties, restrictedServiceWorker],
      '@typescript-eslint/no-restricted-types': ['error', { types: { Date: { message: dateMessage } } }],
    },
  },
  // A later no-restricted-properties replaces an earlier one, so this block repeats the dates.
  {
    files: ['src/web/service-worker/**/*.ts', 'src/web/src/service-worker/**/*.ts'],
    rules: { 'no-restricted-properties': ['error', ...restrictedDateProperties] },
  },
  {
    files: ['src/packages/{shared,design-system}/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/src/test/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        restrictedDate,
        { name: 'fetch', message: 'Load API data through Relay. The app passes fetchGraphQL to AppRoot.' },
        { name: 'confirm', message: 'Delete at once and offer undo with useUndoToast.' },
      ],
    },
  },
  {
    files: ['src/packages/plugin-api/fixtures/plugins/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...restrictedDateProperties,
        restrictedServiceWorker,
        { object: 'Math', property: 'random', message: 'Use host.dice or host.random.' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', restrictedSearchParams],
      'no-restricted-syntax': ['error', ...restrictedSyntax],
    },
  },
  {
    files: [
      'src/{packages/shared,packages/design-system,packages/plugin-preview,web,studio/src/renderer}/**/*.{ts,tsx}',
    ],
    rules: { 'no-restricted-syntax': ['error', ...restrictedSyntax, mutationOutsideOfItsHook, rawColor] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.styled.tsx'],
    rules: {
      'no-restricted-imports': ['error', restrictedSearchParams, restrictedStyled],
    },
  },
  // A later no-restricted-imports replaces an earlier one, so these blocks repeat the lists above.
  {
    files: ['src/packages/shared/src/**/*.styled.tsx'],
    rules: { 'no-restricted-imports': ['error', restrictedSearchParams, restrictedTrace] },
  },
  {
    files: ['src/packages/shared/src/**/*.{ts,tsx}'],
    ignores: ['src/packages/shared/src/rule-engine/character-entries.ts', '**/*.styled.tsx'],
    rules: { 'no-restricted-imports': ['error', restrictedSearchParams, restrictedStyled, restrictedTrace] },
  },
  {
    files: ['src/packages/shared/src/**/*.styled.tsx'],
    ignores: ['src/packages/shared/src/plugin-display/**'],
    rules: {
      'no-restricted-imports': ['error', restrictedSearchParams, restrictedThemeScope, restrictedTrace],
    },
  },
  {
    files: ['src/packages/shared/src/**/*.{ts,tsx}'],
    ignores: [
      'src/packages/shared/src/plugin-display/**',
      'src/packages/shared/src/rule-engine/character-entries.ts',
      '**/*.styled.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        restrictedSearchParams,
        restrictedStyled,
        restrictedThemeScope,
        restrictedTrace,
      ],
    },
  },
  {
    files: ['src/{packages/shared,web}/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/src/test/**'],
    rules: {
      'no-restricted-syntax': ['error', ...restrictedSyntax, mutationOutsideOfItsHook, rawColor, shownErrorMessage],
    },
  },
  {
    files: ['src/**/use-*-mutation.ts'],
    rules: { 'no-restricted-syntax': ['error', ...restrictedSyntax, rawColor] },
  },
  {
    files: ['src/{packages/shared,web}/src/**/use-*-mutation.ts'],
    rules: { 'no-restricted-syntax': ['error', ...restrictedSyntax, rawColor, shownErrorMessage] },
  },
  {
    files: ['src/studio/src/main/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...restrictedSyntax,
        {
          selector:
            "Property[key.name='contextIsolation'][value.value!=true], Property[key.name='nodeIntegration'][value.value!=false]",
          message: 'Keep contextIsolation on and nodeIntegration off.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'tooling/**/*.ts', 'smoke/**/*.ts'],
    ignores: ['src/packages/plugin-api/src/v1/schema-types.ts'],
    plugins: { local },
    rules: { 'local/no-long-comments': 'error', 'local/no-silent-limit': 'error' },
  },
  {
    files: [
      'src/{packages/shared,packages/design-system,packages/plugin-preview,web,studio/src/renderer}/**/*.styled.tsx',
    ],
    plugins: { local },
    rules: { 'local/no-raw-dimensions': 'error' },
  },
  {
    files: [
      'src/studio/src/main/**',
      'src/studio/src/preload/**',
      'src/packages/{browser-sign-in,cli,markdown-headings}/src/**',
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
