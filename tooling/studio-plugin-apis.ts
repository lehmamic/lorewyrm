import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { supportedApiVersions } from '../src/packages/plugin-api/src/v1/contract.ts';

// Published at every release of the Studio, the server reads it there. See docs/05-studio-release.md.
export const studioPluginApisFile = 'studio-plugin-apis.json';

export function writeStudioPluginApis(folder: string): string {
  const path = join(folder, studioPluginApisFile);
  writeFileSync(path, `${JSON.stringify({ pluginApis: supportedApiVersions })}\n`);
  return path;
}

if (import.meta.main) {
  console.log(`Wrote ${writeStudioPluginApis(resolve(process.argv[2] ?? 'src/studio/release'))}.`);
}
