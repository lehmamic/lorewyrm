import { signed } from './signed';
import { missingValue } from './widgets/widget-props';

export type Circumstance = { tone: string; label: string; short: string; reason: string };

export function isImpossible(circumstance: Circumstance | null | undefined): boolean {
  return circumstance?.tone === 'impossible';
}

type ShownRoll = { modifier?: number; text: string; circumstance?: Circumstance };

export function rollValue({ modifier, text, circumstance }: ShownRoll): string {
  if (isImpossible(circumstance)) {
    return missingValue;
  }
  return modifier === undefined ? text : signed(modifier);
}
