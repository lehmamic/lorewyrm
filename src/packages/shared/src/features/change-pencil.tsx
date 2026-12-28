import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';

import { PencilSlot } from './feature-row.styled';

type ChangePencilProps = { name: string; isMissing?: boolean; onClick: () => void };

export function ChangePencil({ name, isMissing = false, onClick }: ChangePencilProps) {
  const { t } = useLingui();

  return (
    <PencilSlot>
      <IconButton
        label={isMissing ? t`Choose ${name}` : t`Change ${name}`}
        icon={<Pencil aria-hidden />}
        onClick={onClick}
      />
    </PencilSlot>
  );
}
