import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { supportedApiVersions } from '../src/packages/plugin-api/src/v1/contract.ts';
import { studioPluginApisFile, writeStudioPluginApis } from './studio-plugin-apis.ts';

it('writes the plugin APIs of this Studio', () => {
  const path = writeStudioPluginApis(mkdtempSync(join(tmpdir(), 'studio-plugin-apis-')));

  expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ pluginApis: supportedApiVersions });
});

it('is written, checked and uploaded by the release workflow', () => {
  const workflow = readFileSync('.github/workflows/release.yml', 'utf8');

  expect(workflow).toContain('node tooling/studio-plugin-apis.ts src/studio/release');
  expect(workflow).toMatch(new RegExp(`for file in .* ${studioPluginApisFile}; do`));
  expect(workflow).toContain(`src/studio/release/${studioPluginApisFile}\n`);
});

it('has the name that the server looks for', () => {
  const server = readFileSync('src/DmTool.Infrastructure/StudioReleases/GitHubStudioReleases.cs', 'utf8');

  expect(server).toContain(`FileName = "${studioPluginApisFile}"`);
});
