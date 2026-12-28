import { graphql } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import { PeekFrame, PeekNotFound } from '../links/peek-frame';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignStatblocksPath } from '../routing/app-path';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../rule-engine/rules-boundary';
import type { statblockPeekQuery } from './__generated__/statblockPeekQuery.graphql';
import { StatblockOrigin } from './statblock-origin';
import { PeekStatblock } from './statblock-peek.styled';
import { StatblockReading } from './statblock-reading';

export function StatblockPeek({ id, campaignId }: { id: string; campaignId: string | null }) {
  const { locale } = useLocale();
  const { campaign, statblock } = useRevisitedQuery<statblockPeekQuery>(
    graphql`
      query statblockPeekQuery($campaignId: ID!, $id: ID!, $locale: String!) {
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
          campaignId
          copiedFromEntryId
          baseEntryId
          baseStatblockId
          view(locale: $locale) {
            baseName
          }
          ...statblockReading_statblock
        }
      }
    `,
    { campaignId: campaignId ?? '', id, locale },
  );

  if (!statblock) {
    return <PeekNotFound />;
  }

  return (
    <PeekFrame title={statblock.name} path={campaignStatblocksPath(statblock.campaignId, id)}>
      <PeekStatblock>
        <StatblockOrigin
          campaignId={statblock.campaignId}
          baseName={statblock.view?.baseName ?? null}
          baseEntryId={statblock.baseEntryId ?? null}
          baseStatblockId={statblock.baseStatblockId ?? null}
          copiedFromEntryId={statblock.copiedFromEntryId ?? null}
        />
        <RulesBoundary plugin={campaign?.rulePlugin} needsClientUpdate={campaign?.rulePluginNeedsClientUpdate ?? false}>
          {({ pack, replacedEntries, pluginId, systemId }) => (
            <RuleEntriesProvider
              systemId={systemId}
              campaignId={statblock.campaignId}
              onlyUnlocked
              pack={pack}
              replacedEntries={replacedEntries}
            >
              <StatblockReading statblock={statblock} pluginId={pluginId} />
            </RuleEntriesProvider>
          )}
        </RulesBoundary>
      </PeekStatblock>
    </PeekFrame>
  );
}
