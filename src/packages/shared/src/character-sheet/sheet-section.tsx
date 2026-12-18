import { useId } from 'react';

import { Heading, HeadingSize, Text, TextColor, TextSize } from '@dm-tool/design-system';
import type { CharacterDraft, PluginPack, SheetSection as SheetSectionData } from '@dm-tool/system-api';

import { useLocalize } from '../rule-engine/use-localize';
import { SheetField } from './sheet-field';
import { SectionFields, SectionRoot } from './sheet-section.styled';
import type { CharacterSheetData } from './use-character-sheet';

export type SheetSectionLevel = 2 | 3;

type SheetSectionProps = {
  section: SheetSectionData;
  level: SheetSectionLevel;
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  data: CharacterSheetData;
};

export function SheetSection({ section, level, ...context }: SheetSectionProps) {
  const localize = useLocalize();
  const headingId = useId();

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
      <SectionFields $layout={section.layout ?? 'grid'}>
        {section.fields.map((field) => (
          <SheetField key={field.id} field={field} {...context} />
        ))}
      </SectionFields>
    </SectionRoot>
  );
}
