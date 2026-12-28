import { useCallback } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { useSetArticlePlayedMutation } from './use-set-article-played-mutation';

export type ArticlePlayedChange = {
  change: (id: string, isPlayed: boolean) => Promise<void>;
  isProcessing: boolean;
};

export function useArticlePlayedChange(onChanged: () => void): ArticlePlayedChange {
  const showError = useErrorToast();
  const { execute, isProcessing } = useSetArticlePlayedMutation();

  const change = useCallback(
    async (id: string, isPlayed: boolean) => {
      try {
        await execute({ id, isPlayed });
        onChanged();
      } catch (error) {
        showError(error);
      }
    },
    [execute, onChanged, showError],
  );

  return { change, isProcessing };
}
