import type { ReactNode } from 'react';

import type { SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { useValueEntry, ValueName } from '../rule-engine/value-name';
import { boundKey } from './bind-value';
import { useSheetFeatures } from './features/sheet-features-context';
import { shownFields } from './sheet-content';
import type { SheetContext } from './sheet-section';

// These leave out a label that repeats the section label, so the heading stands for it.
const hidesRepeatedLabel: ReadonlySet<SheetField['widget']> = new Set([
  'hit-points',
  'markdown',
  'resource-list',
  'text',
  'value-list',
]);

export function useSectionHeading({ pack, character, data }: SheetContext): (section: SheetSection) => ReactNode {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const entryOf = useValueEntry(pack);
  const { groupedKeys } = useSheetFeatures();

  return (section) => {
    const name = localize(section.label);
    const named = shownFields(section.fields, { character, data, find, groupedKeys }).find((field) => {
      const key = boundKey(field.bind);
      const label = field.label ? localize(field.label) : valueLabel(pack, key, localize);
      return hidesRepeatedLabel.has(field.widget) && label === name && entryOf(key) !== undefined;
    });
    return named ? (
      <ValueName pack={pack} valueKey={boundKey(named.bind)}>
        {name}
      </ValueName>
    ) : (
      name
    );
  };
}
