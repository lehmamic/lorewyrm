import { useLingui } from '@lingui/react/macro';
import { CircleCheck, FlaskConical, Package, TriangleAlert } from 'lucide-react';

import { Badge, Tone } from '@lorewyrm/design-system';

function ActiveBadge() {
  const { t } = useLingui();

  return (
    <Badge tone={Tone.Success} icon={<CircleCheck aria-hidden />}>
      {t`Active`}
    </Badge>
  );
}

export function PluginStatusBadge({ isActive }: { isActive: boolean }) {
  const { t } = useLingui();

  return isActive ? (
    <ActiveBadge />
  ) : (
    <Badge tone={Tone.Warning} icon={<TriangleAlert aria-hidden />}>
      {t`Prerelease, not used`}
    </Badge>
  );
}

export function PluginVersionBadge({ version, isActive }: { version: string; isActive: boolean }) {
  const { t } = useLingui();

  if (isActive) {
    return <ActiveBadge />;
  }

  return version.includes('-') ? (
    <Badge tone={Tone.Neutral} icon={<FlaskConical aria-hidden />}>
      {t`Prerelease`}
    </Badge>
  ) : (
    <Badge tone={Tone.Neutral} icon={<Package aria-hidden />}>
      {t({ message: `Installed`, context: `state of a plugin version` })}
    </Badge>
  );
}
