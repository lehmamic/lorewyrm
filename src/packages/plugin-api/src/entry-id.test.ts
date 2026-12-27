import { expect, it } from 'vitest';

import { isEntryId } from './entry-id.ts';

it.each(['demo:class:guard', 'dnd-2024:item:entertainers-pack'])('accepts %s', (id) => {
  expect(isEntryId(id)).toBe(true);
});

it.each([
  '',
  'owned',
  'demo:class',
  'demo:class:guard:old',
  'demo:class:Guard',
  'demo:class:guard#skill',
  `demo:class:${'a'.repeat(200)}`,
])('refuses %j', (id) => {
  expect(isEntryId(id)).toBe(false);
});
