import { useLingui } from '@lingui/react/macro';
import { Lock, Skull } from 'lucide-react';
import { useCallback, useState } from 'react';
import { graphql } from 'react-relay';
import { Link, useParams } from 'react-router';

import { ContentArea, EmptyState } from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { AppPath, campaignPath } from '../../routing/app-path';
import { RuleEntriesProvider } from '../../rule-engine/rule-entries/rule-entries-provider';
import { RulesBoundary } from '../../rule-engine/rules-boundary';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import type { campaignStatblocksPageQuery } from './__generated__/campaignStatblocksPageQuery.graphql';
import { StatblocksWorkspace } from './statblocks-workspace';

type CampaignStatblocksProps = { campaignId: string; statblockId: string | null; isCreating: boolean };

function CampaignStatblocks({ campaignId, statblockId, isCreating }: CampaignStatblocksProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [fetchKey, setFetchKey] = useState(0);
  const { campaign } = useRevisitedQuery<campaignStatblocksPageQuery>(
    graphql`
      query campaignStatblocksPageQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          viewerCanEdit
          rulePlugin {
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
          ...statblocksWorkspace_campaign
        }
      }
    `,
    { id: campaignId, locale },
    { fetchKey },
  );
  const refresh = useCallback(() => setFetchKey((key) => key + 1), []);

  if (!campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const backToCampaign = <Link to={campaignPath(campaign.id)}>{t`Back to the campaign`}</Link>;

  if (!campaign.viewerCanEdit) {
    return (
      <ContentArea>
        <EmptyState icon={<Lock />} title={t`Only the game masters see the stat blocks`} action={backToCampaign} />
      </ContentArea>
    );
  }

  return (
    <RulesBoundary plugin={campaign.rulePlugin} needsClientUpdate={campaign.rulePluginNeedsClientUpdate}>
      {({ pack, replacedEntries, pluginId, systemId }) =>
        pack.statblock ? (
          <RuleEntriesProvider
            systemId={systemId}
            campaignId={campaign.id}
            onlyUnlocked
            pack={pack}
            replacedEntries={replacedEntries}
          >
            <StatblocksWorkspace
              campaign={campaign}
              definition={pack.statblock}
              pluginId={pluginId}
              activeId={statblockId}
              isCreating={isCreating}
              fetchKey={fetchKey}
              onChanged={refresh}
            />
          </RuleEntriesProvider>
        ) : (
          <ContentArea>
            <EmptyState
              icon={<Skull />}
              title={t`The rule system of this campaign has no stat blocks yet`}
              action={backToCampaign}
            />
          </ContentArea>
        )
      }
    </RulesBoundary>
  );
}

export function CampaignStatblocksPage({ isCreating = false }: { isCreating?: boolean }) {
  const { campaignId = '', statblockId = null } = useParams();

  return (
    <PageQueryBoundary>
      <CampaignStatblocks key={campaignId} campaignId={campaignId} statblockId={statblockId} isCreating={isCreating} />
    </PageQueryBoundary>
  );
}
