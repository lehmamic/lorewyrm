import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { generateSchemaTypes } from './generate-schema-types.ts';

it('keeps the generated schema types up to date, run npm run schema:types', async () => {
  const committed = readFileSync(`${import.meta.dirname}/../src/packages/system-api/src/v1/schema-types.ts`, 'utf8');

  expect(await generateSchemaTypes()).toBe(committed);
});
