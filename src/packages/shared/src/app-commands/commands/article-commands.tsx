import { useLingui } from '@lingui/react/macro';
import { BookOpen, FilePlus, UserRoundPlus, VenetianMask, Waypoints } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { ArticleCategory } from '../../articles/article-category';
import { type ArticleScope, ArticleScopeKind } from '../../articles/article-scope';
import { useCreateArticleInScope } from '../../articles/use-create-article-in-scope';
import { loadCampaignNpcs } from '../../npcs/load-campaign-npcs';
import {
  campaignArticlePath,
  campaignArticlesPath,
  campaignNpcsPath,
  campaignPlanPath,
  worldWikiPath,
} from '../../routing/app-path';
import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { articleCommandsQuery } from './__generated__/articleCommandsQuery.graphql';
import { loadCommandContent } from './load-command-content';

export function ArticleCommands({ kind, id }: ArticleScope) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const scope = useMemo(() => ({ kind, id }), [id, kind]);
  const { create } = useCreateArticleInScope(scope);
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
    const createNamed = async (name: string, category: ArticleCategory) => {
      const article = await create(name, category);
      loadCommandContent(environment).catch(() => undefined);
      if (isCampaign && category === ArticleCategory.Person) {
        loadCampaignNpcs(environment, id).catch(() => undefined);
      }
      await navigate(isCampaign ? campaignArticlePath(id, article) : worldWikiPath(id, article.id));
    };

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
        effect: AppCommandEffect.Change,
        icon: <FilePlus aria-hidden />,
        parameters: {
          type: 'object',
          properties: { name: { type: 'string', title: t`Name of the article`, minLength: 1 } },
          required: ['name'],
        },
        isAvailable: canEdit,
        run: ({ name }) => createNamed(name, ArticleCategory.General),
      },
      {
        id: 'npc.create',
        title: t`New NPC`,
        section: AppCommandSection.Create,
        effect: AppCommandEffect.Change,
        icon: <UserRoundPlus aria-hidden />,
        parameters: {
          type: 'object',
          properties: { name: { type: 'string', title: t`Name of the NPC`, minLength: 1 } },
          required: ['name'],
        },
        isAvailable: canEdit && isCampaign,
        run: ({ name }) => createNamed(name, ArticleCategory.Person),
      },
    ];
  }, [canEdit, create, environment, id, isCampaign, navigate, node, t]);
  useRegisterAppCommands(commands);

  return null;
}
