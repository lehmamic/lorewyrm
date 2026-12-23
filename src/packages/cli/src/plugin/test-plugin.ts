import {
  type MigratedSnapshot,
  type PluginDirectory,
  readPluginDirectory,
  verifyPluginContract,
  verifyPluginMigrations,
} from '@lorewyrm/plugin-api/testing';

import { schemaErrors } from '../schema-errors.ts';
import { buildPlugin } from './build-plugin.ts';

export type TestedPlugin = PluginDirectory & { migrated: MigratedSnapshot[] };

export async function buildAndTestPlugin(directory: string): Promise<TestedPlugin> {
  const { id, version } = await buildPlugin(directory);
  const plugin = readPluginDirectory(directory);
  const { failures, migrated } = verifyPluginMigrations(plugin.bundle, plugin.snapshots, { schemaErrors });
  const problems = [...verifyPluginContract(plugin.bundle, plugin.golden), ...failures];
  if (problems.length > 0) {
    throw new Error(`${id} ${version} failed:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  }
  return { ...plugin, migrated };
}

export async function testPlugin(directory: string): Promise<string> {
  const { bundle, golden, snapshots } = await buildAndTestPlugin(directory);
  const { id, version } = bundle.manifest;
  const releases = new Set(snapshots.map((snapshot) => snapshot.version)).size;
  const migrations = releases > 0 ? `, ${snapshots.length} characters of ${releases} releases migrated` : '';
  return `${id} ${version}: ${golden.length} golden cases passed${migrations}`;
}
