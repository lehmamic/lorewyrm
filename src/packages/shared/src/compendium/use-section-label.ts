import { useLingui } from '@lingui/react/macro';

import type { EntrySection, EntryTypeDefinition } from '@lorewyrm/plugin-api';

import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { useEntryTypeLabels } from './use-entry-type-labels';

export function useSectionLabel(entryTypes: readonly EntryTypeDefinition[] | undefined) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const { typePluralLabel } = useEntryTypeLabels();

  return <T>(section: EntrySection<T>): string | null => {
    switch (section.kind) {
      case 'all':
        return null;
      case 'group':
        return measures.text(localize(section.group.label));
      case 'type':
        return typePluralLabel(section.type, entryTypes?.find(({ type }) => type === section.type) ?? null);
      case 'other':
        return t`Other`;
      default: {
        const unknown: never = section;
        return unknown;
      }
    }
  };
}
