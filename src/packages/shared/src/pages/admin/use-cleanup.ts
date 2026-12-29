import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';

import { toast } from '@lorewyrm/design-system';

import { useUndoCleanupMutation } from '../../compendium-cleanup/use-undo-cleanup-mutation';
import { useErrorToast } from '../../feedback/use-error-toast';
import { useUndoToast } from '../../feedback/use-undo-toast';
import { useRefresh } from '../../refresh/refresh-context';

type CleanupResult = { readonly cleanupId: string | null | undefined; readonly deleted: number; readonly kept: number };

export function useCleanup() {
  const { t } = useLingui();
  const { refresh } = useRefresh();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const undoing = useUndoCleanupMutation();

  const undo = async (id: string) => {
    try {
      await undoing.execute({ id });
      refresh();
    } catch (error) {
      showError(error);
    }
  };

  return async (
    execute: () => Promise<CleanupResult | null | undefined>,
    titleOf: (deleted: number) => string,
  ): Promise<boolean> => {
    try {
      const { cleanupId, deleted, kept } = (await execute())!;
      const description =
        kept > 0
          ? plural(kept, {
              one: '# was kept, because it is used.',
              other: '# were kept, because they are used.',
            })
          : undefined;

      if (cleanupId) {
        showUndo({ title: titleOf(deleted), description, onUndo: () => void undo(cleanupId) });
      } else {
        toast({ title: t`Nothing was deleted`, description });
      }

      refresh();
      return Boolean(cleanupId);
    } catch (error) {
      showError(error);
      return false;
    }
  };
}
