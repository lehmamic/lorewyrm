import { useLingui } from '@lingui/react/macro';
import { BookMarked, Check, Replace } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';

import {
  Button,
  ButtonVariant,
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@lorewyrm/design-system';

import { entryTypesOfRows } from '../compendium/listed-rows';
import { useSectionLabel } from '../compendium/use-section-label';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { EntrySearchList } from '../statblocks/entry-search-list';
import { PickerStatus } from '../statblocks/picker-status';
import { PickerFrame } from '../statblocks/statblock-picker.styled';
import { useEntrySearch } from '../statblocks/use-entry-search';
import { useReplaceRemovedEntryMutation } from './use-replace-removed-entry-mutation';

type Replacement = { id: string; name: string };

type ReplaceEntryDialogProps = {
  entryId: string;
  name: string;
  hasReplacement: boolean;
  onReplaced: (runId: string) => void;
};

function ReplaceEntryForm({ entryId, name, onReplaced }: Omit<ReplaceEntryDialogProps, 'hasReplacement'>) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const replacing = useReplaceRemovedEntryMutation();
  const [text, setText] = useState('');
  const [highlighted, setHighlighted] = useState('');
  const [selected, setSelected] = useState<Replacement | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const scope = useMemo(() => {
    const [systemId = '', type = ''] = entryId.split(':');
    return { campaignId: null, systemId, types: [type] };
  }, [entryId]);
  const { entries, sections, total, next, isLoading, hasFailed } = useEntrySearch(scope, text);
  const sectionLabel = useSectionLabel(entryTypesOfRows(entries));
  const label = t`Search the replacement`;
  const selectedName = selected?.name;
  const others = entries.some(({ id }) => id === entryId) ? total - 1 : total;
  const isEmpty = !isLoading && entries.every(({ id }) => id === entryId);

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    if (!selected) {
      setIsMissing(true);
      return;
    }

    try {
      const response = await replacing.execute({ entryId, replacementId: selected.id, locale });
      onReplaced(response.replaceRemovedEntry.migrationRun!.id);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)}>
      <DialogHeader>
        <DialogTitle>{t`Replace ${name}`}</DialogTitle>
        <DialogDescription>
          {t`Every reference is rewritten to the entry you choose. You can take that back under Migrations for 30 days.`}
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        <PickerFrame>
          <Command
            shouldFilter={false}
            label={label}
            loop={next === null}
            value={highlighted}
            onValueChange={setHighlighted}
          >
            <CommandInput value={text} onValueChange={setText} placeholder={label} aria-label={label} />
            <EntrySearchList
              label={label}
              next={next}
              onHighlightLast={() => setHighlighted(entries.findLast(({ id }) => id !== entryId)?.id ?? '')}
            >
              {sections.map((section, index) => (
                <CommandGroup key={index} heading={sectionLabel(section) ?? undefined}>
                  {section.items
                    .filter(({ id }) => id !== entryId)
                    .map(({ id, name: entryName, source }) => (
                      <CommandItem
                        key={id}
                        value={id}
                        icon={selected?.id === id ? <Check aria-hidden /> : <BookMarked aria-hidden />}
                        description={source}
                        onSelect={() => setSelected({ id, name: entryName })}
                      >
                        {entryName}
                      </CommandItem>
                    ))}
                </CommandGroup>
              ))}
            </EntrySearchList>
          </Command>
          <PickerStatus total={others}>
            {hasFailed
              ? t`The compendium could not be searched.`
              : selected
                ? t`Selected: ${selectedName}`
                : isEmpty
                  ? t`No other entry of this type was found.`
                  : isMissing
                    ? t`Select an entry first.`
                    : t`Nothing selected yet.`}
          </PickerStatus>
        </PickerFrame>
      </DialogBody>
      <DialogFooter>
        <Button type="submit" variant={ButtonVariant.Primary} isLoading={replacing.isProcessing}>
          {t`Replace everywhere`}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ReplaceEntryDialog({ hasReplacement, ...form }: ReplaceEntryDialogProps) {
  const { t } = useLingui();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button iconStart={<Replace aria-hidden />}>
          {hasReplacement ? t`Choose another replacement` : t`Choose a replacement`}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t`Close`}>
        <ReplaceEntryForm {...form} />
      </DialogContent>
    </Dialog>
  );
}
