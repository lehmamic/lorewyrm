import { unitAtValue } from '../measures/convert-labelled';
import { useMeasures } from '../measures/use-measures';
import type { EntryHint } from './entry-details';

export function useHintText() {
  const measures = useMeasures();

  return ({ label, value, isVerbatim }: EntryHint): string => {
    if (label === null || isVerbatim) {
      return label === null ? value : `${label}: ${value}`;
    }
    const measure = unitAtValue(measures.labelled({ label, value }));
    return `${measure.label}: ${measure.value}`;
  };
}
