import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { GoldenCase, PluginBundle, PluginManifest, PluginPack } from '@lorewyrm/plugin-api';
import { verifyPluginContract } from '@lorewyrm/plugin-api/testing';

import { readJson } from '../read-json.ts';
import { type BuildOptions, buildPlugin } from './build-plugin.ts';

export async function testPlugin(
  directory: string,
  { prerelease, output = join(directory, 'dist') }: BuildOptions = {},
): Promise<string> {
  const { id, version } = await buildPlugin(directory, { prerelease, output });
  const bundle: PluginBundle = {
    manifest: readJson<PluginManifest>(join(output, 'manifest.json')),
    script: readFileSync(join(output, 'system.js'), 'utf8'),
    pack: readJson<PluginPack>(join(output, 'pack.json')),
  };
  const goldenPath = join(output, 'golden.json');
  const golden = existsSync(goldenPath) ? readJson<GoldenCase[]>(goldenPath) : [];

  const failures = verifyPluginContract(bundle, golden);
  if (failures.length > 0) {
    throw new Error(`${id} ${version} failed:\n${failures.map((failure) => `- ${failure}`).join('\n')}`);
  }
  return `${id} ${version}: ${golden.length} golden cases passed`;
}
