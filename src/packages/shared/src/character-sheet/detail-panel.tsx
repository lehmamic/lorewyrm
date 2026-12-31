import { useLingui } from '@lingui/react/macro';
import { createRef } from 'react';

import { type FilteredGroup, FilteredGroups } from '@lorewyrm/design-system';
import type { SheetField as SheetFieldData } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import { BlockedNotice, DetailAction } from './detail-section';
import { useSheetDetailGroups } from './details-editing-context';
import type { ExtraGroup } from './extra-group';
import { NotePencil } from './note-pencil';
import { NoteHeadingProvider } from './notes-context';
import { useSectionHeading } from './section-heading';
import { SheetField } from './sheet-field';
import type { NotedSection } from './sheet-notes';
import { type SheetContext, SheetSectionBody, SheetSectionDescription, type SheetSectionLevel } from './sheet-section';

type DetailPanelProps = SheetContext & {
  sections: readonly NotedSection[];
  extraGroup: ExtraGroup | null;
  level: SheetSectionLevel;
  filter: string | null;
  onFilterChange: (filter: string | null) => void;
};

export function DetailPanel({ sections, extraGroup, level, filter, onFilterChange, ...context }: DetailPanelProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { groups } = useSheetDetailGroups();
  const headingOf = useSectionHeading(context);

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
      return section.fields.map((field) => {
        const label = localize(field.label ?? section.label);
        const { action, wrap } = noteGroup(section, field, label);
        return {
          id: `${section.id}.${field.id}`,
          label,
          action,
          content: wrap(<SheetField field={field} {...context} />),
        };
      });
    }
    const group = { id: section.id, label: localize(section.label), heading: headingOf(section) };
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
      {sections
        .filter(({ notesLook }) => notesLook === 'grouped')
        .map((section) => (
          <SheetSectionDescription key={section.id} section={section} />
        ))}
      <FilteredGroups
        groups={[...sections.flatMap(groupsOf), ...(extraGroup ? [extraGroup] : [])]}
        value={filter}
        onValueChange={onFilterChange}
        allLabel={t`All`}
        filterLabel={t`Filter sections`}
        headingLevel={level}
      />
    </>
  );
}
