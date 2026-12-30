import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { headingSlugs } from './index.ts';

type Case = { name: string; markdown: string; slugs: string[] };

const cases = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../plugin-api/fixtures/heading-slug-cases.json'), 'utf8'),
) as Case[];

describe('the slugs of the headings', () => {
  it.each(cases)('reads $name', ({ markdown, slugs }) => expect(headingSlugs(markdown)).toEqual(slugs));
});
