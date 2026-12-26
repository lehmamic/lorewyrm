import { describe, expect, it } from 'vitest';

import { type Repository, repositoryProblems } from './check-repository.ts';

const adr = `# ADR-001: Use a database

## Status

Accepted

## Context

Data has to survive a restart.

## Decision

We will use a database.

## Consequences

- One more part to run.
`;

const pins = JSON.stringify({
  plugins: [{ id: 'mausritter', repository: 'owner/mausritter', version: '1.0.0', sha256: 'a'.repeat(64) }],
});

const buildWorkflow = '.github/workflows/build.yml';

const workflow = (command: string, job = 'compatibility') => `jobs:
  frontend:
    steps:
      - run: npm test
      - run: npm run plugins:fetch
  ${job}:
    steps:
      - uses: actions/checkout@v7
      - run: |
          ${command}
`;

const index = '| [ADR-001](adr-001-database.md) | Use a database | Accepted |';

function repository(changes: Record<string, string> = {}): Repository {
  const contents: Record<string, string> = {
    'CLAUDE.md': '@AGENTS.md\n',
    'rule-plugins.json': pins,
    'src/DmTool.Server/DmTool.Server.csproj': '<Project/>',
    '.github/workflows/deploy.yml': 'run: aspire deploy',
    'src/web/Dockerfile': 'COPY src/packages src/packages',
    [buildWorkflow]: workflow('npm run plugins:fetch -- --production'),
    'docs/14-decision-log/index.md': index,
    'docs/14-decision-log/adr-001-database.md': adr,
    ...changes,
  };
  return {
    files: Object.keys(contents),
    read: (file) => contents[file]!,
    exists: (path) => path in contents,
  };
}

const adrFile = 'docs/14-decision-log/adr-001-database.md';

describe('repositoryProblems', () => {
  it('finds no problems in this repository', () => {
    expect(repositoryProblems()).toEqual([]);
  });

  it('accepts a correct repository', () => {
    expect(repositoryProblems(repository())).toEqual([]);
  });

  it.each([
    ['a file name in camel case', { 'src/web/src/myPage.tsx': '' }, 'kebab-case'],
    ['instructions in CLAUDE.md', { 'CLAUDE.md': '@AGENTS.md\nBe nice.' }, 'nothing but @AGENTS.md'],
    ['a dead link', { 'docs/a.md': '[b](b.md)' }, 'the link b.md leads nowhere'],
    ['a dead anchor', { 'docs/a.md': '# One\n\n[b](#two)' }, 'the link #two names a heading'],
    ['a path that is gone', { 'AGENTS.md': 'See `src/gone/`.' }, 'src/gone/ does not exist'],
    ['a script that is gone', { 'docs/a.md': '`npm run gone`' }, 'there is no script "gone"'],
    ['an extra section', { [adrFile]: `${adr}\n## Notes\n\nMore.\n` }, 'exactly the sections'],
    ['an unknown status', { [adrFile]: adr.replace('Accepted', 'Done') }, 'has the status Proposed'],
    ['a decision without "We will"', { [adrFile]: adr.replace('We will use', 'Use') }, 'starts its decision'],
    ['a long decision', { [adrFile]: adr.replace('a database.', 'a. B is. C is. D is.') }, 'at most 3 sentences'],
    ['a long record', { [adrFile]: adr + '- More.\n'.repeat(40) }, 'fits on one screen'],
    ['a record that is not in the index', { 'docs/14-decision-log/index.md': '' }, 'is in index.md'],
  ])('reports %s', (_, changes, problem) => {
    expect(repositoryProblems(repository(changes)).join('\n')).toContain(problem);
  });

  it.each([
    ['src/DmTool.Server/DmTool.Server.csproj', '<None Include="..\\systems\\*\\dist\\**"/>', '..\\systems'],
    ['src/DmTool.Server/DmTool.Server.csproj', '<None Include="../systems/*/dist/**"/>', '../systems'],
    ['.github/workflows/deploy.yml', 'run: node tooling/lorewyrm.ts plugin build src/systems/a', 'src/systems'],
    ['src/web/Dockerfile', 'COPY src/systems src/systems', 'src/systems'],
    ['src/web/Dockerfile', 'ADD https://example.com/mausritter-1.0.0.zip /app/', 'mausritter'],
  ])('reports that %s ships a plugin with %j', (file, text, name) => {
    expect(repositoryProblems(repository({ [file]: text }))).toEqual([
      `${file}: names ${name}. Plugins are uploaded to a running server, not shipped with the app.`,
    ]);
  });

  it.each([
    'npm test',
    'npm run test:tooling',
    'npm run smoke',
    'npm test --workspace=@lorewyrm/shared',
    'npm --workspace=@lorewyrm/shared run test',
    'npm run build && npm run test --workspace @lorewyrm/shared',
    'npm run plugins:fetch',
    'npm run plugins:fetch --production',
    'node tooling/fetch-plugins.ts',
  ])('reports that the compatibility job fetches the pinned plugins with %j', (command) => {
    expect(repositoryProblems(repository({ [buildWorkflow]: workflow(command) }))).toEqual([
      expect.stringContaining('Call the test runner directly'),
    ]);
  });

  it.each([
    'node tooling/fetch-plugins.ts --production',
    'npm run build',
    'dotnet test src/DmTool.Infrastructure.Tests',
    'npm exec --workspace=@lorewyrm/plugin-host-worker -- vitest run src/contract.test.ts',
    'npx playwright test -c smoke/playwright.config.ts --project web',
  ])('accepts %j in the compatibility job', (command) => {
    expect(repositoryProblems(repository({ [buildWorkflow]: workflow(command) }))).toEqual([]);
  });

  it('reports a build workflow without the compatibility job', () => {
    expect(repositoryProblems(repository({ [buildWorkflow]: workflow('npm run build', 'renamed') }))).toEqual([
      expect.stringContaining('has no job "compatibility"'),
    ]);
  });

  it.each([
    ['another workspace', 'npm test --workspace=@lorewyrm/web', true],
    ['another workspace with the same start', 'npm test --workspace=@lorewyrm/new-tool', true],
    ['the workspace', 'npm test --workspace=@lorewyrm/web --workspace=@lorewyrm/new', false],
    ['the workspace in parts', 'npm run test --workspace=@lorewyrm/new -- --shard=1/3', false],
    ['all workspaces', 'npm test', false],
  ])('checks that CI tests every workspace: it tests %s', (_, command, isMissing) => {
    const problems = repositoryProblems(
      repository({
        'src/packages/new/package.json': '{ "name": "@lorewyrm/new", "scripts": { "test": "vitest run" } }',
        'src/packages/untested/package.json': '{ "name": "@lorewyrm/untested" }',
        [buildWorkflow]: workflow('npm run build').replace('npm test', command),
      }),
    );

    expect(problems).toEqual(isMissing ? [expect.stringContaining('no job runs the tests of @lorewyrm/new.')] : []);
  });

  it('ignores links in code and links to other sites', () => {
    const text = '`[a](b.md)` [c](https://example.com)\n\n```md\n[d](e.md)\n```\n';

    expect(repositoryProblems(repository({ 'docs/a.md': text }))).toEqual([]);
  });
});
