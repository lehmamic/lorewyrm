import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import packageJson from '../package.json' with { type: 'json' };
import { createTestHostApi } from './testing/index.ts';
import { supportedApiVersions } from './v1/index.ts';

it('has the major and minor version of the host API', () => {
  const apiVersion = packageJson.version.split('.').slice(0, 2).join('.');

  expect(apiVersion).toBe(supportedApiVersions.at(-1));
  expect(apiVersion).toBe(createTestHostApi().apiVersion);
});

it('names the current version in its README', () => {
  const api = supportedApiVersions.at(-1);

  expect(readFileSync(new URL('../README.md', import.meta.url), 'utf8')).toContain(
    `\`${api}.x\` describes API \`${api}\``,
  );
});
