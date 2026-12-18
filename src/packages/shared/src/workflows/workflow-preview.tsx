import { useLingui } from '@lingui/react/macro';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Spinner,
  Text,
  TextColor,
  TextSize,
} from '@dm-tool/design-system';
import type { CharacterDraft, PluginPack, SheetSection as SheetSectionData } from '@dm-tool/system-api';

import { SheetSection } from '../character-sheet/sheet-section';
import { needsRolls, useCharacterSheet } from '../character-sheet/use-character-sheet';
import { PreviewRoot, PreviewSections } from './workflow-preview.styled';

type WorkflowPreviewProps = {
  sections: readonly SheetSectionData[];
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
};

function PreviewValues({ sections, pack, pluginId, character }: WorkflowPreviewProps) {
  const { t } = useLingui();
  const data = useCharacterSheet(pluginId, character, needsRolls(sections));

  if (character.entries.length === 0 || data?.hasFailed) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {character.entries.length === 0
          ? t`The values appear here after your first choice.`
          : t`The values cannot be calculated yet.`}
      </Text>
    );
  }
  if (!data) {
    return <Spinner label={t`Calculating the values`} />;
  }
  return (
    <PreviewSections>
      {sections.map((section) => (
        <SheetSection
          key={section.id}
          section={section}
          level={3}
          isDense
          pack={pack}
          pluginId={pluginId}
          character={character}
          data={data}
        />
      ))}
    </PreviewSections>
  );
}

const valuesItem = 'values';

export function WorkflowPreview(props: WorkflowPreviewProps) {
  const { t } = useLingui();

  return (
    <PreviewRoot aria-label={t`Your character`}>
      <Accordion type="single" collapsible defaultValue={valuesItem}>
        <AccordionItem value={valuesItem}>
          <AccordionTrigger>{t`Your character`}</AccordionTrigger>
          <AccordionContent>
            <PreviewValues {...props} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </PreviewRoot>
  );
}
