import { useLingui } from '@lingui/react/macro';

import { ControlSize, Select } from '@lorewyrm/design-system';

import { StatusOption } from './article-status-dot.styled';
import { ArticleStatusFilter, singleStatusFilters } from './article-status-filter';
import { ArticleStatusMark } from './article-status-mark';
import { useArticleLabels } from './use-article-labels';

export type ArticleStatusFilterSelectProps = {
  value: ArticleStatusFilter;
  onValueChange: (value: ArticleStatusFilter) => void;
};

export function ArticleStatusFilterSelect({ value, onValueChange }: ArticleStatusFilterSelectProps) {
  const { t } = useLingui();
  const { statusLabel } = useArticleLabels();

  return (
    <Select
      size={ControlSize.Small}
      aria-label={t`Filter by status`}
      value={value}
      onValueChange={(next) => onValueChange(next as ArticleStatusFilter)}
      options={[
        { value: ArticleStatusFilter.All, label: t`All statuses` },
        { value: ArticleStatusFilter.NotReady, label: t`Not ready yet` },
        ...singleStatusFilters.map(({ filter, status }) => ({
          value: filter,
          label: (
            <StatusOption>
              <ArticleStatusMark status={status} />
              {statusLabel(status)}
            </StatusOption>
          ),
        })),
      ]}
    />
  );
}
