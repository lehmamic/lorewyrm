const reactAndRelay = '(^|/)node_modules/(react|react-dom|react-relay|relay-runtime|react-router|next-yak|@lingui)/';

const graphqlOrRelay = String.raw`(^|/)(graphql|@graphql-[^/]+/.+|relay-[^/]+|react-relay)(/|$)`;
const networkModule =
  '(^|/)(node:)?(http|https|http2|net|tls|dgram|undici|ws|axios)$|(^|/)node_modules/(undici|ws|axios)/';

module.exports = {
  forbidden: [
    {
      name: 'system-api-and-plugins-stay-pure',
      comment:
        'The plugin API and the plugins run in Jint and in a web worker: no UI, GraphQL, Relay, network, tools or app code.',
      severity: 'error',
      from: { path: '^src/(packages/system-api|systems)/' },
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
      comment: '@dm-tool/shared holds the ports. Electron, the worker adapter and the host scripts stay outside.',
      severity: 'error',
      from: { path: '^src/packages/shared/' },
      to: {
        path: [
          '(^|/)node_modules/electron/',
          '^src/packages/plugin-host-worker/',
          '^src/packages/system-api/(host|src/host)/',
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
          '^src/packages/(shared|plugin-host-worker|system-api)/',
        ],
      },
    },
    {
      name: 'only-composition-roots-pick-the-plugin-host',
      comment: 'Pages use usePluginHost(). Only src/web and the Studio renderer create the worker adapter.',
      severity: 'error',
      from: { pathNot: '^src/(web/src|studio/src/renderer|packages/plugin-host-worker)/' },
      to: { path: '^src/packages/plugin-host-worker/' },
    },
    {
      name: 'nobody-imports-a-rule-system-plugin',
      comment: 'Hosts load plugins only as built bundles from the registry.',
      severity: 'error',
      from: { pathNot: '^src/systems/' },
      to: { path: '^src/systems/' },
    },
    {
      name: 'plugins-do-not-import-each-other',
      severity: 'error',
      from: { path: '^src/systems/([^/]+)/' },
      to: { path: '^src/systems/', pathNot: '^src/systems/$1/' },
    },
    {
      name: 'system-api-testing-only-in-tests',
      severity: 'error',
      from: { pathNot: ['\\.test\\.tsx?$', '/src/test/', '^src/packages/system-api/'] },
      to: { path: '^src/packages/system-api/src/testing/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['(^|/)dist/', '(^|/)out/', '__generated__', '^src/studio/skills/'] },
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
