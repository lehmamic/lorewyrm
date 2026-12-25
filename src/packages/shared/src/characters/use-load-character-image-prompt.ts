import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import type { Environment } from 'relay-runtime';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import type { ImageGeneratorProps } from '../images/image-generator-context';
import { packOf } from '../rule-engine/parse-pack';
import { createRuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import {
  loadRuleEntries,
  loadRuleEntriesByIds,
  type RuleEntryScope,
} from '../rule-engine/rule-entries/load-rule-entries';
import { useLocalize } from '../rule-engine/use-localize';
import { loadPluginSource } from '../rule-engine/use-plugin-source';
import type { useLoadCharacterImagePromptArticleQuery } from './__generated__/useLoadCharacterImagePromptArticleQuery.graphql';
import type {
  useLoadCharacterImagePromptQuery,
  useLoadCharacterImagePromptQuery$data,
} from './__generated__/useLoadCharacterImagePromptQuery.graphql';
import { characterDraftOf } from './character-draft-of';
import { characterImagePrompt, type PromptSubject, publicNpcTexts } from './character-image-prompt';

type CharacterData = NonNullable<useLoadCharacterImagePromptQuery$data['character']>;

const characterQuery = graphql`
  query useLoadCharacterImagePromptQuery($characterId: ID!) {
    character(id: $characterId) {
      name
      state
      additions {
        entryId
        role
      }
      draft {
        state
      }
      npcArticleId
      viewerIsOwner
      ruleSystem {
        id
      }
      currentCampaign {
        campaignId
        viewerCanOpen
      }
      rulePlugin {
        systemId
        version
        replacedEntries {
          from
          to
        }
      }
      rulePluginNeedsClientUpdate
    }
  }
`;

const publicNpcTextsQuery = graphql`
  query useLoadCharacterImagePromptArticleQuery($id: ID!) {
    node(id: $id) {
      ... on Article {
        name
        status
        npc {
          appearance
          background
        }
      }
    }
  }
`;

async function loadSubject(
  environment: Environment,
  character: CharacterData | null,
  locale: RuleEntryScope['locale'],
): Promise<PromptSubject> {
  const articleId = character?.npcArticleId;
  if (!articleId) {
    const state = character?.state ?? character?.draft?.state;
    const draft = state ? characterDraftOf(state, undefined, character?.additions ?? []) : null;
    const rules = await loadRules(environment, character, draft, locale);
    return { kind: 'player', name: character?.name, character: draft, ...rules };
  }
  const data = await fetchQuery<useLoadCharacterImagePromptArticleQuery>(environment, publicNpcTextsQuery, {
    id: articleId,
  })
    .toPromise()
    .catch(() => undefined);
  return { kind: 'npc', texts: publicNpcTexts(data?.node) };
}

async function loadRules(
  environment: Environment,
  character: CharacterData | null,
  draft: CharacterDraft | null,
  locale: RuleEntryScope['locale'],
) {
  const plugin = character?.rulePluginNeedsClientUpdate ? null : character?.rulePlugin;
  const source = plugin ? await loadPluginSource(environment, plugin).catch(() => null) : null;
  const pack: PluginPack | null = packOf(source);
  if (!character || !plugin || !pack) {
    return { pack, find: () => null };
  }
  const { currentCampaign, viewerIsOwner, ruleSystem } = character;
  const scope: RuleEntryScope = {
    systemId: ruleSystem.id,
    campaignId: currentCampaign?.viewerCanOpen ? currentCampaign.campaignId : null,
    onlyAssigned: !viewerIsOwner,
    onlyUnlocked: false,
    locale,
  };
  const entries = createRuleEntries(
    pack,
    {
      byFilter: (filter) => loadRuleEntries(environment, scope, filter),
      byIds: (ids) => loadRuleEntriesByIds(environment, scope, ids),
    },
    new Map(plugin.replacedEntries.map(({ from, to }) => [from, to])),
  );
  await entries
    .load([...(draft?.entries ?? []), ...(draft?.additions ?? [])].map(({ id }) => id))
    .catch(() => undefined);
  return { pack, find: entries.findEntry() };
}

export function useLoadCharacterImagePrompt() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const localize = useLocalize();
  const environment = useRelayEnvironment();

  return useCallback(
    async (characterId: string, shape: ImageGeneratorProps['shape']): Promise<string> => {
      const data = await fetchQuery<useLoadCharacterImagePromptQuery>(environment, characterQuery, { characterId })
        .toPromise()
        .catch(() => undefined);

      return characterImagePrompt({
        subject: await loadSubject(environment, data?.character ?? null, locale),
        localize,
        labels: {
          intro:
            shape === 'square'
              ? t`A portrait of this character from a tabletop role-playing game.`
              : t`A wide cover picture of this character from a tabletop role-playing game.`,
          name: t`Name`,
          level: t`Level`,
          appearance: t`Appearance`,
          background: t`Background`,
        },
      });
    },
    [environment, locale, localize, t],
  );
}
