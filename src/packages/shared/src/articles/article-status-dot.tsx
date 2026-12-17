import { StatusDot, Tooltip } from '@dm-tool/design-system';

import { statusTone } from './article-status';
import { StatusTrigger } from './article-status-dot.styled';
import { useArticleLabels } from './use-article-labels';

export function ArticleStatusDot({ status, showLabel = false }: { status: string; showLabel?: boolean }) {
  const { statusLabel, statusDescription } = useArticleLabels();

  return (
    <Tooltip content={statusDescription(status)}>
      <StatusTrigger>
        <StatusDot tone={statusTone(status)} label={showLabel ? undefined : statusLabel(status)} />
        {showLabel && statusLabel(status)}
      </StatusTrigger>
    </Tooltip>
  );
}
