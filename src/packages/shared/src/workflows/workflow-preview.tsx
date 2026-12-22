import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Breakpoint,
  Spinner,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, SheetSection as SheetSectionData } from '@lorewyrm/plugin-api';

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

function useIsMainAreaNarrow() {
  const ref = useRef<HTMLElement>(null);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const main = ref.current?.closest('main');
    if (!main) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => setIsNarrow(entry.contentRect.width < Breakpoint.Laptop));
    observer.observe(main);
    return () => observer.disconnect();
  }, []);

  return { ref, isNarrow };
}

export function WorkflowPreview(props: WorkflowPreviewProps) {
  const { t } = useLingui();
  const { ref, isNarrow } = useIsMainAreaNarrow();

  return (
    <PreviewRoot ref={ref} aria-label={t`Your character`}>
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
