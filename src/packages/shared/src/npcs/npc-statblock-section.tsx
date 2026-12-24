import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { Alert, Text, Tone } from '@lorewyrm/design-system';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { CompendiumEntryView } from '../compendium/compendium-entry-view';
import { useLocale } from '../i18n/locale-provider';
import { campaignStatblocksPath } from '../routing/app-path';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { BaseMissingAlert } from '../statblocks/base-missing-alert';
import { StatblockBody } from '../statblocks/statblock-body';
import { parseStatblockData } from '../statblocks/statblock-data';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import { useStatblockView } from '../statblocks/use-statblock-view';
import type { npcStatblockSectionEntryQuery } from './__generated__/npcStatblockSectionEntryQuery.graphql';
import type { npcStatblockSectionOwnQuery } from './__generated__/npcStatblockSectionOwnQuery.graphql';
import { NpcCharacterSummary } from './npc-character-summary';
import type { NpcStatblockChoice } from './npc-draft';

function MissingStatblock() {
  const { t } = useLingui();

  return (
    <Alert
      tone={Tone.Info}
      title={t`This stat block no longer exists`}
      description={t`Choose another one when you edit the article.`}
    />
  );
}

function EntryStatblock({ campaignId, entryId }: { campaignId: string; entryId: string }) {
  const { locale } = useLocale();
  const { compendiumEntriesByIds } = useLazyLoadQuery<npcStatblockSectionEntryQuery>(
    graphql`
      query npcStatblockSectionEntryQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
    { fetchPolicy: 'store-and-network' },
  );
  const entry = compendiumEntriesByIds[0];

  return entry ? (
    <>
      <Text>
        <CompendiumEntryLink entryId={entryId}>{entry.name}</CompendiumEntryLink>
      </Text>
      <CompendiumEntryView entry={entry} campaignId={campaignId} />
    </>
  ) : (
    <MissingStatblock />
  );
}

function OwnStatblockBody({ pluginId, source }: { pluginId: string; source: string }) {
  const data = useMemo(() => parseStatblockData(source), [source]);

  return <StatblockBody {...useStatblockView(pluginId, data)} />;
}

function OwnStatblock({ campaignId, statblockId }: { campaignId: string; statblockId: string }) {
  const { locale } = useLocale();
  const { campaign, statblock } = useLazyLoadQuery<npcStatblockSectionOwnQuery>(
    graphql`
      query npcStatblockSectionOwnQuery($campaignId: ID!, $id: ID!, $locale: String!) {
        campaign(id: $campaignId) {
          id
          rulePlugin {
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
        }
        statblock(id: $id) {
          id
          name
          data
          view(locale: $locale) {
            data
            isBaseAvailable
          }
        }
      }
    `,
    { campaignId, id: statblockId, locale },
    { fetchPolicy: 'store-and-network' },
  );

  if (!statblock) {
    return <MissingStatblock />;
  }

  return (
    <>
      <Text>
        <Link to={campaignStatblocksPath(campaignId, statblock.id)}>{statblock.name}</Link>
      </Text>
      {statblock.view?.isBaseAvailable === false && <BaseMissingAlert />}
      <RulesBoundary plugin={campaign?.rulePlugin} needsClientUpdate={campaign?.rulePluginNeedsClientUpdate ?? false}>
        {({ pack, replacedEntries, pluginId, systemId }) => (
          <RuleEntriesProvider
            systemId={systemId}
            campaignId={campaignId}
            onlyUnlocked
            pack={pack}
            replacedEntries={replacedEntries}
          >
            <OwnStatblockBody pluginId={pluginId} source={statblock.view?.data ?? statblock.data} />
          </RuleEntriesProvider>
        )}
      </RulesBoundary>
    </>
  );
}

export type NpcStatblockSectionProps = { campaignId: string; choice: NpcStatblockChoice; sectionLevel: 4 | 5 };

export function NpcStatblockSection({ campaignId, choice, sectionLevel }: NpcStatblockSectionProps) {
  switch (choice.kind) {
    case StatblockSourceKind.Entry:
      return <EntryStatblock campaignId={campaignId} entryId={choice.id} />;
    case StatblockSourceKind.Character:
      return <NpcCharacterSummary campaignId={campaignId} characterId={choice.id} sectionLevel={sectionLevel} />;
    default:
      return <OwnStatblock campaignId={campaignId} statblockId={choice.id} />;
  }
}
