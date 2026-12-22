import { useLingui } from '@lingui/react/macro';

import { Badge, BadgeVariant, Tone } from '@lorewyrm/design-system';

export function YouBadge() {
  const { t } = useLingui();

  return <Badge variant={BadgeVariant.Outline}>{t`You`}</Badge>;
}

export function AcceptedBadge() {
  const { t } = useLingui();

  return <Badge tone={Tone.Success}>{t`Accepted`}</Badge>;
}

export function OriginBadge({ isInherited }: { isInherited: boolean }) {
  const { t } = useLingui();

  return <Badge variant={BadgeVariant.Outline}>{isInherited ? t`Inherited` : t`Direct`}</Badge>;
}

export function OpenBadge() {
  const { t } = useLingui();

  return <Badge tone={Tone.Warning}>{t`Open`}</Badge>;
}
