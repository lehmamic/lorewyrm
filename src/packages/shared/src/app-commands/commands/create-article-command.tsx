import { useLingui } from '@lingui/react/macro';
import { FilePlus } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { ArticleCategory } from '../../articles/article-category';
import { type ArticleScope, ArticleScopeKind } from '../../articles/article-scope';
import { useCreateArticleInScope } from '../../articles/use-create-article-in-scope';
import { campaignArticlesPath, worldWikiPath } from '../../routing/app-path';
import { type AppCommand, AppCommandSection } from '../app-command';
import { useRegisterAppCommands } from '../app-commands-context';
import type { createArticleCommandQuery } from './__generated__/createArticleCommandQuery.graphql';
import { loadCommandContent } from './load-command-content';

export function CreateArticleCommand({ kind, id }: ArticleScope) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const scope = useMemo(() => ({ kind, id }), [id, kind]);
  const { create } = useCreateArticleInScope(scope);
  const { node } = useLazyLoadQuery<createArticleCommandQuery>(
    graphql`
      query createArticleCommandQuery($id: ID!) {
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
