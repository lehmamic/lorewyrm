import { HintMark, Tone } from '@lorewyrm/design-system';

import { useMeasures } from '../measures/use-measures';
import type { Circumstance } from './roll-circumstance';

const tones: Readonly<Record<string, Tone>> = {
  favorable: Tone.Success,
  unfavorable: Tone.Warning,
  impossible: Tone.Danger,
};

export function RollMark({ circumstance }: { circumstance: Circumstance | null | undefined }) {
  const measures = useMeasures();

  if (!circumstance) {
    return null;
  }
  return (
    <HintMark
      short={circumstance.short}
      label={circumstance.label}
      reason={measures.text(circumstance.reason)}
      tone={tones[circumstance.tone]}
    />
  );
}
