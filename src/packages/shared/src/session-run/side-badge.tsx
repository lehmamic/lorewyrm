import { useLingui } from '@lingui/react/macro';

import { Badge, Tone } from '@lorewyrm/design-system';

import { FighterSide } from './fight-order';

const tones: Record<string, Tone> = {
  [FighterSide.Party]: Tone.Accent,
  [FighterSide.Ally]: Tone.Success,
  [FighterSide.Enemy]: Tone.Danger,
};

export function SideBadge({ side }: { side: string }) {
  const { t } = useLingui();
  const labels: Record<string, string> = {
    [FighterSide.Party]: t`Party`,
    [FighterSide.Ally]: t`Ally`,
    [FighterSide.Enemy]: t`Enemy`,
  };

  return <Badge tone={tones[side]}>{labels[side]}</Badge>;
}
