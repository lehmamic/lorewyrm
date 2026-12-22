import { StatusDot, Tooltip } from '@lorewyrm/design-system';

import { statusTone } from './article-status';
import { StatusTrigger } from './article-status-dot.styled';
import { useArticleLabels } from './use-article-labels';

export function ArticleStatusDot({ status }: { status: string }) {
  const { statusLabel, statusDescription } = useArticleLabels();

  return (
    <Tooltip content={statusDescription(status)}>
      <StatusTrigger>
        <StatusDot tone={statusTone(status)} label={statusLabel(status)} />
      </StatusTrigger>
    </Tooltip>
  );
}
