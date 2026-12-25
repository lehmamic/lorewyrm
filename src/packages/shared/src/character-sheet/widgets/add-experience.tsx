import { useLingui } from '@lingui/react/macro';

import { ValuePopover } from './value-popover';

export function AddExperience({ label, onAdd }: { label: string; onAdd: (added: number) => void }) {
  const { t } = useLingui();

  return (
    <ValuePopover label={t`Add experience`} fieldLabel={label} value={null} submitLabel={t`Add`} onSubmit={onAdd} />
  );
}
