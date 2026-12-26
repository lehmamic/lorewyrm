import { describe, expect, it } from 'vitest';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { detailsPack } from '../test/details-plugin';
import { type DetailGroup, detailGroups, sheetFieldOf } from './detail-groups';

const character: CharacterDraft = { systemId: 'salt-road', level: 1, values: {}, choices: {}, entries: [] };

const shapeOf = ({ facts, texts, others }: DetailGroup) => ({
  facts: facts.map((fact) => `${fact.kind}:${sheetFieldOf(fact).id}`),
  texts: texts.map(({ id }) => id),
  others: others.map(({ id }) => id),
});

describe('detailGroups', () => {
  it('sorts the fields of a section into facts, texts and the rest', () => {
    const groups = detailGroups(detailsPack, character);

    expect([...groups.keys()]).toEqual(['person', 'nature', 'looks']);
    expect(shapeOf(groups.get('person')!)).toEqual({
      facts: ['detail:faith', 'detail:creed', 'rule:stature', 'aliases:also'],
      texts: [],
      others: [],
    });
    expect(shapeOf(groups.get('nature')!)).toEqual({ facts: [], texts: ['ideals', 'flaws'], others: [] });
    expect(groups.get('looks')!.texts[0]).toMatchObject({ isMarkdown: true, maxLength: 20_000 });
  });

  it('leaves out the fields of a step that does not apply to the character', () => {
    const [create] = detailsPack.workflows!;
    const pack: PluginPack = {
      ...detailsPack,
      workflows: [{ ...create!, steps: [{ ...create!.steps[0]!, when: { has: 'salt-road:path:none' } }] }],
    };

    expect([...detailGroups(pack, character).keys()]).toEqual(['person']);
    expect(shapeOf(detailGroups(pack, character).get('person')!)).toMatchObject({
      facts: ['rule:stature', 'aliases:also'],
      others: ['faith', 'creed'],
    });
  });

  it('has no group for a plugin without sections on its fields', () => {
    const [create] = detailsPack.workflows!;
    const pack: PluginPack = {
      ...detailsPack,
      sheet: { ...detailsPack.sheet!, sections: detailsPack.sheet!.sections.filter(({ id }) => id !== 'person') },
      workflows: [
        {
          ...create!,
          steps: [
            {
              ...create!.steps[0]!,
              fields: create!.steps[0]!.fields!.map((field) => ({ ...field, section: undefined })),
            },
          ],
        },
      ],
    };

    expect(detailGroups(pack, character).size).toBe(0);
  });
});
