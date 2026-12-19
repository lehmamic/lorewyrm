import { expect, it } from 'vitest';

import { isMutation } from './is-mutation';

it.each([
  ['mutation renameWorldMutation(\n  $input: RenameWorldInput!\n) {\n  renameWorld(input: $input) { id }\n}\n', true],
  ['\n  mutation { signOut }', true],
  ['query worldsQuery {\n  worlds { id }\n}\n', false],
  ['query mutationLogQuery { mutation }', false],
  ['{ worlds { id } }', false],
])('tells from %j whether it changes data', (query, expected) => {
  expect(isMutation({ query })).toBe(expected);
});
