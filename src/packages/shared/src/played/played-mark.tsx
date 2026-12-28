import { useLingui } from '@lingui/react/macro';
import { Check } from 'lucide-react';

import { Tooltip, VisuallyHidden } from '@lorewyrm/design-system';

import { PlayedMarkRoot } from './played-mark.styled';

// Compact is for narrow rows: the icon alone, with the word for screen readers and on hover.
export function PlayedMark({ isCompact = false }: { isCompact?: boolean }) {
  const { t } = useLingui();
  const label = t`Played`;

  if (!isCompact) {
    return (
      <PlayedMarkRoot>
        <Check aria-hidden />
        {label}
      </PlayedMarkRoot>
    );
  }

  return (
    <Tooltip content={label}>
      <PlayedMarkRoot>
        <Check aria-hidden />
        <VisuallyHidden>{label}</VisuallyHidden>
      </PlayedMarkRoot>
    </Tooltip>
  );
}
