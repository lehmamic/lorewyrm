import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { GoldenCase, PluginBundle, PluginManifest, PluginPack } from '@lorewyrm/plugin-api';
import {
  type MigratedSnapshot,
  type PluginDirectory,
  readCharacterSnapshots,
  readCompendiumEntries,
  verifyPluginContract,
  verifyPluginMigrations,
} from '@lorewyrm/plugin-api/testing';

import { readJson } from '../read-json.ts';
import { schemaErrors } from '../schema-errors.ts';
import { type BuildOptions, buildPlugin } from './build-plugin.ts';

export type TestedPlugin = PluginDirectory & { migrated: MigratedSnapshot[] };

export async function buildAndTestPlugin(
  directory: string,
  { prerelease, output = join(directory, 'dist') }: BuildOptions = {},
): Promise<TestedPlugin> {
  const { id, version } = await buildPlugin(directory, { prerelease, output });
  const bundle: PluginBundle = {
    manifest: readJson<PluginManifest>(join(output, 'manifest.json')),
    script: readFileSync(join(output, 'system.js'), 'utf8'),
    pack: readJson<PluginPack>(join(output, 'pack.json')),
  };
  const goldenPath = join(output, 'golden.json');
  const golden = existsSync(goldenPath) ? readJson<GoldenCase[]>(goldenPath) : [];
  const snapshots = readCharacterSnapshots(directory);
  const compendium = readCompendiumEntries(output);

  const { failures, migrated } = verifyPluginMigrations(bundle, snapshots, { compendium, schemaErrors });
  const problems = [...verifyPluginContract(bundle, golden, { compendium }), ...failures];
  if (problems.length > 0) {
    throw new Error(`${id} ${version} failed:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  }
  return { directory, bundle, compendium, golden, snapshots, migrated };
}

export async function testPlugin(directory: string, options?: BuildOptions): Promise<string> {
  const { bundle, golden, snapshots } = await buildAndTestPlugin(directory, options);
  const { id, version } = bundle.manifest;
  const releases = new Set(snapshots.map((snapshot) => snapshot.version)).size;
  const migrations = releases > 0 ? `, ${snapshots.length} characters of ${releases} releases migrated` : '';
  return `${id} ${version}: ${golden.length} golden cases passed${migrations}`;
}
