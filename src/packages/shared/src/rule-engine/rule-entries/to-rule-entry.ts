import { graphql } from 'react-relay';
import { readInlineData } from 'relay-runtime';

import type { Entry } from '@lorewyrm/plugin-api';

import type { Locale } from '../../i18n/locale';
import type { toRuleEntry_entry$key } from './__generated__/toRuleEntry_entry.graphql';
import type { RuleEntry } from './rule-entry';

const rulePartNames = [
  'data',
  'choices',
  'grants',
  'rolls',
  'progression',
  'prerequisites',
  'params',
  'capacity',
  'contents',
  'rollTable',
] as const;

export function toRuleEntry(key: toRuleEntry_entry$key, locale: Locale): RuleEntry {
  const node = readInlineData(
    graphql`
      fragment toRuleEntry_entry on CompendiumEntry @inline {
        id
        replacedIds
        type
        name
        description
        summary
        restricted
        removed
        tags
        data
        choices
        grants
        rolls
        progression
        prerequisites
        params
        capacity
        contents
        rollTable
        imageId
        imageCampaignId
        imageUrl
        imageAlt
      }
    `,
    key,
  );
  const texts = (text: string) => ({ en: text, [locale]: text });
  const rules = Object.fromEntries(
    rulePartNames.flatMap((name) => {
      const json = node[name];
      return json ? [[name, JSON.parse(json) as unknown]] : [];
    }),
  );

  return {
    entry: {
      id: node.id,
      type: node.type,
      name: texts(node.name),
      tags: [...node.tags],
      ...(node.description ? { description: texts(node.description) } : {}),
      ...(node.summary ? { summary: texts(node.summary) } : {}),
      ...rules,
    } as Entry,
    isOpen: !node.restricted && !node.removed,
    isInCompendium: true,
    replacedIds: node.replacedIds,
    ...(node.imageId || node.imageUrl
      ? {
          image: {
            id: node.imageId ?? null,
            campaignId: node.imageCampaignId ?? null,
            url: node.imageUrl ?? null,
            alt: node.imageAlt ?? '',
          },
        }
      : {}),
  };
}
