const reactAndRelay = '(^|/)node_modules/(react|react-dom|react-relay|relay-runtime|react-router|next-yak|@lingui)/';

const graphqlOrRelay = String.raw`(^|/)(graphql|@graphql-[^/]+/.+|relay-[^/]+|react-relay)(/|$)`;
const rulePlugins = '^src/packages/plugin-api/fixtures/plugins/';
const networkModule =
  '(^|/)(node:)?(http|https|http2|net|tls|dgram|undici|ws|axios)$|(^|/)node_modules/(undici|ws|axios)/';

module.exports = {
  forbidden: [
    {
      name: 'plugin-api-and-plugins-stay-pure',
      comment:
        'The plugin API and the plugins run in Jint and in a web worker: no UI, GraphQL, Relay, network, tools or app code.',
      severity: 'error',
      from: { path: '^src/packages/plugin-api/' },
      to: {
        path: [
          reactAndRelay,
          graphqlOrRelay,
          networkModule,
          '^tooling/',
          '(^|/)node_modules/electron/',
          '^src/packages/(design-system|shared|plugin-host-worker)/',
          '^src/(web|studio)/',
        ],
      },
    },
    {
      name: 'shared-has-no-host-implementations',
      comment: '@lorewyrm/shared holds the ports. Electron, the worker adapter and the host scripts stay outside.',
      severity: 'error',
      from: { path: '^src/packages/shared/' },
      to: {
        path: [
          '(^|/)node_modules/electron/',
          '^src/packages/plugin-host-worker/',
          '^src/packages/plugin-api/(host|src/host)/',
          '^src/(web|studio)/',
        ],
      },
    },
    {
      name: 'design-system-has-no-relay',
      severity: 'error',
      from: { path: '^src/packages/design-system/' },
      to: {
        path: [
          '(^|/)node_modules/(react-relay|relay-runtime)/',
          '^src/packages/(shared|plugin-host-worker|plugin-api)/',
        ],
      },
    },
    {
      name: 'only-composition-roots-pick-the-plugin-host',
      comment:
        'Pages use usePluginHost(). Only src/web, the Studio renderer and the plugin preview create the worker adapter.',
      severity: 'error',
      from: { pathNot: '^src/(web/src|studio/src/renderer|packages/(plugin-host-worker|plugin-preview))/' },
      to: { path: '^src/packages/plugin-host-worker/' },
    },
    {
      name: 'nobody-imports-a-rule-system-plugin',
      comment: 'Hosts load plugins only as built bundles from the registry.',
      severity: 'error',
      from: { pathNot: rulePlugins },
      to: { path: rulePlugins },
    },
    {
      name: 'plugins-do-not-import-each-other',
      severity: 'error',
      from: { path: `${rulePlugins}([^/]+)/` },
      to: { path: rulePlugins, pathNot: `${rulePlugins}$1/` },
    },
    {
      name: 'plugin-api-testing-only-in-tests-and-cli',
      severity: 'error',
      from: { pathNot: ['\\.test\\.tsx?$', '/src/test/', '^src/packages/(plugin-api|cli)/'] },
      to: { path: '^src/packages/plugin-api/src/testing/' },
    },
    {
      name: 'command-line-packages-stay-free-of-the-apps',
      comment: 'The CLI is published and runs in plain Node. The sign-in and the heading slugs are bundled into it.',
      severity: 'error',
      from: { path: '^src/packages/(cli|browser-sign-in|markdown-headings)/' },
      to: {
        path: [
          reactAndRelay,
          graphqlOrRelay,
          '^tooling/',
          '(^|/)node_modules/electron/',
          '^src/packages/(shared|plugin-host-worker)/',
          // Why: the report of lorewyrm inspect takes its colors from the tokens, which are plain CSS.
          '^src/packages/design-system/(?!src/tokens/[^/]+[.]css)',
          '^src/(web|studio)/',
        ],
      },
    },
    {
      name: 'preview-uses-only-the-sheet-of-shared',
      comment:
        'Import @lorewyrm/shared/character-sheet, /workflows or /rule-engine, so that the preview page stays small.',
      severity: 'error',
      from: { path: '^src/packages/plugin-preview/' },
      to: {
        path: '^src/packages/shared/',
        pathNot: '^src/packages/shared/src/(character-sheet|rule-engine|workflows)/index[.]ts$',
      },
    },
    {
      name: 'sheet-entry-stays-free-of-the-app-shell',
      comment:
        'The plugin preview bundles @lorewyrm/shared/character-sheet and /workflows: keep routes, pages and the shell out of them.',
      severity: 'error',
      from: { path: '^src/packages/shared/src/(character-sheet|workflows)/index[.]ts$' },
      to: {
        path: '^src/packages/shared/src/(index[.]ts$|app/|pages/|shell/|routing/create-app-routes)',
        reachable: true,
      },
    },
    {
      name: 'cli-imports-only-the-protocol-of-the-preview',
      comment: 'The CLI runs in plain Node: import types from @lorewyrm/plugin-preview/protocol only.',
      severity: 'error',
      from: { path: '^src/packages/cli/' },
      to: { path: '^src/packages/plugin-preview/', pathNot: '^src/packages/plugin-preview/src/protocol[.]ts$' },
    },
    {
      name: 'only-the-cli-imports-the-preview',
      comment: 'The preview is a composition root of its own, nothing builds on it.',
      severity: 'error',
      from: { pathNot: '^src/packages/(plugin-preview|cli)/' },
      to: { path: '^src/packages/plugin-preview/' },
    },
    {
      name: 'only-tooling-imports-the-cli',
      severity: 'error',
      from: { pathNot: '^(tooling|src/packages/cli)/' },
      to: { path: '^src/packages/cli/' },
    },
    {
      name: 'only-cli-and-studio-main-sign-in-with-a-browser',
      severity: 'error',
      from: { pathNot: '^(tooling|src/packages/(cli|browser-sign-in)|src/studio/src/main)/' },
      to: { path: '^src/packages/browser-sign-in/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: ['(^|/)dist/', '^src/packages/cli/preview/', '(^|/)out/', '__generated__', '^src/studio/skills/'],
    },
    tsPreCompilationDeps: true,
    combinedDependencies: false,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.json'],
    },
    tsConfig: { fileName: 'tsconfig.base.json' },
  },
};
