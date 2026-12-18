import { useLingui } from '@lingui/react/macro';
import { useSyncExternalStore } from 'react';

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
import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { PreviewRoot, PreviewSections } from './workflow-preview.styled';

type WorkflowPreviewProps = {
  sections: readonly SheetSectionData[];
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  sheet: CharacterSheetData | null;
};

function PreviewValues({ sections, pack, pluginId, character, sheet: data }: WorkflowPreviewProps) {
  const { t } = useLingui();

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
const narrowLayout = '(max-width: 1180px)';

function subscribeToLayout(onChange: () => void) {
  const query = window.matchMedia(narrowLayout);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export function WorkflowPreview(props: WorkflowPreviewProps) {
  const { t } = useLingui();
  const isNarrow = useSyncExternalStore(subscribeToLayout, () => window.matchMedia(narrowLayout).matches);

  return (
    <PreviewRoot aria-label={t`Your character`}>
      <Accordion key={String(isNarrow)} type="single" collapsible defaultValue={isNarrow ? '' : valuesItem}>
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
