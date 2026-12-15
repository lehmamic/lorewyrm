import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';

import { Tone } from '../core/tone';

export function ToneIcon({ tone }: { tone: Tone }) {
  if (tone === Tone.Success) {
    return <CircleCheck aria-hidden />;
  }

  if (tone === Tone.Warning) {
    return <TriangleAlert aria-hidden />;
  }

  if (tone === Tone.Danger) {
    return <CircleAlert aria-hidden />;
  }

  return <Info aria-hidden />;
}
