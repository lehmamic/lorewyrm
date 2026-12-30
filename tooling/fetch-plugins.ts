import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { unzipSync } from 'fflate';

export type PluginSource = { id: string; repository: string };
export type PluginRelease = PluginSource & { version: string; sha256: string };

type InstalledPlugin = { systemId: string; version: string };

export type ProductionPlugins =
  { kind: 'read'; plugins: readonly InstalledPlugin[] } | { kind: 'unavailable'; reason: string };

export type Remote = {
  github: string;
  githubApi: string;
  production: string;
  timeoutMs: number;
  token?: string;
};

export type Run = {
  root: string;
  remote: Remote;
  log: (message: string) => void;
  error: (message: string) => void;
};

export const defaultRemote: Remote = {
  github: 'https://github.com',
  githubApi: 'https://api.github.com',
  production: 'https://lorewyrm.lehmamic.ch',
  timeoutMs: 60_000,
};

const productionTimeoutMs = 15_000;
const maxUnpackedBytes = 256 * 1024 * 1024;
const fetchCommand = 'npm run plugins:fetch';

const idPattern = /^[a-z0-9][a-z0-9-]*$/;
const repositoryPattern = /^[\w-]+\/[\w-][\w.-]*$/;
const stableVersionPattern = /^\d+\.\d+\.\d+$/;
const versionPattern = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const sha256Pattern = /^[0-9a-f]{64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function matches(value: unknown, pattern: RegExp): value is string {
  return typeof value === 'string' && pattern.test(value);
}

function isPluginRelease(value: unknown): value is PluginRelease {
  return (
    isRecord(value) &&
    matches(value['id'], idPattern) &&
    matches(value['repository'], repositoryPattern) &&
    matches(value['version'], stableVersionPattern) &&
    matches(value['sha256'], sha256Pattern)
  );
}

function isInstalledPlugin(value: unknown): value is InstalledPlugin {
  return isRecord(value) && matches(value['systemId'], idPattern) && matches(value['version'], versionPattern);
}

export function parsePins(text: string): PluginRelease[] {
  const file: unknown = JSON.parse(text);
  const plugins: unknown = isRecord(file) ? file['plugins'] : undefined;
  if (!Array.isArray(plugins) || plugins.length === 0 || !plugins.every(isPluginRelease)) {
    throw new Error(
      'rule-plugins.json: "plugins" must list at least one plugin with id, repository (owner/name), ' +
        'version (major.minor.patch) and sha256 (64 hex digits).',
    );
  }
  if (new Set(plugins.map(({ id }) => id)).size !== plugins.length) {
    throw new Error('rule-plugins.json: each plugin id must appear once.');
  }
  return plugins;
}

function causeOf(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { message, cause } = error;
  return cause instanceof Error && !message.includes(cause.message) ? `${message}: ${cause.message}` : message;
}

export async function readProduction(remote: Remote = defaultRemote): Promise<ProductionPlugins> {
  const address = `${remote.production}/api/plugin-host`;
  const unavailable = (reason: string): ProductionPlugins => ({ kind: 'unavailable', reason: `${address} ${reason}` });
  let body: string;
  try {
    const response = await fetch(address, {
      signal: AbortSignal.timeout(Math.min(remote.timeoutMs, productionTimeoutMs)),
    });
    if (!response.ok) {
      return unavailable(`answered ${response.status}`);
    }
    body = await response.text();
  } catch (error) {
    return unavailable(`cannot be reached (${causeOf(error)})`);
  }
  let answer: unknown;
  try {
    answer = JSON.parse(body);
  } catch {
    return unavailable('did not answer with JSON');
  }
  const plugins: unknown = isRecord(answer) ? answer['plugins'] : undefined;
  return Array.isArray(plugins) && plugins.every(isInstalledPlugin)
    ? { kind: 'read', plugins }
    : unavailable('did not answer with a list of plugins');
}

const byNumber = new Intl.Collator('en', { numeric: true });

function isNewer(version: string, than: string): boolean {
  return byNumber.compare(version, than) > 0;
}

export function versionsToCheck(plugins: readonly InstalledPlugin[]): Map<string, string> {
  const highest = new Map<string, string>();
  for (const { systemId, version } of plugins) {
    const known = highest.get(systemId);
    if (stableVersionPattern.test(version) && (known === undefined || isNewer(version, known))) {
      highest.set(systemId, version);
    }
  }
  return highest;
}

export function isCurrent(release: PluginRelease, folder: string): boolean {
  let marker: unknown;
  try {
    marker = JSON.parse(readFileSync(join(folder, 'release.json'), 'utf8'));
  } catch {
    return false;
  }
  return (
    isRecord(marker) &&
    marker['version'] === release.version &&
    marker['sha256'] === release.sha256 &&
    existsSync(join(folder, 'dist', 'manifest.json'))
  );
}

async function download(release: PluginRelease, remote: Remote): Promise<Uint8Array> {
  const { id, repository, version } = release;
  const address = `${remote.github}/${repository}/releases/download/${id}%40${version}/${id}-${version}.zip`;
  let response: Response;
  try {
    response = await fetch(address, { signal: AbortSignal.timeout(remote.timeoutMs) });
    if (response.ok) {
      return new Uint8Array(await response.arrayBuffer());
    }
  } catch (error) {
    throw new Error(`the download of ${address} failed (${causeOf(error)}).`, { cause: error });
  }
  throw new Error(`the download of ${address} failed with status ${response.status}.`);
}

function leavesFolder(name: string): boolean {
  return name.startsWith('/') || name.includes('\\') || name.includes(':') || name.split('/').includes('..');
}

function unpack(archive: Uint8Array): Map<string, Uint8Array> {
  let unpackedBytes = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(archive, {
      filter: ({ name, originalSize }) => {
        if (leavesFolder(name)) {
          throw new Error(`the entry ${name} leaves the folder of the plugin`);
        }
        unpackedBytes += originalSize;
        if (unpackedBytes > maxUnpackedBytes) {
          throw new Error('it has more than 256 MB unpacked');
        }
        return !name.endsWith('/');
      },
    });
  } catch (error) {
    throw new Error(`the zip cannot be unpacked: ${causeOf(error)}.`, { cause: error });
  }
  return new Map(Object.entries(files));
}

function requireManifest(files: Map<string, Uint8Array>, { id, version }: PluginRelease): void {
  let manifest: unknown;
  try {
    manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
  } catch (error) {
    throw new Error('the zip has no readable manifest.json.', { cause: error });
  }
  if (!isRecord(manifest) || manifest['id'] !== id || manifest['version'] !== version) {
    const found = isRecord(manifest) ? `${String(manifest['id'])}@${String(manifest['version'])}` : 'something else';
    throw new Error(`manifest.json is for ${found}, expected ${id}@${version}.`);
  }
}

function replaceFolder(release: PluginRelease, folder: string, files: Map<string, Uint8Array>): void {
  mkdirSync(dirname(folder), { recursive: true });
  const work = mkdtempSync(join(dirname(folder), '.fetch-'));
  try {
    const next = join(work, 'next');
    for (const [name, content] of files) {
      const file = join(next, 'dist', name);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
    const { version, sha256 } = release;
    writeFileSync(join(next, 'release.json'), `${JSON.stringify({ version, sha256 }, null, 2)}\n`);

    const previous = join(work, 'previous');
    const hadPrevious = existsSync(folder);
    if (hadPrevious) {
      renameSync(folder, previous);
    }
    try {
      renameSync(next, folder);
    } catch (error) {
      if (hadPrevious) {
        renameSync(previous, folder);
      }
      throw error;
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

export async function fetchPlugin(
  release: PluginRelease,
  folder: string,
  remote: Remote = defaultRemote,
): Promise<'fetched' | 'current'> {
  if (isCurrent(release, folder)) {
    return 'current';
  }
  try {
    const archive = await download(release, remote);
    const actual = createHash('sha256').update(archive).digest('hex');
    if (actual !== release.sha256) {
      throw new Error(`wrong checksum: expected ${release.sha256}, actual ${actual}.`);
    }
    const files = unpack(archive);
    requireManifest(files, release);
    replaceFolder(release, folder, files);
  } catch (error) {
    throw new Error(`${release.id}@${release.version}: ${causeOf(error)}`, { cause: error });
  }
  return 'fetched';
}

function askGithub(address: string, { token, timeoutMs }: Remote): Promise<Response> {
  return fetch(address, {
    headers: { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function publishedChecksum({ id, repository }: PluginSource, version: string, remote: Remote): Promise<string> {
  const address = `${remote.githubApi}/repos/${repository}/releases/tags/${id}%40${version}`;
  const response = await askGithub(address, remote);
  if (response.status === 404) {
    throw new Error(`it has no release in ${repository}, so it cannot be checked.`);
  }
  if (!response.ok) {
    throw new Error(`${address} answered ${response.status}.`);
  }
  const release: unknown = await response.json();
  const assets: unknown = isRecord(release) ? release['assets'] : undefined;
  const asset: unknown = Array.isArray(assets)
    ? assets.find((entry) => isRecord(entry) && entry['name'] === `${id}-${version}.zip`)
    : undefined;
  const digest: unknown = isRecord(asset) ? asset['digest'] : undefined;
  if (typeof digest !== 'string' || !digest.startsWith('sha256:')) {
    throw new Error(`the release has no asset ${id}-${version}.zip with a sha256 digest.`);
  }
  return digest.slice('sha256:'.length);
}

async function productionReleases(pins: PluginRelease[], { remote, log }: Run): Promise<PluginRelease[]> {
  const production = await readProduction(remote);
  if (production.kind === 'unavailable') {
    log(`::warning::Production is unavailable, the pinned plugin versions are used. ${production.reason}`);
    return pins;
  }
  const versions = versionsToCheck(production.plugins);
  if (versions.size === 0) {
    throw new Error('Production lists no released plugin, so nothing can be checked.');
  }
  const releases: PluginRelease[] = [];
  for (const [systemId, version] of versions) {
    const pin = pins.find(({ id }) => id === systemId);
    if (!pin) {
      throw new Error(`${systemId}@${version} runs in production but has no entry in rule-plugins.json.`);
    }
    if (pin.version === version) {
      releases.push(pin);
      continue;
    }
    try {
      releases.push({ ...pin, version, sha256: await publishedChecksum(pin, version, remote) });
    } catch (error) {
      throw new Error(`${systemId}@${version}: ${causeOf(error)} This version runs in production.`, { cause: error });
    }
  }
  return releases;
}

async function newestRelease({ id, repository }: PluginSource, remote: Remote): Promise<string | undefined> {
  const address = `${remote.githubApi}/repos/${repository}/releases?per_page=100`;
  const response = await askGithub(address, remote);
  if (!response.ok) {
    throw new Error(`${address} answered ${response.status}.`);
  }
  const releases: unknown = await response.json();
  if (!Array.isArray(releases)) {
    throw new Error(`${address} did not answer with a list of releases.`);
  }
  const published = releases.flatMap((release: unknown): InstalledPlugin[] => {
    const tag: unknown = isRecord(release) && release['draft'] !== true ? release['tag_name'] : undefined;
    return typeof tag === 'string' && tag.startsWith(`${id}@`)
      ? [{ systemId: id, version: tag.slice(id.length + 1) }]
      : [];
  });
  return versionsToCheck(published).get(id);
}

async function warnAboutOldPin(pin: PluginRelease, { remote, log }: Run): Promise<void> {
  const name = `${pin.id}@${pin.version}`;
  const warn = (message: string) => log(`::warning file=rule-plugins.json,title=Rule plugin::${message}`);
  try {
    const newest = await newestRelease(pin, remote);
    if (newest === undefined) {
      warn(`${name}: ${pin.repository} lists no release of it, so nobody knows whether the pin is current.`);
    } else if (!isNewer(newest, pin.version)) {
      log(`${name}: the newest release`);
    } else {
      const checksum = await publishedChecksum(pin, newest, remote).then(
        (sha256) => `Set version ${newest} and sha256 ${sha256} in rule-plugins.json, then run ${fetchCommand}.`,
        (error: unknown) => `Its checksum is unknown: ${causeOf(error)}`,
      );
      warn(
        `${name} is behind ${newest}. Tests, the local app and the pictures in pull requests show the old plugin. ${checksum}`,
      );
    }
  } catch (error) {
    warn(`${name}: cannot tell whether it is the newest release. ${causeOf(error)}`);
  }
}

export async function run(args: readonly string[], context: Run): Promise<number> {
  const { root, remote, log, error } = context;
  const [mode, ...rest] = args;
  if (rest.length > 0 || (mode !== undefined && !['--check', '--production', '--newest'].includes(mode))) {
    error('Usage: node tooling/fetch-plugins.ts [--check | --production | --newest]');
    return 1;
  }
  try {
    const pins = parsePins(readFileSync(join(root, 'rule-plugins.json'), 'utf8'));
    const folderOf = ({ id }: PluginRelease) => join(root, 'src', 'systems', id);
    if (mode === '--check') {
      const outdated = pins.filter((pin) => !isCurrent(pin, folderOf(pin)));
      if (outdated.length === 0) {
        return 0;
      }
      const names = outdated.map(({ id, version }) => `${id}@${version}`).join(', ');
      error(`Missing or another version: ${names}. Run \`${fetchCommand}\`.`);
      return 1;
    }
    if (mode === '--newest') {
      for (const pin of pins) {
        await warnAboutOldPin(pin, context);
      }
      return 0;
    }
    for (const release of mode === '--production' ? await productionReleases(pins, context) : pins) {
      const result = await fetchPlugin(release, folderOf(release), remote);
      log(`${release.id}@${release.version}: ${result}`);
    }
    return 0;
  } catch (failure) {
    error(causeOf(failure));
    return 1;
  }
}

if (process.argv[1] === import.meta.filename) {
  process.exitCode = await run(process.argv.slice(2), {
    root: resolve(import.meta.dirname, '..'),
    remote: { ...defaultRemote, token: process.env['GITHUB_TOKEN'] },
    log: console.log,
    error: console.error,
  });
}
