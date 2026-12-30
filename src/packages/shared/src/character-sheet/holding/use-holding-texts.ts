import { useLingui } from '@lingui/react/macro';

import type { Entry, HeldFacility, Holding, LocalizedText, TurnResult } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { useLocalize } from '../../rule-engine/use-localize';
import { useCraftingTexts } from '../crafting/use-crafting-texts';
import type { FacilityLock } from './facility-checks';

export function useHoldingTexts({ currencies }: Holding, find: (id: string) => Entry | null) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const crafting = useCraftingTexts(currencies);

  const text = (value: LocalizedText) => measures.text(localize(value));
  const entryName = (id: string) => {
    const entry = find(id);
    return entry ? text(entry.name) : t`Unknown entry (${id})`;
  };
  const facility = ({ entry, size }: Pick<HeldFacility, 'entry' | 'size'>) => {
    const name = entryName(entry);
    const sizeName = text(size.name);
    return t`${name}, ${sizeName}`;
  };
  const result = (one: TurnResult) => {
    if ('text' in one) {
      return text(one.text);
    }
    return 'money' in one ? crafting.price(one.money) : `${one.count} × ${entryName(one.entry)}`;
  };
  const lock = (one: FacilityLock) => {
    switch (one.kind) {
      case 'requirement':
        return measures.text(one.text);
      case 'limit': {
        const { used, max } = one.limit;
        const label = measures.text(one.limit.label);
        return t`${label}: ${used} of ${max} taken`;
      }
      case 'copies':
        return one.copies === 1 ? t`Already there` : t`Already there as often as allowed`;
    }
  };
  const building = (days: number) => (days === 0 ? t`Ready at once` : crafting.days(days));

  return { ...crafting, text, entryName, facility, result, lock, building };
}

export type HoldingTexts = ReturnType<typeof useHoldingTexts>;
