import { unitAtValue } from '../measures/convert-labelled';
import { useMeasures } from '../measures/use-measures';
import type { EntryHint } from './entry-details';

export type HintParts = Pick<EntryHint, 'label' | 'value'>;

export function useHintParts() {
  const measures = useMeasures();

  return ({ label, value, isVerbatim }: EntryHint): HintParts =>
    label === null || isVerbatim ? { label, value } : unitAtValue(measures.labelled({ label, value }));
}

export function useHintText() {
  const partsOf = useHintParts();

  return (hint: EntryHint): string => {
    const { label, value } = partsOf(hint);
    return label === null ? value : `${label}: ${value}`;
  };
}
