import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, MigrateRequest } from '@lorewyrm/plugin-api';

import { migrateChoices } from './migrate-choices';

const character: CharacterDraft = { systemId: 'demo', values: {}, choices: {}, entries: [] };

describe('migrateChoices', () => {
  it('keeps the additions away from the plugin and puts them back', async () => {
    const migrate = vi.fn((request: MigrateRequest) =>
      Promise.resolve({ ...request.character, additions: [{ id: 'demo:item:made-up' }] }),
    );
    const additions: CharacterDraft['additions'] = [{ id: 'demo:item:gift' }];

    await expect(
      migrateChoices({ character: { ...character, additions }, fromVersion: '1.0.0' }, migrate),
    ).resolves.toEqual({ ...character, additions });
    await expect(migrateChoices({ character, fromVersion: '1.0.0' }, migrate)).resolves.toEqual(character);
    expect(migrate.mock.calls).toEqual([[{ character, fromVersion: '1.0.0' }], [{ character, fromVersion: '1.0.0' }]]);
  });
});
