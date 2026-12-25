import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';

import { Badge, Text, Tone } from '@lorewyrm/design-system';
import type { Entry } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../../characters/additions-context';
import type { EntryFact } from '../../compendium/entry-fact';
import { splitDescription } from '../../compendium/split-description';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import type { Localize } from '../../rule-engine/use-localize';
import { EntryDetailsButton } from '../../workflows/entry-details-button';
import { shownEntries, type ShownEntry } from '../sheet-content';
import { EntryGroup, EntryList, EntryName, EntryNote, EntryRow, FieldLabel } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { SheetTable } from './sheet-table';
import { missingValue, type WidgetProps } from './widget-props';

function factsOf(entry: Entry | null, count: number, localize: Localize): EntryFact[] {
  return entry?.description
    ? splitDescription(localize(entry.description), { dropTables: false }).facts.slice(0, count)
    : [];
}

const isSameFact = (left: string, right: string) => left.startsWith(right) || right.startsWith(left);

function columnsOf(facts: readonly EntryFact[][]): string[] {
  return facts.flat().reduce<string[]>((columns, { label }) => {
    const known = columns.findIndex((column) => isSameFact(column, label));
    if (known < 0) {
      return [...columns, label];
    }
    return columns.map((column, index) => (index === known && label.length > column.length ? label : column));
  }, []);
}

export function EntriesWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { field, isDense, label, character, data, localize } = props;
  const measures = useMeasures();
  const ruleEntries = useRuleEntries();
  const findAddition = useFindAddition();
  const entries = shownEntries(field, props);

  const row = ({ id, entry }: ShownEntry) => {
    const entryName = entry ? localize(entry.name) : id;
    const owned = data.stats.entries ? undefined : character.entries.find((candidate) => candidate.id === id);
    const isLocked = ruleEntries?.find(id)?.isOpen === false;
    const addition = findAddition(id);
    return (
      <>
        {entryName}
        {owned?.quantity !== undefined && owned.quantity > 1 && <span>×{owned.quantity}</span>}
        {owned?.as === 'equipped' && <Badge tone={Tone.Accent}>{t`Equipped`}</Badge>}
        {addition && <Badge tone={Tone.Dm}>{addition.origin}</Badge>}
        {isLocked ? (
          <Badge>
            <Lock aria-hidden />
            {t`Book not available`}
          </Badge>
        ) : (
          !isDense && entry?.description && <EntryDetailsButton entryId={id} name={entryName} />
        )}
        {addition?.note && <EntryNote>{addition.note}</EntryNote>}
      </>
    );
  };

  const list = (shown: readonly ShownEntry[], name: string) => {
    const facts = shown.map(({ entry }) =>
      field.facts && !isDense
        ? factsOf(entry, field.facts, localize).map(({ label, value }) => ({ label, value: measures.text(value) }))
        : [],
    );
    const columns = columnsOf(facts);
    if (columns.length > 0) {
      return (
        <SheetTable
          label={name}
          columns={[t`Name`, ...columns]}
          rows={shown.map((entry, index) => ({
            id: entry.id,
            cells: [
              <EntryName key="name">{row(entry)}</EntryName>,
              ...columns.map(
                (column) => facts[index]!.find(({ label }) => isSameFact(label, column))?.value ?? missingValue,
              ),
            ],
          }))}
        />
      );
    }
    return (
      <EntryList
        aria-label={name}
        $isCompact={shown.every(({ id, entry }) => !entry?.description && !findAddition(id))}
      >
        {shown.map((entry) => (
          <EntryRow key={entry.id}>{row(entry)}</EntryRow>
        ))}
      </EntryList>
    );
  };

  if (entries.length === 0) {
    return (
      <Labelled label={label}>
        <Text>{missingValue}</Text>
      </Labelled>
    );
  }
  if (!field.groupLabels) {
    return <Labelled label={label}>{list(entries, label)}</Labelled>;
  }
  const levels = [...new Set(entries.map(({ level }) => level ?? 0))].sort((left, right) => left - right);
  return (
    <>
      {levels.map((level) => {
        const text = field.groupLabels![level];
        const name = text ? localize(text) : label;
        return (
          <EntryGroup key={level}>
            <FieldLabel>{name}</FieldLabel>
            {list(
              entries.filter((entry) => (entry.level ?? 0) === level),
              name,
            )}
          </EntryGroup>
        );
      })}
    </>
  );
}
