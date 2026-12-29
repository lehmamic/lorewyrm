import { useLingui } from '@lingui/react/macro';
import { Skull } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link, useNavigate } from 'react-router';

import {
  EmptyState,
  Heading,
  HeadingSize,
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceLayout,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '@lorewyrm/design-system';
import type { Statblock } from '@lorewyrm/plugin-api';

import { useRefreshLinks } from '../../links/link-index-context';
import { NewEntryForm } from '../../new-entry/new-entry-form';
import { newEntryPath } from '../../new-entry/new-entry-url';
import { campaignPath, campaignStatblocksPath } from '../../routing/app-path';
import { listSearchSchema, urlSearchOf, useUrlState } from '../../routing/url-state';
import { NewStatblock } from '../../statblocks/new-statblock';
import { StatblockList } from '../../statblocks/statblock-list';
import { PageQueryBoundary } from '../page-query-boundary';
import type { statblocksWorkspace_campaign$key } from './__generated__/statblocksWorkspace_campaign.graphql';
import { StatblockDetail } from './statblock-detail';

export type StatblocksWorkspaceProps = {
  campaign: statblocksWorkspace_campaign$key;
  definition: Statblock;
  pluginId: string;
  activeId: string | null;
  isCreating: boolean;
  fetchKey: number;
  onChanged: () => void;
};

export function StatblocksWorkspace({
  campaign: campaignKey,
  definition,
  pluginId,
  activeId,
  isCreating,
  fetchKey,
  onChanged: onStatblocksChanged,
}: StatblocksWorkspaceProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const refreshLinks = useRefreshLinks();
  const onChanged = () => {
    onStatblocksChanged();
    refreshLinks();
  };
  const [listSearch] = useUrlState(listSearchSchema);
  const campaign = useFragment(
    graphql`
      fragment statblocksWorkspace_campaign on Campaign {
        id
        name
        ruleSystem {
          id
        }
        statblocks {
          id
          name
          baseEntryId
          baseStatblockId
          view(locale: $locale) {
            summary
            baseName
          }
        }
      }
    `,
    campaignKey,
  );
  const { statblocks } = campaign;
  const systemId = campaign.ruleSystem.id;
  const items = useMemo(
    () =>
      statblocks.map(({ id, name, view }) => ({
        id,
        name,
        summary: view?.summary ?? null,
        baseName: view?.baseName ?? null,
      })),
    [statblocks],
  );
  const bases = useMemo(
    () => statblocks.filter(({ baseEntryId, baseStatblockId }) => !baseEntryId && !baseStatblockId),
    [statblocks],
  );
  const scope = useMemo(
    () => ({ campaignId: campaign.id, systemId, types: definition.entryTypes }),
    [campaign.id, definition.entryTypes, systemId],
  );

  return (
    <WorkspaceLayout>
      <WorkspaceSidebar aria-labelledby="statblocks-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="statblocks-heading">
            {t`Stat blocks`}
          </Heading>
          <WorkspaceSubtitle>
            <Link to={campaignPath(campaign.id)}>{campaign.name}</Link>
          </WorkspaceSubtitle>
        </WorkspaceHeader>
        <StatblockList
          campaignId={campaign.id}
          statblocks={items}
          onNew={() =>
            void navigate(
              newEntryPath(campaignStatblocksPath(campaign.id), {}, urlSearchOf(listSearchSchema, listSearch)),
            )
          }
        />
      </WorkspaceSidebar>
      <WorkspaceContent>
        {isCreating ? (
          <NewEntryForm>
            <PageQueryBoundary>
              <NewStatblock
                scope={scope}
                bases={bases}
                definition={definition}
                pluginId={pluginId}
                onChanged={onChanged}
              />
            </PageQueryBoundary>
          </NewEntryForm>
        ) : activeId ? (
          <PageQueryBoundary>
            <StatblockDetail
              campaignId={campaign.id}
              statblockId={activeId}
              fetchKey={fetchKey}
              definition={definition}
              pluginId={pluginId}
              onChanged={onChanged}
            />
          </PageQueryBoundary>
        ) : (
          <EmptyState
            icon={<Skull />}
            title={items.length > 0 ? t`Pick a stat block` : t`Start with a first stat block`}
            description={
              items.length > 0
                ? t`Choose a stat block in the list to read or edit it.`
                : t`Write your own opponents, copy a monster or make a unique one out of it.`
            }
          />
        )}
      </WorkspaceContent>
    </WorkspaceLayout>
  );
}
