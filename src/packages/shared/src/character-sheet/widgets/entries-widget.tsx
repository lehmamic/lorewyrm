import { useLingui } from '@lingui/react/macro';

import { Text } from '@lorewyrm/design-system';
import type { Entry } from '@lorewyrm/plugin-api';

import { useFindAddition } from '../../characters/additions-context';
import { type EntryFact, isSameFact } from '../../compendium/entry-fact';
import { splitDescription } from '../../compendium/split-description';
import { groupedEntries } from '../../features/feature-groups';
import { featureRows } from '../../features/feature-rows';
import { EntryName } from '../../links/entry-name';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { useChoiceChanges } from '../choice-changes-context';
import { useEntryRows } from '../entry-rows-context';
import { isEntryTable } from '../entry-table';
import { useEntryMarks } from '../features/entry-marks';
import { FeatureGroupsView } from '../features/feature-groups-view';
import { useIsLocked } from '../features/list-picks';
import { canGroup } from '../features/loose-choices';
import { useSheetFeatures } from '../features/sheet-features-context';
import { shownEntries, type ShownEntry } from '../sheet-content';
import { EntryGroup, EntryList, EntryName as NameCell, EntryRow, FieldLabel } from '../sheet-field.styled';
import { EntryRowsWidget } from './entry-rows-widget';
import { EntryTableWidget } from './entry-table-widget';
import { Labelled } from './labelled';
import { SheetTable } from './sheet-table';
import { missingValue, type WidgetProps } from './widget-props';

function factsOf(entry: Entry | null, count: number, localize: Localize): EntryFact[] {
  return entry?.description
    ? splitDescription(localize(entry.description), { dropTables: false }).facts.slice(0, count)
    : [];
}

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
  const findAddition = useFindAddition();
  const marksOf = useEntryMarks(props);
  const { isPrinting, lists, tableLists, looseInFields } = useSheetFeatures();
  const { changeable } = useChoiceChanges();
  const isLocked = useIsLocked();
  const featureOfChoice = useEntryRows();
  if (featureOfChoice) {
    return <EntryRowsWidget {...props} featureOfChoice={featureOfChoice} />;
  }
  if (!isDense && isEntryTable(field, data.stats)) {
    return <EntryTableWidget {...props} />;
  }
  const entries = shownEntries(field, props);
  const ids = entries.map(({ id }) => id);

  const row = (shown: ShownEntry) => {
    const { id, entry } = shown;
    const entryName = entry ? localize(entry.name) : id;
    return (
      <>
        {entry ? <EntryName entryId={id}>{entryName}</EntryName> : entryName}
        {marksOf(shown)}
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
              <NameCell key="name">{row(entry)}</NameCell>,
              ...columns.map((column) => {
                const fact = facts[index]!.find(({ label }) => isSameFact(label, column));
                return fact ? (
                  <PluginText key={column} self={entry.id}>
                    {fact.value}
                  </PluginText>
                ) : (
                  missingValue
                );
              }),
            ],
          }))}
        />
      );
    }
    return (
      <EntryList
        aria-label={name}
        $isCompact={shown.every(
          ({ id, entry, note }) => !entry?.description && (!note || isLocked(id)) && !findAddition(id),
        )}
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
  if (!isDense && !isPrinting && canGroup(field, ids, props)) {
    const rows = featureRows(ids, data.stats, character.choices, {
      lists,
      changeable: changeable.filter((one) => !tableLists.includes(one)),
      isLocked,
    });
    return (
      <Labelled label={label}>
        <FeatureGroupsView
          {...props}
          groups={groupedEntries(rows, data.stats)!}
          entries={entries}
          loose={looseInFields.get(field) ?? []}
        />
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
