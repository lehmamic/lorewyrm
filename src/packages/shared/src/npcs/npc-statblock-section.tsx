import { useMemo } from 'react';
import { graphql } from 'react-relay';

import { Text } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { LinkKind } from '../links/link-kind';
import { PageOrPanelLink } from '../links/page-or-panel-link';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignStatblocksPath } from '../routing/app-path';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import { BaseMissingAlert } from '../statblocks/base-missing-alert';
import { StatblockBody } from '../statblocks/statblock-body';
import { parseStatblockData } from '../statblocks/statblock-data';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import { useStatblockView } from '../statblocks/use-statblock-view';
import type { npcStatblockSectionOwnQuery } from './__generated__/npcStatblockSectionOwnQuery.graphql';
import { NpcCharacterSummary } from './npc-character-summary';
import type { NpcStatblockChoice } from './npc-draft';
import { NpcEntryStatblock } from './npc-entry-statblock';
import { MissingStatblock } from './npc-missing-statblock';
import type { SavedPick } from './statblock-picks';

function OwnStatblockBody({ pluginId, source }: { pluginId: string; source: string }) {
  const data = useMemo(() => parseStatblockData(source), [source]);

  return <StatblockBody {...useStatblockView(pluginId, data)} />;
}

function OwnStatblock({ campaignId, statblockId }: { campaignId: string; statblockId: string }) {
  const { locale } = useLocale();
  const { campaign, statblock } = useRevisitedQuery<npcStatblockSectionOwnQuery>(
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
  );

  if (!statblock) {
    return <MissingStatblock />;
  }

  return (
    <>
      <Text>
        <PageOrPanelLink
          reference={{ kind: LinkKind.Statblock, id: statblock.id }}
          path={campaignStatblocksPath(campaignId, statblock.id)}
        >
          {statblock.name}
        </PageOrPanelLink>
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

export type NpcStatblockSectionProps = {
  campaignId: string;
  articleId: string;
  choice: NpcStatblockChoice;
  picks: readonly SavedPick[];
  sectionLevel: 4 | 5;
};

export function NpcStatblockSection({ campaignId, articleId, choice, picks, sectionLevel }: NpcStatblockSectionProps) {
  switch (choice.kind) {
    case StatblockSourceKind.Entry:
      return <NpcEntryStatblock campaignId={campaignId} articleId={articleId} entryId={choice.id} picks={picks} />;
    case StatblockSourceKind.Character:
      return <NpcCharacterSummary campaignId={campaignId} characterId={choice.id} sectionLevel={sectionLevel} />;
    default:
      return <OwnStatblock campaignId={campaignId} statblockId={choice.id} />;
  }
}
