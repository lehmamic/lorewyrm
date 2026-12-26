import { useLingui } from '@lingui/react/macro';
import { Pencil } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';

import { PencilSlot } from './feature-row.styled';

export function ChangePencil({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useLingui();

  return (
    <PencilSlot>
      <IconButton label={t`Change ${name}`} icon={<Pencil aria-hidden />} onClick={onClick} />
    </PencilSlot>
  );
}
