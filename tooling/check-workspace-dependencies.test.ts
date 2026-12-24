import { describe, expect, it } from 'vitest';

import { studioDependencyProblems, workspaceDependencyProblems } from './check-workspace-dependencies.ts';

describe('workspaceDependencyProblems', () => {
  it('finds no problems in the repository', () => {
    expect(workspaceDependencyProblems()).toEqual([]);
  });

  it.each(['dependencies', 'devDependencies', 'peerDependencies'])('reports a plugin in the %s of a host', (field) => {
    const packageJson = { name: '@lorewyrm/web', [field]: { '@lorewyrm/system-dnd-2024': '*' } };

    expect(workspaceDependencyProblems([{ path: 'src/web/package.json', packageJson }])).toEqual([
      'src/web/package.json depends on the plugin @lorewyrm/system-dnd-2024; hosts load plugins only as bundles.',
    ]);
  });

  it('allows a dependency on the plugin API', () => {
    const packageJson = { name: '@lorewyrm/shared', dependencies: { '@lorewyrm/plugin-api': '*' } };

    expect(workspaceDependencyProblems([{ path: 'package.json', packageJson }])).toEqual([]);
  });

  it.each(['@lorewyrm/plugin-api', '@lorewyrm/system-dnd-2024'])('reports a runtime dependency of %s', (name) => {
    const packageJson = { name, dependencies: { zod: '*' } };

    expect(workspaceDependencyProblems([{ path: 'package.json', packageJson }])).toEqual([
      'package.json must have no runtime dependencies.',
    ]);
  });
});

describe('studioDependencyProblems', () => {
  it('finds no problems in the repository', () => {
    expect(studioDependencyProblems()).toEqual([]);
  });

  it('reports a library that main does not load', () => {
    const packageJson = { name: '@lorewyrm/studio', dependencies: { react: '*', 'node-pty': '*' } };

    expect(
      studioDependencyProblems({ path: 'src/studio/package.json', packageJson }, "import { spawn } from 'node-pty';"),
    ).toEqual(['src/studio/package.json: main does not load react, so it belongs to the devDependencies.']);
  });
});
