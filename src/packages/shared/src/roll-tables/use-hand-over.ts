import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { countedName } from '../loot/loot-item';
import type { HandedItem } from './handed-items';
import type { LootTarget } from './loot-target';

export function useHandOver(onHandedOver?: () => void) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();

  return useCallback(
    async (target: LootTarget, items: readonly HandedItem[]) => {
      const [first] = items;
      const what =
        items.length === 1 && first
          ? countedName(first.count, first.name)
          : plural(items.length, { one: '# item', other: '# items' });
      const { name } = target;

      try {
        const undo = await target.add(items);
        const toastId = showUndo({ title: t`${name} received ${what}`, onUndo: () => void undo().catch(showError) });
        target.onUndoShown?.(toastId);
        onHandedOver?.();
      } catch (error) {
        showError(error);
      }
    },
    [onHandedOver, showError, showUndo, t],
  );
}
