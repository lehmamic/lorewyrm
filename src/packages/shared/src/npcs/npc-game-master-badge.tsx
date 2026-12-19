import { useLingui } from '@lingui/react/macro';
import { EyeOff } from 'lucide-react';

import { Badge } from '@dm-tool/design-system';

export function NpcGameMasterBadge() {
  const { t } = useLingui();

  return <Badge icon={<EyeOff aria-hidden />}>{t`Game masters only`}</Badge>;
}
