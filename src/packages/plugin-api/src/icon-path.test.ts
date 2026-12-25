import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { isIconPath } from './icon-path.ts';

type Case = { name: string; path: string; valid: boolean };

const cases = JSON.parse(readFileSync(new URL('../fixtures/icon-path-cases.json', import.meta.url), 'utf8')) as Case[];

describe('isIconPath', () => {
  it.each(cases)('$name: $valid', ({ path, valid }) => {
    expect(isIconPath(path)).toBe(valid);
  });
});
