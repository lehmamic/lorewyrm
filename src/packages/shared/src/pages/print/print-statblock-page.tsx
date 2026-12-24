import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';
import { graphql } from 'react-relay';
import { useParams } from 'react-router';

import { useLocale } from '../../i18n/locale-provider';
import { PrintLayout } from '../../print/print-layout';
import { PrintMessage } from '../../print/print-message';
import { PrintStatblock } from '../../print/print-statblock';
import { useFreshQuery } from '../../relay/use-fresh-query';
import { AppPath, campaignStatblocksPath } from '../../routing/app-path';
import { RuleEntriesProvider } from '../../rule-engine/rule-entries/rule-entries-provider';
import { type LoadedRules, RulesBoundary } from '../../rule-engine/rules-boundary';
import { ResourceNotFound } from '../not-found/resource-not-found';
import type { printStatblockPageCampaignQuery } from './__generated__/printStatblockPageCampaignQuery.graphql';
import type { printStatblockPageQuery } from './__generated__/printStatblockPageQuery.graphql';

function StatblockCards({
  campaignId,
  statblockId,
  pluginId,
  pack,
}: LoadedRules & {
  campaignId: string;
  statblockId: string;
}) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { statblock } = useFreshQuery<printStatblockPageQuery>(
    graphql`
      query printStatblockPageQuery($id: ID!, $locale: String!) {
        statblock(id: $id) {
          id
          campaignId
          ...printStatblock_statblock
        }
      }
    `,
    { id: statblockId, locale },
  );

  if (statblock?.campaignId !== campaignId) {
    return <ResourceNotFound backTo={campaignStatblocksPath(campaignId)} backLabel={t`Back to the stat blocks`} />;
  }
  return <PrintStatblock statblock={statblock} pluginId={pluginId} attribution={pack.attribution} />;
}

function StatblockPrint({ campaignId, statblockId }: { campaignId: string; statblockId: string }) {
  const { t } = useLingui();
  const { campaign } = useFreshQuery<printStatblockPageCampaignQuery>(
    graphql`
      query printStatblockPageCampaignQuery($id: ID!) {
        campaign(id: $id) {
          id
          viewerCanEdit
          rulePlugin {
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
        }
      }
    `,
    { id: campaignId },
  );

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }
  if (!campaign.viewerCanEdit) {
    return <PrintMessage icon={<Lock />} title={t`Only the game masters see the stat blocks`} />;
  }
  return (
    <RulesBoundary plugin={campaign.rulePlugin} needsClientUpdate={campaign.rulePluginNeedsClientUpdate}>
      {(rules) => (
        <RuleEntriesProvider
          systemId={rules.systemId}
          campaignId={campaignId}
          onlyUnlocked
          pack={rules.pack}
          replacedEntries={rules.replacedEntries}
        >
          <StatblockCards {...rules} campaignId={campaignId} statblockId={statblockId} />
        </RuleEntriesProvider>
      )}
    </RulesBoundary>
  );
}

export function PrintStatblockPage() {
  const { campaignId = '', statblockId = '' } = useParams();

  return (
    <PrintLayout backTo={campaignStatblocksPath(campaignId, statblockId)}>
      <StatblockPrint campaignId={campaignId} statblockId={statblockId} />
    </PrintLayout>
  );
}
