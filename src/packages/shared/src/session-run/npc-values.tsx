import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Spinner, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { factsBeforeHeading } from '../compendium/split-description';
import { useEntryContent } from '../compendium/use-entry-content';
import { CharacterCoreValueList } from '../core-values/character-core-value-list';
import { CoreValueList } from '../core-values/core-value-list';
import { statblockCoreValues } from '../core-values/core-values';
import { useLocalize } from '../rule-engine/use-localize';
import { parseStatblockData } from '../statblocks/statblock-data';
import { useStatblockView } from '../statblocks/use-statblock-view';
import type { npcValues_article$key } from './__generated__/npcValues_article.graphql';
import type { npcValues_entry$data, npcValues_entry$key } from './__generated__/npcValues_entry.graphql';
import type { LoadedCampaignRules } from './campaign-rules';

function Note({ children }: { children: string }) {
  return (
    <Text size={TextSize.Small} color={TextColor.Muted}>
      {children}
    </Text>
  );
}

function OwnStatblockValues({ pack, pluginId, source }: { pack: PluginPack; pluginId: string; source: string }) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { view, failure } = useStatblockView(
    pluginId,
    useMemo(() => parseStatblockData(source), [source]),
  );

  if (failure) {
    return <Note>{t`The stat block could not be shown`}</Note>;
  }
  return view ? (
    <CoreValueList values={statblockCoreValues(pack, view, localize)} />
  ) : (
    <Spinner label={t`Loading the stat block`} />
  );
}

function EntryValues({ pack, entry }: { pack: PluginPack; entry: npcValues_entry$data[number] }) {
  const localize = useLocalize();
  const { facts, body } = useEntryContent()(entry);

  return (
    <CoreValueList values={statblockCoreValues(pack, { facts: [...facts, ...factsBeforeHeading(body)] }, localize)} />
  );
}

export type NpcEntries = { entries: npcValues_entry$key } | { pending: ReactNode };

type NpcValuesProps = { article: npcValues_article$key; rules: LoadedCampaignRules; statblockEntries: NpcEntries };

export function NpcValues({ article, rules: { pack, pluginId }, statblockEntries }: NpcValuesProps) {
  const { t } = useLingui();
  const { npc } = useFragment(
    graphql`
      fragment npcValues_article on Article {
        npc {
          statblock {
            entryId
            statblockId
            characterId
            character {
              id
              ...characterCoreValueList_character
            }
            statblock {
              data
              view(locale: $locale) {
                data
              }
            }
          }
        }
      }
    `,
    article,
  );
  const entries = useFragment(
    graphql`
      fragment npcValues_entry on CompendiumEntry @relay(plural: true) {
        id
        replacedIds
        type
        language
        restricted
        description
        data
        view
        facets {
          key
          label
          values
        }
        relations {
          facet
          label
        }
      }
    `,
    'entries' in statblockEntries ? statblockEntries.entries : null,
  );
  const { entryId, statblockId, characterId, character, statblock } = npc?.statblock ?? {};

  if (entryId) {
    if ('pending' in statblockEntries) {
      return statblockEntries.pending;
    }
    const entry = entries?.find(({ id, replacedIds }) => id === entryId || replacedIds.includes(entryId));
    if (entry?.restricted) {
      return <Note>{t`This entry is locked`}</Note>;
    }
    return entry ? <EntryValues pack={pack} entry={entry} /> : <Note>{t`This stat block no longer exists`}</Note>;
  }
  if (characterId) {
    return character ? (
      <CharacterCoreValueList character={character} pack={pack} />
    ) : (
      <Note>{t`This character sheet no longer exists`}</Note>
    );
  }
  if (!statblockId) {
    return <Note>{t`No stat block`}</Note>;
  }
  if (!statblock) {
    return <Note>{t`This stat block no longer exists`}</Note>;
  }
  return (
    pluginId && <OwnStatblockValues pack={pack} pluginId={pluginId} source={statblock.view?.data ?? statblock.data} />
  );
}
