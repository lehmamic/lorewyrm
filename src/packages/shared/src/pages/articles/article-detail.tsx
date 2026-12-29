import { useLingui } from '@lingui/react/macro';
import { FileQuestion } from 'lucide-react';
import { graphql } from 'react-relay';

import { EmptyState } from '@lorewyrm/design-system';

import { ArticleDocument, type ArticleDocumentProps } from '../../articles/article-document';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import type { articleDetailQuery } from './__generated__/articleDetailQuery.graphql';

export type ArticleDetailProps = Omit<ArticleDocumentProps, 'article'> & {
  articleId: string;
  fetchKey: number;
};

export function ArticleDetail({ articleId, fetchKey, ...props }: ArticleDetailProps) {
  const { t } = useLingui();
  const data = useRevisitedQuery<articleDetailQuery>(
    graphql`
      query articleDetailQuery($id: ID!) {
        node(id: $id) {
          id
          ...articleDocument_article @alias(as: "article")
        }
      }
    `,
    { id: articleId },
    { fetchKey },
  );

  if (!data.node?.article) {
    return <EmptyState icon={<FileQuestion />} title={t`This article was not found`} />;
  }

  return <ArticleDocument key={data.node.id} article={data.node.article} {...props} />;
}
