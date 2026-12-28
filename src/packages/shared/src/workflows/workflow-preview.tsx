import { useLingui } from '@lingui/react/macro';
import { List } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import {
  Breakpoint,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Heading,
  HeadingSize,
  Spinner,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type PluginPack,
  type SheetSection as SheetSectionData,
  traceEntries,
} from '@lorewyrm/plugin-api';

import { EntryRowsProvider } from '../character-sheet/entry-rows-context';
import { type SheetContent, shownEntries, shownFields, usedEntries } from '../character-sheet/sheet-content';
import { SheetSection } from '../character-sheet/sheet-section';
import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { DialogDetails } from '../characters/dialog-details';
import { LoadStatus } from '../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { PreviewRoot, PreviewSections } from './workflow-preview.styled';

type WorkflowPreviewProps = {
  sections: readonly SheetSectionData[];
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  sheet: CharacterSheetData | null;
};

function filledSections(sections: readonly SheetSectionData[], content: SheetContent): SheetSectionData[] {
  return sections.flatMap((section) => {
    const fields = shownFields(section.fields, content).filter(
      (field) => field.widget !== 'entries' || shownEntries(field, content).length > 0,
    );
    return fields.length > 0 ? [{ ...section, fields }] : [];
  });
}

function PreviewValues({ sections, pack, pluginId, character, sheet: data }: WorkflowPreviewProps) {
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const traced = traceEntries(character, find);
  const status = useLoadRuleEntries([...new Set([...usedEntries(character, data), ...traced.map(({ id }) => id)])]);
  const shown =
    data && !data.hasFailed && character.entries.length > 0 ? filledSections(sections, { character, data, find }) : [];

  if (data?.hasFailed && character.entries.length > 0) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {t`The values cannot be calculated yet.`}
      </Text>
    );
  }
  if (character.entries.length > 0 && (!data || (shown.length === 0 && status === LoadStatus.Loading))) {
    return <Spinner label={t`Calculating the values`} />;
  }
  if (!data || shown.length === 0) {
    return (
      <Text size={TextSize.Small} color={TextColor.Muted}>
        {t`What your character has appears here as you choose.`}
      </Text>
    );
  }
  return (
    <EntryRowsProvider value>
      <PreviewSections>
        {shown.map((section) => (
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
    </EntryRowsProvider>
  );
}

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
  const titleId = useId();
  const title = t`What you already have`;

  return (
    <PreviewRoot
      ref={ref}
      aria-label={isNarrow ? title : undefined}
      aria-labelledby={isNarrow ? undefined : titleId}
      // The card scrolls on its own, so the keyboard has to reach it.
      tabIndex={isNarrow ? undefined : 0}
    >
      {isNarrow ? (
        <Dialog>
          <DialogTrigger asChild>
            <Button fullWidth iconStart={<List aria-hidden />}>
              {title}
            </Button>
          </DialogTrigger>
          <DialogContent closeLabel={t`Close`} aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            <DialogDetails>
              <DialogBody>
                <PreviewValues {...props} />
              </DialogBody>
            </DialogDetails>
          </DialogContent>
        </Dialog>
      ) : (
        <>
          <Heading level={2} size={HeadingSize.Small} id={titleId}>
            {title}
          </Heading>
          <PreviewValues {...props} />
        </>
      )}
    </PreviewRoot>
  );
}
