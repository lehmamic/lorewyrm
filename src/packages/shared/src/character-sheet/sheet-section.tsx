import { useId, useRef } from 'react';

import { HeadingSize, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type {
  CharacterDraft,
  PluginPack,
  SheetField as SheetFieldData,
  SheetSection as SheetSectionData,
} from '@lorewyrm/plugin-api';

import { PluginText } from '../links/plugin-text';
import { useMeasures } from '../measures/use-measures';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { CardFields } from './card-fields';
import { BlockedNotice, DetailAction, DetailGroupBody } from './detail-section';
import { SectionHead } from './detail-section.styled';
import { useSheetDetailGroups } from './details-editing-context';
import { useSheetFeatures } from './features/sheet-features-context';
import { NotePencil } from './note-pencil';
import { NoteHeadingProvider } from './notes-context';
import { useSectionHeading } from './section-heading';
import { SectionLabelProvider } from './section-label';
import { shownFields } from './sheet-content';
import { SheetField } from './sheet-field';
import type { NotedSection } from './sheet-notes';
import { FieldStack, RowStack, SectionFields, SectionRoot } from './sheet-section.styled';
import type { CharacterSheetData } from './use-character-sheet';

export type SheetSectionLevel = 2 | 3 | 4 | 5;

export type SheetContext = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  data: CharacterSheetData;
};

type SheetSectionFieldsProps = SheetContext & {
  section: SheetSectionData;
  fields: readonly SheetFieldData[];
  isDense?: boolean;
};

type SheetSectionProps = SheetContext & { section: NotedSection; level: SheetSectionLevel; isDense?: boolean };

const isFilled = (fields: readonly SheetFieldData[]) => fields.length > 0;

const cardWidgets: ReadonlySet<SheetFieldData['widget']> = new Set(['number', 'stat', 'resource']);

const isRowList = ({ widget, flags }: SheetFieldData) => widget === 'value-list' && !flags;

function joinRowLists(fields: readonly SheetFieldData[]): SheetFieldData[][] {
  return fields.reduce<SheetFieldData[][]>((stacks, field) => {
    const last = stacks.at(-1);
    return last && isRowList(last[0]!) && isRowList(field)
      ? [...stacks.slice(0, -1), [...last, field]]
      : [...stacks, [field]];
  }, []);
}

export function SheetSectionFields({ section, fields, isDense = false, ...context }: SheetSectionFieldsProps) {
  const localize = useLocalize();

  const isOfAbilities = fields.every(({ widget }) => widget === 'ability');
  const hasCards = (section.layout ?? 'grid') === 'grid' && fields.some(({ widget }) => cardWidgets.has(widget));
  const isOfCards = hasCards && fields.every(({ widget }) => cardWidgets.has(widget) || widget === 'toggle');
  const half = Math.ceil(fields.length / 2);
  const stacks = isOfAbilities
    ? [fields.slice(0, half), fields.slice(half)].filter(isFilled)
    : section.layout === 'list'
      ? joinRowLists(fields)
      : fields.map((one) => [one]);
  const Stack = isOfAbilities ? FieldStack : RowStack;
  const field = (one: SheetFieldData) => (
    <SheetField key={one.id} field={one} isDense={isDense} isCard={hasCards} layout={section.layout} {...context} />
  );

  const content = (
    <SectionLabelProvider value={localize(section.label)}>
      {stacks.map((stack) =>
        stack.length === 1 ? field(stack[0]!) : <Stack key={stack[0]!.id}>{stack.map(field)}</Stack>,
      )}
    </SectionLabelProvider>
  );

  return isOfCards ? (
    <CardFields count={fields.length}>{content}</CardFields>
  ) : (
    <SectionFields $layout={isOfAbilities ? 'stacks' : (section.layout ?? 'grid')} $isDense={isDense}>
      {content}
    </SectionFields>
  );
}

export function SheetSectionDescription({ section }: { section: SheetSectionData }) {
  const localize = useLocalize();
  const measures = useMeasures();

  return (
    section.description && (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        <PluginText>{measures.text(localize(section.description))}</PluginText>
      </Text>
    )
  );
}

export function SheetSectionBody({ section, isDense = false, ...context }: Omit<SheetSectionProps, 'level'>) {
  const { groups, details } = useSheetDetailGroups();
  const { groupedKeys } = useSheetFeatures();
  const find = useFindEntry(context.pack);
  const group = groups.get(section.id);
  const fields = shownFields(group?.others ?? section.fields, {
    character: context.character,
    data: context.data,
    find,
    details,
    groupedKeys,
  });

  return (
    <>
      <SheetSectionDescription section={section} />
      {group ? (
        <DetailGroupBody section={section} pack={context.pack} character={context.character} data={context.data}>
          {isFilled(fields) && <SheetSectionFields section={section} fields={fields} isDense={isDense} {...context} />}
        </DetailGroupBody>
      ) : (
        <SheetSectionFields section={section} fields={fields} isDense={isDense} {...context} />
      )}
    </>
  );
}

export function SheetSection({ section, level, isDense = false, ...context }: SheetSectionProps) {
  const localize = useLocalize();
  const headingId = useId();
  const notePencil = useRef<HTMLSpanElement>(null);
  const isDetailGroup = useSheetDetailGroups().groups.has(section.id);
  const name = localize(section.label);
  const headingOf = useSectionHeading(context);
  const heading = (
    <HeaderLineHeading level={level} size={HeadingSize.Small} id={headingId}>
      {headingOf(section)}
    </HeaderLineHeading>
  );
  const body = <SheetSectionBody section={section} isDense={isDense} {...context} />;

  if (section.notesLook === 'single') {
    return (
      <SectionRoot aria-labelledby={headingId}>
        <SectionHead>
          {heading}
          <NotePencil field={section.fields[0]} name={name} character={context.character} pencil={notePencil} />
        </SectionHead>
        <NoteHeadingProvider value={{ name, pencil: notePencil }}>{body}</NoteHeadingProvider>
      </SectionRoot>
    );
  }
  return (
    <SectionRoot aria-labelledby={headingId}>
      {isDetailGroup ? (
        <>
          <BlockedNotice />
          <SectionHead>
            {heading}
            <DetailAction section={section} character={context.character} />
          </SectionHead>
        </>
      ) : (
        heading
      )}
      {body}
    </SectionRoot>
  );
}
