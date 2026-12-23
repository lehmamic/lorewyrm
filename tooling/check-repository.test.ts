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

const index = '| [ADR-001](adr-001-database.md) | Use a database | Accepted |';

function repository(changes: Record<string, string> = {}): Repository {
  const contents: Record<string, string> = {
    'CLAUDE.md': '@AGENTS.md\n',
    'docs/14-decision-log/index.md': index,
    'docs/14-decision-log/adr-001-database.md': adr,
    ...changes,
  };
  return {
    files: Object.keys(contents),
    read: (file) => contents[file]!,
    exists: (path) => path in contents,
    changedSinceMain: [],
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

  it('reports a changed snapshot of a released plugin, but no other changed file', () => {
    const snapshot = 'src/systems/dnd-2024/migrations/fixtures/0.12.0/fighter.json';
    const changedSinceMain = [snapshot, 'src/systems/dnd-2024/golden.json'];

    expect(repositoryProblems({ ...repository(), changedSinceMain })).toEqual([
      expect.stringContaining(`${snapshot}: a released snapshot never changes`),
    ]);
  });

  it('ignores links in code and links to other sites', () => {
    const text = '`[a](b.md)` [c](https://example.com)\n\n```md\n[d](e.md)\n```\n';

    expect(repositoryProblems(repository({ 'docs/a.md': text }))).toEqual([]);
  });
});
