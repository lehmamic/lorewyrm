import { useLingui } from '@lingui/react/macro';
import { VenetianMask } from 'lucide-react';
import { useCallback, useMemo } from 'react';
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

import { ArticleCategory } from '../../articles/article-category';
import { ArticleScopeKind } from '../../articles/article-scope';
import { NewArticle } from '../../articles/new-article';
import { useArticleItems } from '../../articles/use-article-items';
import { useCampaignArticlePath } from '../../articles/use-campaign-article-path';
import { useRefreshLinks } from '../../links/link-index-context';
import { newEntryPath } from '../../new-entry/new-entry-url';
import { NpcList } from '../../npcs/npc-list';
import { npcListSchema } from '../../npcs/npc-list-schema';
import { campaignArticlesPath, campaignNpcsPath, campaignPath } from '../../routing/app-path';
import { urlSearchOf, useUrlState } from '../../routing/url-state';
import { ArticleDetail } from '../articles/article-detail';
import { PageQueryBoundary } from '../page-query-boundary';
import type { npcsWorkspace_campaign$key } from './__generated__/npcsWorkspace_campaign.graphql';

export type NpcsWorkspaceProps = {
  campaign: npcsWorkspace_campaign$key;
  activeId: string | null;
  isCreating: boolean;
  fetchKey: number;
  onChanged: () => void;
};

export function NpcsWorkspace({
  campaign: campaignKey,
  activeId,
  isCreating,
  fetchKey,
  onChanged: onNpcsChanged,
}: NpcsWorkspaceProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const refreshLinks = useRefreshLinks();
  const [listState] = useUrlState(npcListSchema);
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
  const listSearch = urlSearchOf(npcListSchema, listState);
  const listPath = campaignNpcsPath(campaign.id, undefined, listSearch);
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
        <NpcList
          campaignId={campaign.id}
          npcs={campaign.npcs}
          canEdit={canEdit}
          onNew={() => void navigate(newEntryPath(campaignNpcsPath(campaign.id), {}, listSearch))}
        />
      </WorkspaceSidebar>
      <WorkspaceContent>
        {isCreating && canEdit ? (
          <NewArticle
            scope={scope}
            defaultCategory={ArticleCategory.Person}
            articles={articles}
            candidates={candidates}
            createdPath={(article) => pathOf(article) ?? listPath}
            onChanged={onChanged}
            onCancel={(parent) => void navigate((parent && pathOf(parent)) ?? listPath)}
          />
        ) : activeId ? (
          <PageQueryBoundary>
            <ArticleDetail
              articleId={activeId}
              fetchKey={fetchKey}
              scope={scope}
              articles={articles}
              candidates={candidates}
              pathOf={pathOf}
              listPath={listPath}
              onChanged={onChanged}
              onCreateChild={(parentId) => void navigate(newEntryPath(campaignArticlesPath(campaign.id), { parentId }))}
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
    </WorkspaceLayout>
  );
}
