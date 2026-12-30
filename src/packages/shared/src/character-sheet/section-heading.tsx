import type { ReactNode } from 'react';

import type { SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { useValueEntry, ValueName } from '../rule-engine/value-name';
import { boundKey } from './bind-value';
import { isPlayerText } from './detail-text';
import { useSheetDetailGroups } from './details-editing-context';
import { useSheetFeatures } from './features/sheet-features-context';
import { shownFields } from './sheet-content';
import type { SheetContext } from './sheet-section';

// Only these leave out a label that repeats the section label, so the heading stands for it.
function hidesRepeatedLabel({ widget, bind, marks, flags }: SheetField): boolean {
  switch (widget) {
    case 'hit-points':
      return true;
    case 'text':
    case 'markdown':
      return !isPlayerText(bind);
    case 'resource-list':
      return marks === true;
    case 'value-list':
      return flags === true;
    default:
      return false;
  }
}

export function useSectionHeading({ pack, character, data }: SheetContext): (section: SheetSection) => ReactNode {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const entryOf = useValueEntry(pack);
  const { groupedKeys } = useSheetFeatures();
  const { groups } = useSheetDetailGroups();

  return (section) => {
    const name = localize(section.label);
    const named = shownFields(groups.get(section.id)?.others ?? section.fields, {
      character,
      data,
      find,
      groupedKeys,
    }).find((field) => {
      const key = boundKey(field.bind);
      const label = field.label ? localize(field.label) : valueLabel(pack, key, localize);
      return hidesRepeatedLabel(field) && label === name && entryOf(key) !== undefined;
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
