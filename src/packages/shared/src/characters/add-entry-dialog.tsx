import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useId, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Heading,
  HeadingSize,
  Input,
  RadioGroup,
  RadioGroupItem,
  SearchInput,
  Select,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';
import { type AdditionKind, entrySectionKey, type PluginPack } from '@lorewyrm/plugin-api';

import { useEntryFactsLine } from '../compendium/use-entry-facts-line';
import { useSectionLabel } from '../compendium/use-section-label';
import { useMeasures } from '../measures/use-measures';
import { useOfferedEntries } from '../rule-engine/rule-entries/use-offered-entries';
import { useLocalize } from '../rule-engine/use-localize';
import { OfferState } from '../workflows/offer-state';
import { EntrySectionGroup } from './add-entry-dialog.styled';
import { ChoiceForm } from './choice-dialog.styled';

export const noteMaximumLength = 200;

export type NewAddition = { kindId: string; entryId: string; note: string | null };

type AddEntryDialogProps = {
  pack: PluginPack;
  kinds: readonly AdditionKind[];
  has: ReadonlySet<string>;
  isProcessing: boolean;
  refusal: string | null;
  onSubmit: (addition: NewAddition) => void;
  onClose: () => void;
  onReturnFocus: () => void;
};

type EntryListProps = {
  pack: PluginPack;
  kind: AdditionKind;
  has: ReadonlySet<string>;
  value: string;
  onChange: (entryId: string) => void;
};

function EntryList({ pack, kind, has, value, onChange }: EntryListProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const [search, setSearch] = useState('');
  const offered = useOfferedEntries(pack, kind.from);
  const sectionLabel = useSectionLabel(pack.entryTypes);
  const factsOf = useEntryFactsLine();
  const headingId = useId();
  const term = search.trim().toLowerCase();
  const open = offered.sections.map((section) => ({
    key: entrySectionKey(section),
    label: sectionLabel(section),
    entries: section.items
      .filter(({ entry }) => !has.has(entry.id))
      .map(({ entry }) => ({
        id: entry.id,
        name: measures.text(localize(entry.name)),
        facts: factsOf(entry, pack.entryViews) ?? undefined,
      })),
  }));
  const found = open
    .map((section) => ({
      ...section,
      entries: section.entries.filter(({ name }) => `${name} ${section.label ?? ''}`.toLowerCase().includes(term)),
    }))
    .filter(({ entries }) => entries.length > 0);
  const items = (entries: (typeof found)[number]['entries']) =>
    entries.map(({ id, name, facts }) => <RadioGroupItem key={id} value={id} label={name} description={facts} />);

  return (
    <OfferState status={offered.status} isEmpty={open.every(({ entries }) => !entries.length)} onRetry={offered.retry}>
      <SearchInput
        aria-label={t`Search entries`}
        placeholder={t`Search`}
        clearLabel={t`Clear the search`}
        value={search}
        onValueChange={setSearch}
      />
      {found.length > 0 ? (
        <RadioGroup aria-label={t`Entry`} value={value} onValueChange={onChange}>
          {found.map(({ key, label, entries }, index) =>
            label === null ? (
              items(entries)
            ) : (
              <EntrySectionGroup key={key} role="group" aria-labelledby={`${headingId}-${index}`}>
                <Heading level={3} size={HeadingSize.Small} id={`${headingId}-${index}`}>
                  {label}
                </Heading>
                {items(entries)}
              </EntrySectionGroup>
            ),
          )}
        </RadioGroup>
      ) : (
        <Text size={TextSize.Small} color={TextColor.Muted} role="status">
          {t`Nothing found`}
        </Text>
      )}
    </OfferState>
  );
}

export function AddEntryDialog({
  pack,
  kinds,
  has,
  isProcessing,
  refusal,
  onSubmit,
  onClose,
  onReturnFocus,
}: AddEntryDialogProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const [kindId, setKindId] = useState(kinds[0]!.id);
  const [entryId, setEntryId] = useState('');
  const [note, setNote] = useState('');
  const kind = kinds.find(({ id }) => id === kindId) ?? kinds[0]!;
  const selected = has.has(entryId) ? '' : entryId;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (selected) {
      onSubmit({ kindId: kind.id, entryId: selected, note: note.trim() || null });
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        closeLabel={t`Close`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t`Add entry`}</DialogTitle>
          <DialogDescription>{t`The character receives it in addition to what was chosen.`}</DialogDescription>
        </DialogHeader>
        <ChoiceForm onSubmit={submit}>
          <DialogBody>
            {refusal && <Alert tone={Tone.Danger} title={t`The entry was not added`} description={refusal} />}
            {kinds.length > 1 && (
              <Field label={t`Kind`}>
                <Select
                  options={kinds.map(({ id, label }) => ({ value: id, label: measures.text(localize(label)) }))}
                  value={kind.id}
                  onValueChange={(next) => {
                    setKindId(next);
                    setEntryId('');
                  }}
                />
              </Field>
            )}
            <EntryList key={kind.id} pack={pack} kind={kind} has={has} value={selected} onChange={setEntryId} />
            <Field label={t`Note`} description={t`Optional: where it comes from.`}>
              <Input value={note} maxLength={noteMaximumLength} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
              {t`Cancel`}
            </Button>
            <Button type="submit" variant={ButtonVariant.Primary} disabled={!selected} isLoading={isProcessing}>
              {t`Add`}
            </Button>
          </DialogFooter>
        </ChoiceForm>
      </DialogContent>
    </Dialog>
  );
}
