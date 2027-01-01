import { useLingui } from '@lingui/react/macro';
import { type FormEvent, type ReactNode, useId, useMemo, useState } from 'react';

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
import {
  type AdditionEntryTerms,
  type AdditionKind,
  type CharacterDraft,
  type DerivedStats,
  entrySectionKey,
  type PluginPack,
} from '@lorewyrm/plugin-api';

import { useEntryFactsLine } from '../compendium/use-entry-facts-line';
import { useSectionLabel } from '../compendium/use-section-label';
import { useMeasures } from '../measures/use-measures';
import { type OfferedEntries, OfferStatus, useOfferedEntries } from '../rule-engine/rule-entries/use-offered-entries';
import { useLocalize } from '../rule-engine/use-localize';
import { OfferState } from '../workflows/offer-state';
import { EntrySectionGroup } from './add-entry-dialog.styled';
import { useChosenWay, type WayContext, WayTerms } from './addition-way-terms';
import { ChoiceForm } from './choice-dialog.styled';
import { useEntryTerms } from './use-addition-terms';

export const noteMaximumLength = 200;

export type NewAddition = {
  kindId: string;
  entryId: string;
  note: string | null;
  way?: string;
  rollTotal?: number;
};

// What a failed roll takes, as texts; null when the way has no roll
export type SubmitAddition = (addition: NewAddition, lostOnFailure: readonly string[] | null) => void;

type AddEntryDialogProps = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  stats: DerivedStats;
  nameOf: (entryId: string) => string;
  kinds: readonly AdditionKind[];
  has: ReadonlySet<string>;
  isProcessing: boolean;
  refusal: string | null;
  onSubmit: SubmitAddition;
  onClose: () => void;
  onReturnFocus: () => void;
};

type ListedEntry = { id: string; name: string; facts?: string; locked?: string };

type EntryListProps = {
  pack: PluginPack;
  offered: OfferedEntries;
  status: OfferStatus;
  onRetry: () => void;
  has: ReadonlySet<string>;
  terms: Readonly<Record<string, AdditionEntryTerms>> | null;
  value: string;
  onChange: (entryId: string) => void;
};

function useOpenEntries(pack: PluginPack, kind: AdditionKind, has: ReadonlySet<string>) {
  const offered = useOfferedEntries(pack, kind.from);
  const ids = useMemo(
    () =>
      offered.status === OfferStatus.Ready
        ? offered.sections.flatMap(({ items }) => items.flatMap(({ entry }) => (has.has(entry.id) ? [] : [entry.id])))
        : null,
    [has, offered.sections, offered.status],
  );
  return { offered, ids };
}

function EntryList({ pack, offered, status, onRetry, has, terms, value, onChange }: EntryListProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const [search, setSearch] = useState('');
  const sectionLabel = useSectionLabel(pack.entryTypes);
  const factsOf = useEntryFactsLine();
  const headingId = useId();
  const term = search.trim().toLowerCase();
  const open = offered.sections.map((section) => ({
    key: entrySectionKey(section),
    label: sectionLabel(section),
    entries: section.items.flatMap(({ entry }): ListedEntry[] => {
      const entryTerms = terms?.[entry.id];
      if (has.has(entry.id) || (terms && !entryTerms)) {
        return [];
      }
      const name = measures.text(localize(entry.name));
      if (entryTerms && 'locked' in entryTerms) {
        return [{ id: entry.id, name, locked: measures.text(entryTerms.locked) }];
      }
      return [{ id: entry.id, name, facts: factsOf(entry, pack.entryViews) ?? undefined }];
    }),
  }));
  const found = open
    .map((section) => ({
      ...section,
      entries: section.entries.filter(({ name }) => `${name} ${section.label ?? ''}`.toLowerCase().includes(term)),
    }))
    .filter(({ entries }) => entries.length > 0);
  const items = (entries: readonly ListedEntry[]) =>
    entries.map(({ id, name, facts, locked }) => (
      <RadioGroupItem key={id} value={id} label={name} description={locked ?? facts} disabled={locked !== undefined} />
    ));

  return (
    <OfferState status={status} isEmpty={open.every(({ entries }) => !entries.length)} onRetry={onRetry}>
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

type AdditionFormProps = Omit<AddEntryDialogProps, 'kinds' | 'onReturnFocus'> & {
  kind: AdditionKind;
  kindField: ReactNode;
  note: string;
  onNoteChange: (note: string) => void;
};

function AdditionForm({
  pack,
  pluginId,
  character,
  stats,
  nameOf,
  kind,
  kindField,
  has,
  note,
  onNoteChange,
  isProcessing,
  refusal,
  onSubmit,
  onClose,
}: AdditionFormProps) {
  const { t } = useLingui();
  const [entryId, setEntryId] = useState('');
  const [wayId, setWayId] = useState<string | null>(null);
  const [rollTotal, setRollTotal] = useState<number | null>(null);
  const { offered, ids } = useOpenEntries(pack, kind, has);
  const asked = useEntryTerms(pluginId, character, kind, ids);
  const isListed = offered.status === OfferStatus.Ready;
  const entryTerms = asked.terms?.[entryId];
  const ways = entryTerms && 'ways' in entryTerms ? entryTerms.ways : null;
  const isOpen = !has.has(entryId) && (!kind.terms || ways !== null);
  const selected = isOpen ? entryId : '';
  const context: WayContext = { kind, character, stats, nameOf };
  const chosen = useChosenWay(context, ways?.find(({ id }) => id === wayId) ?? ways?.[0] ?? null, rollTotal);
  const canSubmit = selected !== '' && (!kind.terms || chosen?.canConfirm === true);

  const choose = (next: string) => {
    setEntryId(next);
    setWayId(null);
    setRollTotal(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    const base = { kindId: kind.id, entryId: selected, note: note.trim() || null };
    if (!chosen) {
      onSubmit(base, null);
      return;
    }
    const roll = chosen.way.roll && chosen.rollTotal !== null ? { rollTotal: chosen.rollTotal } : {};
    onSubmit({ ...base, way: chosen.way.id, ...roll }, chosen.lostOnFailure);
  };

  return (
    <ChoiceForm onSubmit={submit}>
      <DialogBody>
        {refusal && <Alert tone={Tone.Danger} title={t`The entry was not added`} description={refusal} />}
        {kindField}
        <EntryList
          pack={pack}
          offered={offered}
          status={isListed ? asked.status : offered.status}
          onRetry={isListed ? asked.retry : offered.retry}
          has={has}
          terms={asked.terms}
          value={selected}
          onChange={choose}
        />
        {ways && chosen && (
          <WayTerms
            currencies={kind.currencies ?? []}
            ways={ways}
            chosen={chosen}
            onWayChange={(next) => {
              setWayId(next);
              setRollTotal(null);
            }}
            onRollTotalChange={setRollTotal}
          />
        )}
        <Field label={t`Note`} description={t`Optional: where it comes from.`}>
          <Input value={note} maxLength={noteMaximumLength} onChange={(event) => onNoteChange(event.target.value)} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant={ButtonVariant.Ghost} onClick={onClose}>
          {t`Cancel`}
        </Button>
        <Button type="submit" variant={ButtonVariant.Primary} disabled={!canSubmit} isLoading={isProcessing}>
          {t`Add`}
        </Button>
      </DialogFooter>
    </ChoiceForm>
  );
}

export function AddEntryDialog({ kinds, onReturnFocus, ...props }: AddEntryDialogProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();
  const [kindId, setKindId] = useState(kinds[0]!.id);
  const [note, setNote] = useState('');
  const kind = kinds.find(({ id }) => id === kindId) ?? kinds[0]!;

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && props.onClose()}>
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
        <AdditionForm
          key={kind.id}
          {...props}
          kind={kind}
          kindField={
            kinds.length > 1 && (
              <Field label={t`Kind`}>
                <Select
                  options={kinds.map(({ id, label }) => ({ value: id, label: measures.text(localize(label)) }))}
                  value={kind.id}
                  onValueChange={setKindId}
                />
              </Field>
            )
          }
          note={note}
          onNoteChange={setNote}
        />
      </DialogContent>
    </Dialog>
  );
}
