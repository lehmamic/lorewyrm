import { Tooltip } from '@lorewyrm/design-system';

import { StatusRow } from './article-status-dot.styled';
import { ArticleStatusMark } from './article-status-mark';
import { useArticleLabels } from './use-article-labels';

export function ArticleStatusDot({ status }: { status: string }) {
  const { statusLabel, statusDescription } = useArticleLabels();

  return (
    <Tooltip content={statusDescription(status)}>
      <StatusRow>
        <ArticleStatusMark status={status} label={statusLabel(status)} />
      </StatusRow>
    </Tooltip>
  );
}
