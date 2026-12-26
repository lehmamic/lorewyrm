import type { LocalizedText, PluginBundle, PluginPack } from '@lorewyrm/plugin-api';

const named = (en: string): LocalizedText => ({ en });

const detail = (id: string, label: string, extra: Record<string, unknown> = {}) => ({
  id,
  label: named(label),
  ...extra,
});

const bound = (id: string, widget: 'text' | 'markdown' = 'text') => ({
  id,
  widget,
  bind: `data.details.${id}`,
  hideEmpty: true,
});

export const detailsPack: PluginPack = {
  entries: [],
  sheet: {
    tabs: [
      { id: 'story', label: named('Story') },
      { id: 'other', label: named('Other') },
    ],
    sections: [
      { id: 'origin', label: named('Origin'), tab: 'story', fields: [bound('homeland')] },
      {
        id: 'person',
        label: named('Person'),
        tab: 'story',
        fields: [
          bound('faith'),
          bound('creed'),
          { id: 'stature', widget: 'text', label: named('Stature'), bind: 'texts.size' },
          { id: 'also', widget: 'aliases', label: named('Further names'), bind: 'aliases', hideEmpty: true },
        ],
      },
      {
        id: 'nature',
        label: named('Nature'),
        tab: 'story',
        fields: [bound('ideals'), bound('flaws')],
      },
      { id: 'looks', label: named('Looks'), tab: 'story', fields: [bound('looks', 'markdown')] },
      { id: 'gear', label: named('Gear'), tab: 'other', fields: [bound('homeland')] },
    ],
  },
  workflows: [
    {
      id: 'create',
      kind: 'create',
      label: named('Create'),
      steps: [
        {
          id: 'details',
          kind: 'text',
          label: named('Details'),
          fields: [
            detail('homeland', 'Homeland'),
            detail('faith', 'Faith', { section: 'person', maxLength: 20 }),
            detail('creed', 'Creed', {
              section: 'person',
              options: [
                { id: 'tide', label: named('Tide') },
                { id: 'stone', label: named('Stone') },
              ],
            }),
            detail('ideals', 'Ideals', { section: 'nature', multiline: true, maxLength: 40 }),
            detail('flaws', 'Flaws', { section: 'nature', multiline: true }),
            detail('looks', 'Looks', { section: 'looks', multiline: true }),
          ],
        },
      ],
    },
  ],
};

export const detailsBundle: PluginBundle = {
  manifest: { id: 'salt-road', name: named('Salt Road'), version: '1.0.0', api: '1.30' } as PluginBundle['manifest'],
  pack: detailsPack,
  script: '',
};
