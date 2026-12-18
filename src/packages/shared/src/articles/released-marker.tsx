import { useLingui } from '@lingui/react/macro';
import { Eye } from 'lucide-react';

import { Tooltip, VisuallyHidden } from '@dm-tool/design-system';

import { ReleasedIcon } from './released-marker.styled';

export function ReleasedMarker() {
  const { t } = useLingui();

  return (
    <Tooltip content={t`Visible to players`}>
      <ReleasedIcon>
        <Eye aria-hidden />
        <VisuallyHidden>{t`Visible to players`}</VisuallyHidden>
      </ReleasedIcon>
    </Tooltip>
  );
}
