import { useLingui } from '@lingui/react/macro';
import { RefreshCw } from 'lucide-react';

import { Button, ButtonVariant } from '@lorewyrm/design-system';

import type { UpdateRefusal } from './update-store';
import { useUpdateState } from './update-store-context';
import { useInstallUpdate } from './use-install-update';

export type InstallUpdateButtonProps = { onRefusal: (refusal: UpdateRefusal | null) => void };

export function InstallUpdateButton({ onRefusal }: InstallUpdateButtonProps) {
  const { t } = useLingui();
  const { isInstalling } = useUpdateState();
  const install = useInstallUpdate();

  return (
    <Button
      variant={ButtonVariant.Primary}
      iconStart={<RefreshCw aria-hidden />}
      isLoading={isInstalling}
      onClick={() => {
        onRefusal(null);
        void install().then(onRefusal);
      }}
    >
      {t`Restart and update`}
    </Button>
  );
}
