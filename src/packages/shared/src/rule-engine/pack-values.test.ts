import { expect, it } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { withPackValues } from './pack-values';

const pack: PluginPack = {
  entries: [],
  workflows: [],
  values: { grit: { label: { en: 'Grit' } } },
  sheet: {
    sections: [
      {
        id: 'main',
        label: { en: 'Main' },
        fields: [{ id: 'luck', widget: 'resource', bind: 'resources.luck', label: { en: 'Luck' } }],
      },
    ],
  },
};

it('keeps the names of the plugin, from its values and its sheet fields, before those of content packs', () => {
  const { values } = withPackValues(pack, {
    grit: { label: { en: 'Nerve' } },
    luck: { label: { en: 'Chance' } },
    sparks: { label: { en: 'Sparks' } },
  });

  expect(values).toEqual({
    grit: { label: { en: 'Grit' } },
    luck: { label: { en: 'Luck' } },
    sparks: { label: { en: 'Sparks' } },
  });
});
