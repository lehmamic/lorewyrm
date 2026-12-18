import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';

import { Badge, Text, Tone } from '@dm-tool/design-system';
import type { Entry } from '@dm-tool/system-api';

import type { EntryFact } from '../../compendium/entry-fact';
import { splitDescription } from '../../compendium/split-description';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import type { Localize } from '../../rule-engine/use-localize';
import { EntryDetailsButton } from '../../workflows/entry-details-button';
import { shownEntries, type ShownEntry } from '../sheet-content';
import { EntryGroup, EntryList, EntryName, EntryRow, FieldLabel } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { SheetTable } from './sheet-table';
import { missingValue, type WidgetProps } from './widget-props';

function factsOf(entry: Entry | null, count: number, localize: Localize): EntryFact[] {
  return entry?.description
    ? splitDescription(localize(entry.description), { dropTables: false }).facts.slice(0, count)
    : [];
}

export function EntriesWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { field, isDense, label, character, data, localize } = props;
  const ruleEntries = useRuleEntries();
  const entries = shownEntries(field, props);

  const row = ({ id, entry }: ShownEntry) => {
    const entryName = entry ? localize(entry.name) : id;
    const owned = data.stats.entries ? undefined : character.entries.find((candidate) => candidate.id === id);
    const isLocked = ruleEntries?.find(id)?.isOpen === false;
    return (
      <>
        {entryName}
        {owned?.quantity !== undefined && owned.quantity > 1 && <span>×{owned.quantity}</span>}
        {owned?.as === 'equipped' && <Badge tone={Tone.Accent}>{t`Equipped`}</Badge>}
        {isLocked ? (
          <Badge>
            <Lock aria-hidden />
            {t`Book not available`}
          </Badge>
        ) : (
          !isDense && entry && <EntryDetailsButton entryId={id} name={entryName} />
        )}
      </>
    );
  };

  const list = (shown: readonly ShownEntry[], name: string) => {
    const facts = shown.map(({ entry }) => (field.facts && !isDense ? factsOf(entry, field.facts, localize) : []));
    const columns = facts.find(({ length }) => length > 0)?.map(({ label: column }) => column);
    if (columns) {
      return (
        <SheetTable
          label={name}
          columns={[t`Name`, ...columns]}
          rows={shown.map((entry, index) => ({
            id: entry.id,
            cells: [
              <EntryName key="name">{row(entry)}</EntryName>,
              ...columns.map((column) => facts[index]!.find((fact) => fact.label === column)?.value ?? missingValue),
            ],
          }))}
        />
      );
    }
    return (
      <EntryList aria-label={name}>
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
