import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { ArticleData } from './article-data';
import { ArticleStatus } from './article-status';
import { useSetArticleStatusMutation } from './use-set-article-status-mutation';

export type ArticleStatusChange = {
  change: (status: ArticleStatus) => Promise<void>;
  isProcessing: boolean;
};

export function useArticleStatusChange(
  { id, name, status: current }: Pick<ArticleData, 'id' | 'name' | 'status'>,
  onChanged: () => void,
): ArticleStatusChange {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const { execute, isProcessing } = useSetArticleStatusMutation();

  const change = useCallback(
    async (status: ArticleStatus) => {
      if (status === current) {
        return;
      }

      const save = async (next: string) => {
        await execute({ id, status: next as never });
        onChanged();
      };

      try {
        await save(status);
        showUndo({
          title: status === ArticleStatus.Published ? t`${name} published` : t`Status of ${name} changed`,
          onUndo: () => void save(current).catch(showError),
        });
      } catch (error) {
        showError(error);
      }
    },
    [current, execute, id, name, onChanged, showError, showUndo, t],
  );

  return { change, isProcessing };
}
