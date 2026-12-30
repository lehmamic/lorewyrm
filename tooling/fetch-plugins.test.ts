import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type Zippable, zipSync } from 'fflate';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { parsePins, type PluginRelease, readProduction, type Remote, run, versionsToCheck } from './fetch-plugins.ts';

type Answer = (response: ServerResponse) => void;

const answers = new Map<string, Answer>();
const requests: { url: string; authorization?: string }[] = [];
let server: Server;
let remote: Remote;
let root: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    const url = request.url ?? '';
    requests.push({ url, authorization: request.headers.authorization });
    const answer = answers.get(url);
    if (answer) {
      answer(response);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  remote = { github: origin, githubApi: `${origin}/api-github`, production: origin, timeoutMs: 500 };
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'fetch-plugins-'));
});

afterEach(() => {
  answers.clear();
  requests.length = 0;
  rmSync(root, { recursive: true, force: true });
});

const bytes =
  (content: string | Uint8Array): Answer =>
  (response) =>
    response.end(content);

const sha256 = (content: Uint8Array) => createHash('sha256').update(content).digest('hex');

const text = (content: string) => new TextEncoder().encode(content);

function archive(version: string, extra: Zippable = {}, id = 'mausritter'): Uint8Array {
  return zipSync(
    {
      'manifest.json': text(JSON.stringify({ id, version })),
      'system.js': text(`// ${version}`),
      'compendium/core/pack.json': text('{}'),
      ...extra,
    },
    { mtime: new Date(2026, 0, 1) },
  );
}

const assetPath = (version: string) =>
  `/someone/mice/releases/download/mausritter%40${version}/mausritter-${version}.zip`;

function release(version: string, content = archive(version)): PluginRelease {
  answers.set(assetPath(version), bytes(content));
  return { id: 'mausritter', repository: 'someone/mice', version, sha256: sha256(content) };
}

function pin(...plugins: PluginRelease[]): void {
  writeFileSync(join(root, 'rule-plugins.json'), JSON.stringify({ plugins }));
}

const folder = () => join(root, 'src/systems/mausritter');

const fileNames = () => readdirSync(folder(), { recursive: true }).map(String).sort();

async function call(...args: string[]) {
  const output: string[] = [];
  const errors: string[] = [];
  const status = await run(args, {
    root,
    remote,
    log: (message) => output.push(message),
    error: (message) => errors.push(message),
  });
  return { status, output: output.join('\n'), errors: errors.join('\n') };
}

const installedScript = () => readFileSync(join(folder(), 'dist/system.js'), 'utf8');

describe('fetching the pinned releases', () => {
  it('unpacks a release into dist and notes what it is', async () => {
    const pinned = release('1.0.0');
    pin(pinned);

    expect(await call()).toMatchObject({ status: 0, output: 'mausritter@1.0.0: fetched' });

    expect(installedScript()).toBe('// 1.0.0');
    expect(existsSync(join(folder(), 'dist/compendium/core/pack.json'))).toBe(true);
    expect(JSON.parse(readFileSync(join(folder(), 'release.json'), 'utf8'))).toEqual({
      version: '1.0.0',
      sha256: pinned.sha256,
    });
    expect(readdirSync(join(root, 'src/systems'))).toEqual(['mausritter']);
  });

  it('asks for nothing when the release is there', async () => {
    pin(release('1.0.0'));
    await call();
    requests.length = 0;
    answers.clear();

    expect(await call()).toMatchObject({ status: 0, output: 'mausritter@1.0.0: current' });
    expect(requests).toEqual([]);
  });

  it('replaces a folder with another version as a whole', async () => {
    mkdirSync(join(folder(), 'dist'), { recursive: true });
    mkdirSync(join(folder(), 'node_modules/left'), { recursive: true });
    writeFileSync(join(folder(), 'dist/old.js'), 'old');
    pin(release('1.0.0'));

    await call();

    expect(fileNames()).toEqual([
      'dist',
      'dist/compendium',
      'dist/compendium/core',
      'dist/compendium/core/pack.json',
      'dist/manifest.json',
      'dist/system.js',
      'release.json',
    ]);
  });

  describe('keeps what was there and names the plugin and the cause', () => {
    async function failingUpdate(next: PluginRelease) {
      pin(release('1.0.0'));
      await call();
      const before = fileNames();
      pin(next);

      const result = await call();

      expect(result.status).toBe(1);
      expect(result.errors).toContain(`mausritter@${next.version}: `);
      expect(fileNames()).toEqual(before);
      expect(installedScript()).toBe('// 1.0.0');
      expect(readdirSync(join(root, 'src/systems'))).toEqual(['mausritter']);
      return result.errors;
    }

    it('for a wrong checksum', async () => {
      const next = { ...release('2.0.0'), sha256: '0'.repeat(64) };

      const errors = await failingUpdate(next);

      expect(errors).toContain(`expected ${'0'.repeat(64)}, actual ${sha256(archive('2.0.0'))}`);
    });

    it('for a missing release', async () => {
      const next = release('2.0.0');
      answers.delete(assetPath('2.0.0'));

      const errors = await failingUpdate(next);

      expect(errors).toContain('status 404');
      expect(errors.match(/status 404/g)).toHaveLength(1);
    });

    it('for a download that breaks off', async () => {
      const next = release('2.0.0');
      answers.set(assetPath('2.0.0'), (response) => {
        response.writeHead(200, { 'content-length': '10000' });
        response.write('PK', () => response.destroy());
      });

      expect(await failingUpdate(next)).toMatch(/the download of .*mausritter-2\.0\.0\.zip failed/);
    });

    it('for a download that takes too long', async () => {
      const next = release('2.0.0');
      answers.set(assetPath('2.0.0'), () => {});

      expect(await failingUpdate(next)).toContain('timeout');
    });

    it('for a broken zip', async () => {
      expect(await failingUpdate(release('2.0.0', text('not a zip')))).toContain('cannot be unpacked');
    });

    it.each(['../outside.js', '/absolute.js', 'a/../../outside.js', String.raw`..\outside.js`])(
      'for the entry %s outside the folder',
      async (name) => {
        const next = release('2.0.0', archive('2.0.0', { [name]: text('x') }));

        expect(await failingUpdate(next)).toContain('leaves the folder');
        expect(existsSync(join(root, 'src/outside.js'))).toBe(false);
      },
    );

    it('for the manifest of another version', async () => {
      const errors = await failingUpdate(release('2.0.0', archive('1.9.0')));

      expect(errors).toContain('manifest.json is for mausritter@1.9.0, expected mausritter@2.0.0');
    });

    it('for the manifest of another plugin', async () => {
      const errors = await failingUpdate(release('2.0.0', archive('2.0.0', {}, 'mothership')));

      expect(errors).toContain('manifest.json is for mothership@2.0.0');
    });

    it('for a zip without a manifest', async () => {
      const next = release('2.0.0', zipSync({ 'system.js': text('x') }));

      expect(await failingUpdate(next)).toContain('no readable manifest.json');
    });
  });
});

describe('--check', () => {
  it('passes without a request when every pin is there', async () => {
    pin(release('1.0.0'));
    await call();
    requests.length = 0;

    expect(await call('--check')).toEqual({ status: 0, output: '', errors: '' });
    expect(requests).toEqual([]);
  });

  it.each([
    ['nothing', async () => {}],
    [
      'another version',
      async () => {
        pin(release('0.9.0'));
        await call();
      },
    ],
    [
      'a build without release.json',
      async () => {
        mkdirSync(join(folder(), 'dist'), { recursive: true });
        writeFileSync(join(folder(), 'dist/manifest.json'), '{}');
      },
    ],
  ])('names the command when %s is there', async (_, arrange) => {
    await arrange();
    pin(release('1.0.0'));
    requests.length = 0;

    const result = await call('--check');

    expect(result.status).toBe(1);
    expect(result.errors).toContain('mausritter@1.0.0');
    expect(result.errors).toContain('npm run plugins:fetch');
    expect(requests).toEqual([]);
  });

  it('refuses another argument', async () => {
    expect(await call('--chek')).toMatchObject({ status: 1, errors: expect.stringContaining('Usage') });
  });
});

describe('the pin file', () => {
  const valid = { id: 'mausritter', repository: 'someone/mice', version: '1.0.0', sha256: 'a'.repeat(64) };

  it('reads the pins of this repository', () => {
    const file = readFileSync(join(import.meta.dirname, '..', 'rule-plugins.json'), 'utf8');

    expect(parsePins(file).map(({ id }) => id)).toContain('dnd-2024');
  });

  it.each([
    ['an id that is a path', { ...valid, id: '../web' }],
    ['a version range', { ...valid, version: '^1.0.0' }],
    ['a short checksum', { ...valid, sha256: 'abc' }],
    ['a repository without an owner', { ...valid, repository: 'mice' }],
  ])('refuses %s', (_, plugin) => {
    expect(() => parsePins(JSON.stringify({ plugins: [plugin] }))).toThrow('rule-plugins.json');
  });

  it('refuses an empty list and a plugin twice', () => {
    expect(() => parsePins('{ "plugins": [] }')).toThrow('at least one');
    expect(() => parsePins(JSON.stringify({ plugins: [valid, valid] }))).toThrow('once');
  });
});

function production(...versions: string[]): void {
  const plugins = versions.map((entry) => {
    const [systemId, version] = entry.split('@');
    return { systemId, version, api: '1.0' };
  });
  answers.set('/api/plugin-host', bytes(JSON.stringify({ apiVersions: ['1.17'], plugins })));
}

function githubRelease(version: string, content = archive(version)): void {
  release(version, content);
  answers.set(
    `/api-github/repos/someone/mice/releases/tags/mausritter%40${version}`,
    bytes(
      JSON.stringify({
        assets: [
          { name: 'data.schema.json', digest: `sha256:${'0'.repeat(64)}` },
          { name: `mausritter-${version}.zip`, digest: `sha256:${sha256(content)}` },
        ],
      }),
    ),
  );
}

describe('the versions of production', () => {
  it('takes the highest stable version of each system by number', () => {
    const plugins = ['1.9.0', '1.10.0', '2.0.0-next.1', '1.2.0'].map((version) => ({ systemId: 'mice', version }));

    expect(versionsToCheck([...plugins, { systemId: 'ship', version: '0.1.0' }])).toEqual(
      new Map([
        ['mice', '1.10.0'],
        ['ship', '0.1.0'],
      ]),
    );
  });

  it('fetches that version with the checksum of GitHub and the token', async () => {
    pin(release('1.0.0'));
    githubRelease('1.10.0');
    production('mausritter@1.9.0', 'mausritter@1.10.0', 'mausritter@2.0.0-next.1');
    remote.token = 'secret';

    const result = await call('--production');
    delete remote.token;

    expect(result).toMatchObject({ status: 0, output: 'mausritter@1.10.0: fetched' });
    expect(installedScript()).toBe('// 1.10.0');
    expect(requests.find(({ url }) => url.startsWith('/api-github'))?.authorization).toBe('Bearer secret');
  });

  it('takes the checksum of the pin file for the pinned version', async () => {
    pin(release('1.0.0'));
    production('mausritter@1.0.0');

    expect((await call('--production')).status).toBe(0);
    expect(requests.map(({ url }) => url)).toEqual(['/api/plugin-host', assetPath('1.0.0')]);
  });

  it.each([
    ['a plugin without a pin', ['mothership@1.0.0'], 'mothership@1.0.0 runs in production but has no entry'],
    ['a version without a release', ['mausritter@0.1.0'], 'so it cannot be checked. This version runs in production.'],
    ['nothing released', ['mausritter@2.0.0-next.1'], 'nothing can be checked'],
  ])('fails for %s and does not fall back', async (_, versions, message) => {
    pin(release('1.0.0'));
    production(...versions);

    const result = await call('--production');

    expect(result).toMatchObject({ status: 1, errors: expect.stringContaining(message) });
    expect(result.output).not.toContain('::warning::');
    expect(existsSync(folder())).toBe(false);
  });

  it.each<[string, Answer, string]>([
    ['answers with an error', (response) => response.writeHead(403).end(), 'answered 403'],
    ['has no such asset', bytes('{ "assets": [] }'), 'has no asset mausritter-1.10.0.zip'],
    ['does not answer in time', () => {}, 'timeout'],
  ])('names the plugin when the API of GitHub %s', async (_, answer, message) => {
    pin(release('1.0.0'));
    production('mausritter@1.10.0');
    answers.set('/api-github/repos/someone/mice/releases/tags/mausritter%401.10.0', answer);

    const result = await call('--production');

    expect(result.status).toBe(1);
    expect(result.errors).toContain('mausritter@1.10.0: ');
    expect(result.errors).toContain(message);
  });

  it.each<[string, Answer]>([
    ['an error status', (response) => response.writeHead(503).end()],
    ['HTML', bytes('<!doctype html>\n<p>Welcome</p>')],
    ['JSON of another form', bytes('{ "plugins": [{ "name": "mice" }] }')],
    ['no answer in time', () => {}],
  ])('warns and takes the pins for %s', async (_, answer) => {
    pin(release('1.0.0'));
    answers.set('/api/plugin-host', answer);

    const result = await call('--production');

    expect(result.status).toBe(0);
    expect(result.output).toMatch(/^::warning::.*\/api\/plugin-host .*\nmausritter@1\.0\.0: fetched$/);
    expect(installedScript()).toBe('// 1.0.0');
  });

  it('is unavailable when nothing listens', async () => {
    expect(await readProduction({ ...remote, production: 'http://127.0.0.1:1' })).toMatchObject({
      kind: 'unavailable',
      reason: expect.stringContaining('cannot be reached'),
    });
  });
});

describe('--newest', () => {
  const listed = '/api-github/repos/someone/mice/releases?per_page=100';
  const list = (...releases: object[]) => answers.set(listed, bytes(JSON.stringify(releases)));
  const tag = (tag_name: string, more = {}) => ({ tag_name, draft: false, ...more });

  it('still names the newest release when its checksum is unknown', async () => {
    pin(release('1.9.0'));
    list(tag('mausritter@1.10.0'));

    const { status, output } = await call('--newest');

    expect(status).toBe(0);
    expect(output).toMatch(
      /^::warning [^\n]*mausritter@1\.9\.0 is behind 1\.10\.0[^\n]*Its checksum is unknown: it has no release[^\n]*$/,
    );
  });

  it('warns with everything to change when the pin is behind, and passes', async () => {
    const newest = archive('1.10.0');
    githubRelease('1.10.0', newest);
    pin(release('1.9.0'));
    list(tag('mausritter@1.9.0'), tag('mausritter@1.10.0'), tag('mausritter@1.2.0'));

    const { status, output, errors } = await call('--newest');

    expect({ status, errors }).toEqual({ status: 0, errors: '' });
    expect(output).toMatch(/^::warning file=rule-plugins\.json,[^\n]*mausritter@1\.9\.0 is behind 1\.10\.0[^\n]*$/);
    expect(output).toContain(sha256(newest));
    expect(existsSync(folder())).toBe(false);
  });

  it('is quiet about the newest release, a prerelease, a draft and another plugin', async () => {
    pin(release('1.9.0'));
    list(
      tag('mausritter@1.9.0'),
      tag('mausritter@2.0.0-next.1'),
      tag('mausritter@1.10.0', { draft: true }),
      tag('mothership@3.0.0'),
    );

    expect(await call('--newest')).toEqual({ status: 0, output: 'mausritter@1.9.0: the newest release', errors: '' });
  });

  it.each<[string, Answer]>([
    ['answers with an error', (response) => response.writeHead(403).end()],
    ['answers with HTML', bytes('<!doctype html>')],
    ['answers with another form', bytes('{}')],
    ['lists no release', bytes('[]')],
    ['does not answer in time', () => {}],
  ])('warns and passes when GitHub %s', async (_, answer) => {
    pin(release('1.9.0'));
    answers.set(listed, answer);

    const { status, output, errors } = await call('--newest');

    expect({ status, errors }).toEqual({ status: 0, errors: '' });
    expect(output).toMatch(/^::warning [^\n]*mausritter@1\.9\.0: /);
  });
});
