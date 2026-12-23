import { useLingui } from '@lingui/react/macro';
import { Archive, CircleCheck, Puzzle } from 'lucide-react';

import { Badge, Tone } from '@lorewyrm/design-system';

type ContentPackStateBadgeProps = { isFromPlugin: boolean; isRetired: boolean };

export function ContentPackStateBadge({ isFromPlugin, isRetired }: ContentPackStateBadgeProps) {
  const { t } = useLingui();

  if (isFromPlugin) {
    return (
      <Badge tone={Tone.Info} icon={<Puzzle aria-hidden />}>
        {t`Comes with the plugin`}
      </Badge>
    );
  }

  return isRetired ? (
    <Badge tone={Tone.Neutral} icon={<Archive aria-hidden />}>
      {t({ message: `Retired`, context: `state of a content pack` })}
    </Badge>
  ) : (
    <Badge tone={Tone.Success} icon={<CircleCheck aria-hidden />}>
      {t`Active`}
    </Badge>
  );
}
