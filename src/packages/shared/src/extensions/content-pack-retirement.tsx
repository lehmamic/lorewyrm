import { useLingui } from '@lingui/react/macro';
import { ArchiveRestore } from 'lucide-react';

import { Button, ControlSize, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { RetireContentPackDialog } from '../content-packs/retire-content-pack-dialog';
import { useRestoreContentPackMutation } from '../content-packs/use-restore-content-pack-mutation';
import { useRetireContentPackMutation } from '../content-packs/use-retire-content-pack-mutation';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { ContentPack } from './use-extensions';

export function hasRetirementAction({ isFromPlugin, retiredAt, cleanedUpAt }: ContentPack): boolean {
  return !isFromPlugin || retiredAt != null || cleanedUpAt != null;
}

export function ContentPackRetirement({ pack }: { pack: ContentPack }) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const retirement = useRetireContentPackMutation();
  const restoring = useRestoreContentPackMutation();
  const { id, packId, isFromPlugin, retiredAt, cleanedUpAt } = pack;

  const restore = () => void restoring.execute({ id }).catch(showError);
  const retire = async () => {
    try {
      await retirement.execute({ id });
      showUndo({ title: t`Retired ${packId}`, onUndo: restore });
    } catch (error) {
      showError(error);
    }
  };

  if (cleanedUpAt != null) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {t`Entries were deleted. Upload the pack again to use it.`}
      </Text>
    );
  }

  if (retiredAt != null) {
    return (
      <Button
        size={ControlSize.Small}
        iconStart={<ArchiveRestore aria-hidden />}
        isLoading={restoring.isProcessing}
        aria-label={t`Restore ${packId}`}
        onClick={restore}
      >
        {t`Restore`}
      </Button>
    );
  }

  return (
    !isFromPlugin && (
      <RetireContentPackDialog
        id={id}
        packId={packId}
        isProcessing={retirement.isProcessing}
        onConfirm={() => void retire()}
      />
    )
  );
}
