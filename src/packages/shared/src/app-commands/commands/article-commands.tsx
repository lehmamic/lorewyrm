import { useLingui } from '@lingui/react/macro';
import { BookOpen, FilePlus } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { ArticleCategory } from '../../articles/article-category';
import { type ArticleScope, ArticleScopeKind } from '../../articles/article-scope';
import { useCreateArticleInScope } from '../../articles/use-create-article-in-scope';
import { campaignArticlesPath, worldWikiPath } from '../../routing/app-path';
import { type AppCommand, AppCommandSection, noParameters } from '../app-command';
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

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'campaign.articles',
        title: t`Go to campaign articles`,
        section: AppCommandSection.GoTo,
        icon: <BookOpen aria-hidden />,
        parameters: noParameters,
        isAvailable: canEdit && kind === ArticleScopeKind.Campaign,
        run: async () => {
          await navigate(campaignArticlesPath(id));
        },
      },
      {
        id: 'article.create',
        title: t`New article`,
        section: AppCommandSection.Create,
        icon: <FilePlus aria-hidden />,
        parameters: {
          type: 'object',
          properties: { name: { type: 'string', title: t`Name of the article`, minLength: 1 } },
          required: ['name'],
        },
        isAvailable: canEdit,
        run: async ({ name }) => {
          const article = await create(name, ArticleCategory.General);
          loadCommandContent(environment).catch(() => undefined);
          await navigate(
            kind === ArticleScopeKind.World ? worldWikiPath(id, article.id) : campaignArticlesPath(id, article.id),
          );
        },
      },
    ],
    [canEdit, create, environment, id, kind, navigate, t],
  );
  useRegisterAppCommands(commands);

  return null;
}
