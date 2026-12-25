import { useLingui } from '@lingui/react/macro';
import { Sparkles } from 'lucide-react';
import { graphql } from 'react-relay';

import { Spinner } from '@lorewyrm/design-system';
import type { CharacterDraft, Entry, EntryViews, LocalizedText, Theme } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { useCharacterSheet } from '../character-sheet/use-character-sheet';
import { EntryType } from '../compendium/entry-type';
import { useLocale } from '../i18n/locale-provider';
import { useFreshQuery } from '../relay/use-fresh-query';
import type { LoadedRules } from '../rule-engine/rules-boundary';
import type { printCharacterSpellsQuery } from './__generated__/printCharacterSpellsQuery.graphql';
import { PrintEntryCards } from './cards/print-entry-cards';
import { maximumCards, TooManyCards } from './cards/too-many-cards';
import { PrintMessage } from './print-message';

type PrintCharacterSpellsProps = LoadedRules & {
  name: string;
  character: CharacterDraft;
  stored: CharacterSheetData | null;
  campaignId: string | null;
  viewerIsOwner: boolean;
};

type SpellCardsProps = {
  ids: readonly string[];
  title: string;
  campaignId: string | null;
  includeOwnBooks: boolean;
  attribution: LocalizedText | undefined;
  packEntries: readonly Entry[];
  packViews: EntryViews | undefined;
  theme: Theme | undefined;
};

function SpellCards({
  ids,
  title,
  campaignId,
  includeOwnBooks,
  attribution,
  packEntries,
  packViews,
  theme,
}: SpellCardsProps) {
  const { locale } = useLocale();
  const { compendiumEntriesByIds } = useFreshQuery<printCharacterSpellsQuery>(
    graphql`
      query printCharacterSpellsQuery($ids: [String!]!, $campaignId: ID, $includeOwnBooks: Boolean!, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: $includeOwnBooks, locale: $locale) {
          ...printEntryCards_entries
        }
      }
    `,
    { ids, campaignId, includeOwnBooks, locale },
  );

  return (
    <PrintEntryCards
      entries={compendiumEntriesByIds}
      title={title}
      requestedCount={ids.length}
      attribution={attribution}
      packEntries={packEntries}
      packViews={packViews}
      theme={theme}
    />
  );
}

export function PrintCharacterSpells({
  name,
  character,
  stored,
  campaignId,
  viewerIsOwner,
  pack,
  pluginId,
}: PrintCharacterSpellsProps) {
  const { t } = useLingui();
  const data = useCharacterSheet(pluginId, character, false, stored);

  if (!data) {
    return <Spinner label={t`Loading the spells`} />;
  }
  if (data.hasFailed) {
    return (
      <PrintMessage
        icon={<Sparkles />}
        title={t`The rule system could not calculate this character`}
        description={t`Calculated values are missing until the character is complete.`}
      />
    );
  }
  const ids = (data.stats.entries ?? []).map(({ id }) => id).filter((id) => id.split(':')[1] === EntryType.Spell);

  if (ids.length === 0) {
    return <PrintMessage icon={<Sparkles />} title={t`This character has no spells`} />;
  }
  if (ids.length > maximumCards) {
    return <TooManyCards count={ids.length} />;
  }
  return (
    <SpellCards
      ids={ids}
      title={t`${name}: spells`}
      campaignId={campaignId}
      includeOwnBooks={viewerIsOwner}
      attribution={pack.attribution}
      packEntries={pack.entries.filter(({ id }) => ids.includes(id))}
      packViews={pack.entryViews}
      theme={pack.theme}
    />
  );
}
