import { useLingui } from '@lingui/react/macro';
import { EyeOff } from 'lucide-react';

import { Badge } from '@lorewyrm/design-system';

export function NpcGameMasterBadge() {
  const { t } = useLingui();

  return <Badge icon={<EyeOff aria-hidden />}>{t`Game masters only`}</Badge>;
}
