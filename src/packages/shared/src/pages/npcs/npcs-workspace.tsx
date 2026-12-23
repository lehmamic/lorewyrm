import { useLingui } from '@lingui/react/macro';
import { VenetianMask } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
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

import { ArticleScopeKind } from '../../articles/article-scope';
import { NewArticleDialog } from '../../articles/new-article-dialog';
import { useArticleItems } from '../../articles/use-article-items';
import { useCampaignArticlePath } from '../../articles/use-campaign-article-path';
import { useRefreshLinks } from '../../links/link-index-context';
import { NewNpcDialog } from '../../npcs/new-npc-dialog';
import { NpcList } from '../../npcs/npc-list';
import { npcListSchema } from '../../npcs/npc-list-schema';
import { campaignNpcsPath, campaignPath } from '../../routing/app-path';
import { urlSearchOf, useUrlState } from '../../routing/url-state';
import { ArticleDetail } from '../articles/article-detail';
import { PageQueryBoundary } from '../page-query-boundary';
import type { npcsWorkspace_campaign$key } from './__generated__/npcsWorkspace_campaign.graphql';

export type NpcsWorkspaceProps = {
  campaign: npcsWorkspace_campaign$key;
  activeId: string | null;
  fetchKey: number;
  onChanged: () => void;
};

export function NpcsWorkspace({
  campaign: campaignKey,
  activeId,
  fetchKey,
  onChanged: onNpcsChanged,
}: NpcsWorkspaceProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const refreshLinks = useRefreshLinks();
  const [isCreating, setIsCreating] = useState(false);
  const [listState] = useUrlState(npcListSchema);
  const [childOf, setChildOf] = useState<string | null>(null);
  const campaign = useFragment(
    graphql`
      fragment npcsWorkspace_campaign on Campaign {
        id
        name
        viewerCanEdit
        world {
          worldId
          viewerCanView
        }
        npcs {
          articleId
          ...npcList_npcs
        }
        articles {
          ...useArticleItems_articles
        }
        worldArticles {
          ...useArticleItems_articles
        }
      }
    `,
    campaignKey,
  );
  const articles = useArticleItems(campaign.articles);
  const worldArticles = useArticleItems(campaign.worldArticles);
  const candidates = useMemo(() => [...articles, ...worldArticles], [articles, worldArticles]);
  const scope = useMemo(() => ({ kind: ArticleScopeKind.Campaign, id: campaign.id }), [campaign.id]);
  const pathOf = useCampaignArticlePath(campaign.id, campaign.world);
  const onChanged = useCallback(() => {
    onNpcsChanged();
    refreshLinks();
  }, [onNpcsChanged, refreshLinks]);
  const canEdit = campaign.viewerCanEdit;
  const hasNpcs = campaign.npcs.length > 0;

  return (
    <WorkspaceLayout>
      <WorkspaceSidebar aria-labelledby="npcs-heading">
        <WorkspaceHeader>
          <Heading level={1} size={HeadingSize.Medium} id="npcs-heading">
            {t`NPCs`}
          </Heading>
          <WorkspaceSubtitle>
            <Link to={campaignPath(campaign.id)}>{campaign.name}</Link>
          </WorkspaceSubtitle>
        </WorkspaceHeader>
        <NpcList campaignId={campaign.id} npcs={campaign.npcs} canEdit={canEdit} onNew={() => setIsCreating(true)} />
      </WorkspaceSidebar>
      <WorkspaceContent>
        {activeId ? (
          <PageQueryBoundary>
            <ArticleDetail
              articleId={activeId}
              fetchKey={fetchKey}
              scope={scope}
              articles={articles}
              candidates={candidates}
              pathOf={pathOf}
              listPath={campaignNpcsPath(campaign.id, undefined, urlSearchOf(npcListSchema, listState))}
              onChanged={onChanged}
              onCreateChild={setChildOf}
            />
          </PageQueryBoundary>
        ) : (
          <EmptyState
            icon={<VenetianMask />}
            title={hasNpcs ? t`Pick an NPC` : canEdit ? t`Start with a first NPC` : t`No NPCs have been revealed yet`}
            description={
              hasNpcs
                ? t`Choose an NPC in the list to read about them.`
                : canEdit
                  ? t`An NPC has a description, a role, a faction, a secret and loot, and can have a stat block.`
                  : t`Your game master decides which NPCs show up here.`
            }
          />
        )}
      </WorkspaceContent>
      {isCreating && (
        <NewNpcDialog
          scope={scope}
          onOpenChange={setIsCreating}
          onCreated={(id) => {
            setIsCreating(false);
            onChanged();
            void navigate(campaignNpcsPath(campaign.id, id));
          }}
        />
      )}
      {childOf && (
        <NewArticleDialog
          scope={scope}
          parents={articles}
          parentId={childOf}
          onOpenChange={(open) => !open && setChildOf(null)}
          onCreated={(article) => {
            setChildOf(null);
            onChanged();
            void navigate(pathOf(article) ?? campaignNpcsPath(campaign.id));
          }}
        />
      )}
    </WorkspaceLayout>
  );
}
