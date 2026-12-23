import { describe, expect, it } from 'vitest';

import {
  checkPackage,
  type CommandResult,
  nextVersion,
  npmPackages,
  publishedVersions,
  publishNextPackage,
  publishPackage,
  type Workspace,
} from './npm-packages.ts';

const pluginApi = npmPackages.find(({ id }) => id === 'plugin-api')!;
const cli = npmPackages.find(({ id }) => id === 'cli')!;
const head = 'a'.repeat(40);

type Registry = {
  version?: string;
  published?: string[];
  tags?: string[];
  gitHead?: string;
  difference?: string;
  failing?: string;
  lookup?: Partial<CommandResult>;
  dependencies?: Record<string, string>;
  dependencyLookup?: Partial<CommandResult>;
};

function createWorkspace(registry: Registry = {}) {
  const commands: string[] = [];
  const logs: string[] = [];
  const written: string[] = [];
  const { version = '1.11.0', published = [], tags = [], gitHead = head, difference = '' } = registry;

  function answer(command: string): Partial<CommandResult> {
    if (registry.failing && command.startsWith(registry.failing)) {
      return { status: 1, stderr: 'broken' };
    }
    if (command.startsWith('npm publish') && published.includes(written.at(-1) ?? version)) {
      return { status: 1, stderr: 'You cannot publish over the previously published versions' };
    }
    if (command.endsWith('versions --json')) {
      const missing = { status: 1, stdout: JSON.stringify({ error: { code: 'E404' } }) };
      return registry.lookup ?? (published.length > 0 ? { stdout: JSON.stringify(published) } : missing);
    }
    if (command.endsWith(' version --json')) {
      return registry.dependencyLookup ?? {};
    }
    if (command.endsWith('gitHead')) {
      return { stdout: `${gitHead}\n` };
    }
    if (command.startsWith('npm diff')) {
      return { stdout: difference };
    }
    if (command.startsWith('git ls-remote')) {
      return { stdout: tags.filter((tag) => command.endsWith(`refs/tags/${tag}`)).join('\n') };
    }
    return command === 'git rev-parse HEAD' ? { stdout: `${head}\n` } : {};
  }

  const workspace: Workspace = {
    run: (command, args) => {
      const line = [command, ...args].join(' ');
      commands.push(line);
      return { status: 0, stdout: '', stderr: '', ...answer(line) };
    },
    readVersion: () => version,
    readDependencies: () => registry.dependencies ?? {},
    writeBuiltVersion: (_, next) => written.push(next),
    log: (message) => logs.push(message),
  };
  const changes = () =>
    commands.filter((line) => /^(npm publish|git push)/.test(line)).map((line) => line.replace(/\S+\/dist/, 'dist'));
  return { workspace, commands, changes, logs, written };
}

describe('npmPackages', () => {
  it('publishes the plugin API before the CLI that depends on it', () => {
    expect(npmPackages.map(({ id }) => id)).toEqual(['plugin-api', 'cli']);
  });
});

describe('publishPackage', () => {
  it('publishes a new version and tags it afterwards', () => {
    const { workspace, commands, changes } = createWorkspace({ published: ['1.10.0', '1.11.0-next.0'] });

    publishPackage(workspace, pluginApi);

    expect(changes()).toEqual(['npm publish dist --access public', 'git push origin HEAD:refs/tags/plugin-api@1.11.0']);
    expect(commands.findIndex((line) => line.startsWith('npm run build:package'))).toBeLessThan(
      commands.findIndex((line) => line.startsWith('npm publish')),
    );
  });

  it('publishes a package that npm does not know yet', () => {
    const { workspace, changes } = createWorkspace();

    publishPackage(workspace, pluginApi);

    expect(changes()).toHaveLength(2);
  });

  it('does nothing for a version that is on npm', () => {
    const { workspace, commands, changes } = createWorkspace({ published: ['1.11.0'], tags: ['plugin-api@1.11.0'] });

    publishPackage(workspace, pluginApi);

    expect(changes()).toEqual([]);
    expect(commands.some((line) => line.startsWith('npm run'))).toBe(false);
  });

  it('sets a missing tag when this commit was published', () => {
    const { workspace, changes } = createWorkspace({ published: ['1.11.0'] });

    publishPackage(workspace, pluginApi);

    expect(changes()).toEqual(['git push origin HEAD:refs/tags/plugin-api@1.11.0']);
  });

  it.each(['b'.repeat(40), ''])('only warns about a missing tag when npm names the commit "%s"', (gitHead) => {
    const { workspace, changes, logs } = createWorkspace({ published: ['1.11.0'], gitHead });

    publishPackage(workspace, pluginApi);

    expect(changes()).toEqual([]);
    expect(logs.at(-1)).toMatch(/^::warning::The tag plugin-api@1\.11\.0 is missing/);
  });

  it('sets no tag when publishing fails', () => {
    const { workspace, changes } = createWorkspace({ failing: 'npm publish' });

    expect(() => publishPackage(workspace, pluginApi)).toThrow('npm publish');
    expect(changes()).toEqual(['npm publish dist --access public']);
  });

  it.each(['1.11', '1.11.0-next.1', 'v1.11.0', '01.11.0'])('refuses the version %s', (version) => {
    const { workspace, commands } = createWorkspace({ version });

    expect(() => publishPackage(workspace, pluginApi)).toThrow('must look like 1.2.3');
    expect(commands).toEqual([]);
  });
});

describe('publishedVersions', () => {
  it('reads a single version', () => {
    const { workspace } = createWorkspace({ lookup: { stdout: '"1.11.0"' } });

    expect(publishedVersions(workspace, pluginApi.name)).toEqual(['1.11.0']);
  });

  it.each([
    { status: 1, stdout: JSON.stringify({ error: { code: 'E500' } }) },
    { status: 1, stdout: '', stderr: 'getaddrinfo ENOTFOUND' },
  ])('fails when npm cannot answer: %j', (lookup) => {
    const { workspace, changes } = createWorkspace({ lookup });

    expect(() => publishPackage(workspace, pluginApi)).toThrow('npm could not look up @lorewyrm/plugin-api');
    expect(changes()).toEqual([]);
  });
});

describe('publishNextPackage', () => {
  it('publishes the next preview without a git tag', () => {
    const { workspace, changes, written } = createWorkspace({ published: ['1.10.0', '1.11.0-next.0'] });

    publishNextPackage(workspace, pluginApi);

    expect(written).toEqual(['1.11.0-next.1']);
    expect(changes()).toEqual(['npm publish dist --access public --tag next']);
  });

  describe('of a package that depends on another one of this repository', () => {
    const dependencies = { '@lorewyrm/plugin-api': '^1.11.1', ajv: '^8.20.0' };

    it.each([{ status: 1, stdout: JSON.stringify({ error: { code: 'E404' } }) }, { stdout: '' }])(
      'refuses it when npm has no fitting release: %j',
      (dependencyLookup) => {
        const { workspace, commands, changes } = createWorkspace({ version: '0.1.0', dependencies, dependencyLookup });

        expect(() => publishNextPackage(workspace, cli)).toThrow('Publish @lorewyrm/plugin-api first');
        expect(changes()).toEqual([]);
        expect(commands.some((line) => line.startsWith('npm run'))).toBe(false);
      },
    );

    it.each(['"1.11.1"', '["1.11.1","1.12.0"]'])('publishes it when npm has %s', (stdout) => {
      const { workspace, commands, changes, written } = createWorkspace({
        version: '0.1.0',
        dependencies,
        dependencyLookup: { stdout },
      });

      publishNextPackage(workspace, cli);

      expect(commands.filter((line) => line.endsWith(' version --json'))).toEqual([
        'npm view @lorewyrm/plugin-api@^1.11.1 version --json',
      ]);
      expect(written).toEqual(['0.1.0-next.0']);
      expect(changes()).toEqual(['npm publish dist --access public --tag next']);
    });

    it('fails when npm cannot answer', () => {
      const { workspace, changes } = createWorkspace({
        version: '0.1.0',
        dependencies,
        dependencyLookup: { status: 1, stderr: 'getaddrinfo ENOTFOUND' },
      });

      expect(() => publishNextPackage(workspace, cli)).toThrow('npm could not look up @lorewyrm/plugin-api@^1.11.1');
      expect(changes()).toEqual([]);
    });
  });

  it('refuses a preview of a released version', () => {
    const { workspace, changes } = createWorkspace({ published: ['1.11.0'] });

    expect(() => publishNextPackage(workspace, pluginApi)).toThrow('Raise the version first');
    expect(changes()).toEqual([]);
  });

  it.each([
    [[], '1.11.0-next.0'],
    [['1.11.0-next.9', '1.11.0-next.10'], '1.11.0-next.11'],
    [['1.10.0-next.4', '1.11.0-next.x'], '1.11.0-next.0'],
  ])('counts on from %j to %s', (published, expected) => {
    expect(nextVersion('1.11.0', published)).toBe(expected);
  });
});

describe('checkPackage', () => {
  it('runs a dry run and compares nothing for a new version', () => {
    const { workspace, commands, changes } = createWorkspace();

    checkPackage(workspace, pluginApi);

    expect(changes()).toEqual(['npm publish dist --dry-run --access public']);
    expect(commands.some((line) => line.startsWith('npm diff'))).toBe(false);
  });

  it('accepts the same content under a published version', () => {
    const { workspace, commands, changes } = createWorkspace({ published: ['1.11.0'] });

    expect(() => checkPackage(workspace, pluginApi)).not.toThrow();
    expect(changes()).toEqual([]);
    expect(commands.some((line) => line.startsWith('npm diff'))).toBe(true);
  });

  it('fails when the content changed under a published version', () => {
    const { workspace } = createWorkspace({ published: ['1.11.0'], difference: 'diff --git a/lib/index.js' });

    expect(() => checkPackage(workspace, pluginApi)).toThrow(/other content\. Raise the version[^]*lib\/index\.js/);
  });

  it.each([
    ['npm run build:package', []],
    ['npm publish', []],
    ['npm diff', ['1.11.0']],
  ])('fails when %s fails', (failing, published) => {
    const { workspace } = createWorkspace({ published, failing });

    expect(() => checkPackage(workspace, pluginApi)).toThrow('failed');
  });
});
