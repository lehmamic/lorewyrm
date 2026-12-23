import { readPluginDirectory, verifyPluginContract } from '@lorewyrm/plugin-api/testing';

import { buildPlugin } from './build-plugin.ts';

export async function testPlugin(directory: string): Promise<string> {
  const { id, version } = await buildPlugin(directory);
  const { bundle, golden } = readPluginDirectory(directory);
  const failures = verifyPluginContract(bundle, golden);
  if (failures.length > 0) {
    throw new Error(`${id} ${version} failed:\n${failures.map((failure) => `- ${failure}`).join('\n')}`);
  }
  return `${id} ${version}: ${golden.length} golden cases passed`;
}
