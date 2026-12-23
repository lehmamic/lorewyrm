import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { type Zippable, zipSync } from 'fflate';

import { requireValidContentPack } from '../pack/content-pack-problems.ts';
import { buildPlugin } from '../plugin/build-plugin.ts';
import { displayPath } from '../read-json.ts';

export const maxArchiveBytes = 90 * 1024 * 1024;

const pluginFiles = ['manifest.json', 'system.js', 'pack.json', 'golden.json'];

export function megabytes(bytes: number): string {
  return (bytes / 1024 / 1024).toFixed(1);
}

export async function packageArchive(path: string): Promise<Uint8Array<ArrayBuffer>> {
  if (!existsSync(path)) {
    throw new Error(`${displayPath(path)} does not exist.`);
  }
  const stats = statSync(path);
  if (stats.isFile()) {
    requireSize(stats.size);
    return new Uint8Array(readFileSync(path));
  }

  const archive = new Uint8Array(zipSync(await packageFiles(path)));
  requireSize(archive.length);
  return archive;
}

async function packageFiles(directory: string): Promise<Zippable> {
  const has = (file: string) => existsSync(join(directory, file));
  if (has('manifest.json') && has('src/system.ts')) {
    await buildPlugin(directory);
    return builtPluginFiles(join(directory, 'dist'));
  }
  if (has('manifest.json') && has('system.js')) {
    return builtPluginFiles(directory);
  }
  if (isContentPack(join(directory, 'pack.json'))) {
    requireValidContentPack(directory);
    return contentPackFiles(directory);
  }
  throw new Error(
    [
      `${displayPath(directory)} is no package. Accepted are:`,
      '- the sources of a rule plugin: manifest.json and src/system.ts',
      '- a built rule plugin: manifest.json and system.js',
      '- a content pack: pack.json with a manifest',
    ].join('\n'),
  );
}

function isContentPack(file: string): boolean {
  if (!existsSync(file)) {
    return false;
  }
  try {
    const pack: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return typeof pack === 'object' && pack !== null && 'manifest' in pack;
  } catch {
    // Why: the check of the content pack explains the broken JSON.
    return true;
  }
}

function builtPluginFiles(directory: string): Zippable {
  const files: Zippable = {};
  for (const file of pluginFiles.filter((name) => existsSync(join(directory, name)))) {
    files[file] = readFileSync(join(directory, file));
  }
  const compendium = join(directory, 'compendium');
  if (existsSync(compendium)) {
    for (const { name } of readdirSync(compendium, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
      requireValidContentPack(join(compendium, name));
      Object.assign(files, contentPackFiles(join(compendium, name), `compendium/${name}/`));
    }
  }
  return files;
}

function contentPackFiles(directory: string, prefix = ''): Zippable {
  const files: Zippable = { [`${prefix}pack.json`]: readFileSync(join(directory, 'pack.json')) };
  const images = join(directory, 'images');
  if (existsSync(images)) {
    for (const { name } of readdirSync(images, { withFileTypes: true }).filter((entry) => entry.isFile())) {
      files[`${prefix}images/${name}`] = [readFileSync(join(images, name)), { level: 0 }];
    }
  }
  return files;
}

function requireSize(bytes: number): void {
  if (bytes > maxArchiveBytes) {
    throw new Error(`The archive has ${megabytes(bytes)} MB, the server accepts ${megabytes(maxArchiveBytes)} MB.`);
  }
}
