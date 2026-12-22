import { useLingui } from '@lingui/react/macro';
import { Info } from 'lucide-react';

import { IconButton } from '@lorewyrm/design-system';

import { useCompendiumPeek } from '../compendium/compendium-peek-context';

export function EntryDetailsButton({ entryId, name }: { entryId: string; name: string }) {
  const { t } = useLingui();
  const peek = useCompendiumPeek();

  if (!peek) {
    return null;
  }
  return <IconButton label={t`Details of ${name}`} icon={<Info aria-hidden />} onClick={() => peek.open(entryId)} />;
}
