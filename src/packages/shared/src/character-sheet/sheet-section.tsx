import { useId } from 'react';

import { Heading, HeadingSize, Text, TextColor, TextSize } from '@dm-tool/design-system';
import type { CharacterDraft, PluginPack, SheetSection as SheetSectionData } from '@dm-tool/system-api';

import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { SectionLabelProvider } from './section-label';
import { shownFields } from './sheet-content';
import { SheetField } from './sheet-field';
import { SectionFields, SectionRoot } from './sheet-section.styled';
import type { CharacterSheetData } from './use-character-sheet';

export type SheetSectionLevel = 2 | 3 | 5;

type SheetSectionProps = {
  section: SheetSectionData;
  level: SheetSectionLevel;
  isDense?: boolean;
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  data: CharacterSheetData;
};

export function SheetSection({ section, level, isDense = false, ...context }: SheetSectionProps) {
  const localize = useLocalize();
  const headingId = useId();
  const find = useFindEntry(context.pack);
  const fields = shownFields(section.fields, { character: context.character, data: context.data, find });

  return (
    <SectionRoot aria-labelledby={headingId}>
      <Heading level={level} size={HeadingSize.Small} id={headingId}>
        {localize(section.label)}
      </Heading>
      {section.description && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {localize(section.description)}
        </Text>
      )}
      <SectionFields $layout={section.layout ?? 'grid'} $isDense={isDense}>
        <SectionLabelProvider value={localize(section.label)}>
          {fields.map((field) => (
            <SheetField key={field.id} field={field} isDense={isDense} {...context} />
          ))}
        </SectionLabelProvider>
      </SectionFields>
    </SectionRoot>
  );
}
