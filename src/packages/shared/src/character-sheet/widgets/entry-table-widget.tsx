import { useLingui } from '@lingui/react/macro';

import { Badge, FilteredGroups, Text, TextColor, TextSize, Tone } from '@lorewyrm/design-system';

import { useFindAddition } from '../../characters/additions-context';
import { useEntryView } from '../../compendium/use-entry-view';
import { NoteText } from '../../links/note-text';
import { useMeasures } from '../../measures/use-measures';
import { useChoiceChanges } from '../choice-changes-context';
import { type EntryTableGroup, entryTableGroups, type EntryTableRow, offeredMarks, withMark } from '../entry-table';
import { ListPicks, useIsLocked } from '../features/list-picks';
import { levelBelow, useSheetFeatures } from '../features/sheet-features-context';
import { useEntryOrigin } from '../features/use-entry-origin';
import { shownEntries } from '../sheet-content';
import { EntryNote, TableChoices } from '../sheet-field.styled';
import { AttackTable } from './attack-table';
import { Labelled } from './labelled';
import { ResourceUses } from './resource-uses';
import { missingValue, type WidgetProps } from './widget-props';

export function EntryTableWidget(props: WidgetProps) {
  const { field, label, pack, character, data, localize } = props;
  const { t } = useLingui();
  const measures = useMeasures();
  const viewOf = useEntryView();
  const isLocked = useIsLocked();
  const findAddition = useFindAddition();
  const originOfEntry = useEntryOrigin(props);
  const { changeable } = useChoiceChanges();
  const { entryFilter, onEntryFilterChange, isPrinting, level, tableLists } = useSheetFeatures();
  const groups = entryTableGroups(field, props, {
    localize,
    measure: (text) => measures.text(text),
    isLocked,
    valuesOf: (entry) => viewOf(entry.type, pack.entryViews?.[entry.type], entry.data),
  });
  const rows = groups.flatMap((group) => group.rows);
  const roles = new Map(shownEntries(field, props).map((one) => [one.id, one.roles ?? []]));

  const originTextOf = ({ id }: EntryTableRow) => {
    const origin = originOfEntry(id);
    const words = [...new Set(roles.get(id))].flatMap((role) => {
      const word = field.roleLabels?.[role];
      return word ? [localize(word)] : [];
    });
    return [origin?.from, origin?.detail, ...words].filter(Boolean).join(' · ');
  };

  const originOf = (row: EntryTableRow) => {
    const text = originTextOf(row);
    const addition = findAddition(row.id);
    const note = row.isLocked ? undefined : data.stats.entries?.find(({ id }) => id === row.id)?.note;
    if (!text && !addition && !note) {
      return null;
    }
    return (
      <>
        {text}
        {addition && <Badge tone={Tone.Dm}>{addition.origin}</Badge>}
        {note && (
          <div>
            <EntryNote>
              <NoteText note={note} self={row.id} />
            </EntryNote>
          </div>
        )}
        {addition?.note && <EntryNote>{addition.note}</EntryNote>}
      </>
    );
  };

  const shownGroup = ({ id, label: groupLabel, resources, rows: shown }: EntryTableGroup) => {
    const name = groupLabel ? localize(groupLabel) : t({ message: 'Other', context: 'entries' });
    return {
      id,
      label: name,
      hasNoFilter: isPrinting,
      aside:
        resources.length > 0
          ? resources.map((resource) => (
              <ResourceUses key={resource.key} pack={pack} values={data.stats.values} resource={resource} />
            ))
          : undefined,
      content:
        shown.length > 0 ? (
          <AttackTable
            kind="entries"
            label={name}
            actions={shown}
            fieldRows={rows}
            originOf={originOf}
            originTextOf={originTextOf}
            pack={pack}
            values={data.stats.values}
          />
        ) : (
          <Text size={TextSize.Small} color={TextColor.Muted}>
            {t`Nothing here yet`}
          </Text>
        ),
    };
  };

  const pencils = !isPrinting && tableLists.some((list) => changeable.includes(list)) && (
    <TableChoices>
      {tableLists.map((list) => (
        <ListPicks key={list.id} list={list} pack={pack} character={character} hidesPicks />
      ))}
    </TableChoices>
  );

  if (groups.length === 0) {
    return (
      <Labelled label={label}>
        {pencils}
        <Text>{missingValue}</Text>
      </Labelled>
    );
  }
  return (
    <Labelled label={label}>
      {pencils}
      <FilteredGroups
        groups={groups.map(shownGroup)}
        filters={
          isPrinting
            ? []
            : offeredMarks(groups).map((mark) => ({
                id: `_mark-${mark.id}`,
                label: measures.text(mark.label),
                groups: withMark(groups, mark.id).map(shownGroup),
              }))
        }
        value={entryFilter}
        onValueChange={onEntryFilterChange}
        allLabel={t`All`}
        filterLabel={t`Filter ${label}`}
        headingLevel={levelBelow(level)}
      />
    </Labelled>
  );
}
