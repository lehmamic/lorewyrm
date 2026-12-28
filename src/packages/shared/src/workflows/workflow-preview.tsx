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
import { featuresOfWorkflowChoices } from '../character-sheet/features/use-entry-origin';
import { type SheetContent, shownEntries, shownFields, usedEntries } from '../character-sheet/sheet-content';
import { SheetSection } from '../character-sheet/sheet-section';
import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { DialogDetails } from '../characters/dialog-details';
import { featureOf } from '../features/chosen-lists';
import { originsOf } from '../features/feature-groups';
import type { OfferedChoice } from '../features/offered-choices';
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
  offered: readonly OfferedChoice[];
};

function filledSections(sections: readonly SheetSectionData[], content: SheetContent): SheetSectionData[] {
  return sections.flatMap((section) => {
    const fields = shownFields(section.fields, content).filter(
      (field) => field.widget !== 'entries' || shownEntries(field, content).length > 0,
    );
    return fields.length > 0 ? [{ ...section, fields }] : [];
  });
}

type Calculated = { character: CharacterDraft; data: CharacterSheetData };

// Keeps the last finished rows while the names of the next ones load.
function useLoaded(character: CharacterDraft, data: CharacterSheetData | null, isLoading: boolean): Calculated | null {
  const [loaded, setLoaded] = useState<Calculated | null>(null);
  if (data && !data.hasFailed && !isLoading && (loaded?.character !== character || loaded.data !== data)) {
    setLoaded({ character, data });
  }
  return loaded;
}

function PreviewValues({ sections, pack, pluginId, character, sheet, offered }: WorkflowPreviewProps) {
  const { t } = useLingui();
  const find = useFindEntry(pack);
  const featureInPack = featuresOfWorkflowChoices(pack);
  const featureOfChoice = (key: string) => {
    const open = offered.find((one) => one.key === key);
    return (open && featureOf(open, offered, character.choices, find)) ?? featureInPack(key);
  };
  const origins = traceEntries(character, find).flatMap((traced) => [
    traced.id,
    ...originsOf(traced, {}, featureOfChoice).flatMap((origin) => (origin.kind === 'entry' ? origin.entryId : [])),
  ]);
  const status = useLoadRuleEntries([...new Set([...usedEntries(character, sheet), ...origins])]);
  const loaded = useLoaded(character, sheet, status === LoadStatus.Loading);
  const quiet = (text: string) => (
    <Text size={TextSize.Small} color={TextColor.Muted}>
      {text}
    </Text>
  );

  if (character.entries.length === 0 && Object.keys(character.choices).length === 0 && !character.additions?.length) {
    return quiet(t`What your character has appears here as you choose.`);
  }
  if (sheet?.hasFailed) {
    return quiet(t`The values cannot be calculated yet.`);
  }
  if (!loaded) {
    return <Spinner label={t`Calculating the values`} />;
  }
  const { data } = loaded;
  const shown = filledSections(sections, { ...loaded, find });
  if (shown.length === 0) {
    return quiet(t`Nothing here yet`);
  }
  return (
    <EntryRowsProvider value={featureOfChoice}>
      <PreviewSections>
        {status === LoadStatus.Failed && quiet(t`Some entries could not be loaded`)}
        {shown.map((section) => (
          <SheetSection
            key={section.id}
            section={section}
            level={3}
            isDense
            pack={pack}
            pluginId={pluginId}
            character={loaded.character}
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
          <Heading level={2} size={HeadingSize.Medium} id={titleId}>
            {title}
          </Heading>
          <PreviewValues {...props} />
        </>
      )}
    </PreviewRoot>
  );
}
