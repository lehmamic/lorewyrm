import { useLingui } from '@lingui/react/macro';
import { BookOpen, FilePlus, UserRoundPlus, VenetianMask, Waypoints } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { useNavigate } from 'react-router';

import { type ArticleScope, ArticleScopeKind } from '../../articles/article-scope';
import { newEntryPath } from '../../new-entry/new-entry-url';
import { campaignArticlesPath, campaignNpcsPath, campaignPlanPath, worldWikiPath } from '../../routing/app-path';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { articleCommandsQuery } from './__generated__/articleCommandsQuery.graphql';

export function ArticleCommands({ kind, id }: ArticleScope) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { node } = useLazyLoadQuery<articleCommandsQuery>(
    graphql`
      query articleCommandsQuery($id: ID!) {
        node(id: $id) {
          ... on Campaign {
            viewerCanEdit
          }
          ... on World {
            viewerCanEdit
          }
        }
      }
    `,
    { id },
    { fetchPolicy: 'store-or-network' },
  );
  const canEdit = node?.viewerCanEdit ?? false;

  const isCampaign = kind === ArticleScopeKind.Campaign;

  const commands = useMemo((): AppCommand[] => {
    return [
      {
        id: 'campaign.plan',
        title: t`Go to planning`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <Waypoints aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit && isCampaign,
        run: async () => {
          await navigate(campaignPlanPath(id));
        },
      },
      {
        id: 'campaign.articles',
        title: t`Go to campaign articles`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <BookOpen aria-hidden />,
        parameters: noParameters,
        isAvailable: node != null && isCampaign,
        run: async () => {
          await navigate(campaignArticlesPath(id));
        },
      },
      {
        id: 'campaign.npcs',
        title: t`Go to NPCs`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        icon: <VenetianMask aria-hidden />,
        parameters: noParameters,
        isAvailable: node != null && isCampaign,
        run: async () => {
          await navigate(campaignNpcsPath(id));
        },
      },
      {
        id: 'article.create',
        title: t`New article`,
        section: AppCommandSection.Create,
        effect: AppCommandEffect.Show,
        icon: <FilePlus aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit,
        run: () => navigate(newEntryPath(isCampaign ? campaignArticlesPath(id) : worldWikiPath(id))),
      },
      {
        id: 'npc.create',
        title: t`New NPC`,
        section: AppCommandSection.Create,
        effect: AppCommandEffect.Show,
        icon: <UserRoundPlus aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit && isCampaign,
        run: () => navigate(newEntryPath(campaignNpcsPath(id))),
      },
    ];
  }, [canEdit, id, isCampaign, navigate, node, t]);
  useRegisterAppCommands(commands);

  return null;
}
