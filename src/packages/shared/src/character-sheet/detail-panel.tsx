import { useLingui } from '@lingui/react/macro';

import { FilteredGroups } from '@lorewyrm/design-system';
import type { SheetSection as SheetSectionData } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import { BlockedNotice, DetailAction } from './detail-section';
import { type SheetContext, SheetSectionBody, type SheetSectionLevel } from './sheet-section';

type DetailPanelProps = SheetContext & {
  sections: readonly SheetSectionData[];
  level: SheetSectionLevel;
  filter: string | null;
  onFilterChange: (filter: string | null) => void;
};

export function DetailPanel({ sections, level, filter, onFilterChange, ...context }: DetailPanelProps) {
  const { t } = useLingui();
  const localize = useLocalize();

  return (
    <>
      <BlockedNotice />
      <FilteredGroups
        groups={sections.map((section) => ({
          id: section.id,
          label: localize(section.label),
          action: <DetailAction section={section} character={context.character} />,
          content: <SheetSectionBody section={section} {...context} />,
        }))}
        value={filter}
        onValueChange={onFilterChange}
        allLabel={t`All`}
        filterLabel={t`Filter sections`}
        headingLevel={level}
      />
    </>
  );
}
