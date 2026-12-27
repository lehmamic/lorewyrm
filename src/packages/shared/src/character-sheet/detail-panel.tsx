import { useLingui } from '@lingui/react/macro';
import { createRef } from 'react';

import { type FilteredGroup, FilteredGroups } from '@lorewyrm/design-system';
import type { SheetField as SheetFieldData } from '@lorewyrm/plugin-api';

import { PluginText } from '../links/plugin-text';
import { useMeasures } from '../measures/use-measures';
import { useLocalize } from '../rule-engine/use-localize';
import { BlockedNotice, DetailAction } from './detail-section';
import { useSheetDetailGroups } from './details-editing-context';
import { NotePencil } from './note-pencil';
import { NoteHeadingProvider } from './notes-context';
import { SheetField } from './sheet-field';
import type { NotedSection } from './sheet-notes';
import { type SheetContext, SheetSectionBody, SheetSectionDescription, type SheetSectionLevel } from './sheet-section';

type DetailPanelProps = SheetContext & {
  sections: readonly NotedSection[];
  level: SheetSectionLevel;
  filter: string | null;
  onFilterChange: (filter: string | null) => void;
};

export function DetailPanel({ sections, level, filter, onFilterChange, ...context }: DetailPanelProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { groups } = useSheetDetailGroups();

  const noteGroup = (section: NotedSection, field: SheetFieldData, name: string) => {
    const pencil = createRef<HTMLSpanElement>();
    return {
      action: <NotePencil field={field} name={name} character={context.character} pencil={pencil} />,
      wrap: (content: FilteredGroup['content']) => (
        <NoteHeadingProvider value={{ name, pencil }}>{content}</NoteHeadingProvider>
      ),
    };
  };

  const groupsOf = (section: NotedSection): FilteredGroup[] => {
    if (section.notesLook === 'grouped') {
      return section.fields.map((field, index) => {
        const label = localize(field.label ?? section.label);
        const { action, wrap } = noteGroup(section, field, label);
        return {
          id: `${section.id}.${field.id}`,
          label,
          action,
          content: (
            <>
              {index === 0 && <SheetSectionDescription section={section} />}
              {wrap(<SheetField field={field} {...context} />)}
            </>
          ),
        };
      });
    }
    const group = { id: section.id, label: localize(section.label) };
    const body = <SheetSectionBody section={section} {...context} />;
    if (section.notesLook === 'single') {
      const { action, wrap } = noteGroup(section, section.fields[0], group.label);
      return [{ ...group, action, content: wrap(body) }];
    }
    return [{ ...group, action: <DetailAction section={section} character={context.character} />, content: body }];
  };

  return (
    <>
      {sections.some(({ id }) => groups.has(id)) && <BlockedNotice />}
      <FilteredGroups
        groups={sections.flatMap(groupsOf)}
        value={filter}
        onValueChange={onFilterChange}
        allLabel={t`All`}
        filterLabel={t`Filter sections`}
        headingLevel={level}
      />
    </>
  );
}
