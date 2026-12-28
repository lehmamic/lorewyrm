import { useLingui } from '@lingui/react/macro';

import { useFindAddition } from '../../characters/additions-context';
import { EntryOriginText } from '../../features/entry-origin-text';
import { groupedEntries } from '../../features/feature-groups';
import { FeatureHead, FeatureList, FeatureName } from '../../features/feature-row.styled';
import { EntryName } from '../../links/entry-name';
import { useLoadRuleEntries } from '../../rule-engine/rule-entries/use-load-rule-entries';
import { OptionBonus } from '../../workflows/option-bonus';
import { rollOf } from '../../workflows/roll-of';
import { useEntryMarks } from '../features/entry-marks';
import { useEntryOrigins } from '../features/use-entry-origin';
import { shownEntries, type ShownEntry } from '../sheet-content';
import { EntryGroup, FieldLabel } from '../sheet-field.styled';
import { Labelled } from './labelled';
import type { WidgetProps } from './widget-props';

type RowGroup = { id: string; name: string | null; entries: readonly ShownEntry[] };

export function EntryRowsWidget(props: WidgetProps) {
  const { field, label, data, localize } = props;
  const { t } = useLingui();
  const marksOf = useEntryMarks(props);
  const originsOf = useEntryOrigins(props);
  const findAddition = useFindAddition();
  const entries = shownEntries(field, props);
  const origins = new Map(entries.map(({ id }) => [id, originsOf(id, field)]));
  useLoadRuleEntries([...origins.values()].flat().flatMap(({ entryId }) => entryId ?? []));

  const row = ({ id, entry, roles = [] }: ShownEntry) => {
    const name = entry ? localize(entry.name) : id;
    const words = [...new Set(roles)].flatMap((role) => {
      const word = field.roleLabels?.[role];
      return word ? [localize(word)] : [];
    });
    // The badge of an addition already names where it comes from.
    const isMarked = findAddition(id) !== undefined;
    const lines = origins
      .get(id)!
      .filter(({ kind }) => kind !== 'added' || !isMarked)
      .map(({ from, detail }) => ({ from, detail }));
    if (words.length > 0) {
      const [first, ...more] = lines;
      lines.splice(
        0,
        lines.length,
        first
          ? { ...first, detail: [first.detail, ...words].filter(Boolean).join(' · ') }
          : { from: words.join(' · '), detail: null },
        ...more,
      );
    } else if (lines.length === 0 && !isMarked) {
      lines.push({ from: t`Rules`, detail: null });
    }
    return (
      <li key={id}>
        <FeatureHead>
          <FeatureName>{entry ? <EntryName entryId={id}>{name}</EntryName> : name}</FeatureName>
          {marksOf(id)}
          <OptionBonus option={{ roll: rollOf(data, id) }} />
          {lines.map(({ from, detail }) => (
            <EntryOriginText key={from} from={from} detail={detail} />
          ))}
        </FeatureHead>
      </li>
    );
  };

  const groupsOfRows = (): RowGroup[] => {
    if (field.groupLabels) {
      const levels = [...new Set(entries.map(({ level }) => level ?? 0))].sort((left, right) => left - right);
      return levels.map((level) => {
        const text = field.groupLabels![level];
        return {
          id: String(level),
          name: text ? localize(text) : null,
          entries: entries.filter((entry) => (entry.level ?? 0) === level),
        };
      });
    }
    const ids = entries.map(({ id }) => id);
    const groups = field.facts ? null : groupedEntries(ids, data.stats);
    if (!groups) {
      return [{ id: field.id, name: null, entries }];
    }
    return groups.map((group) => ({
      id: group.id,
      name: group.label ? localize(group.label) : t({ message: 'Other', context: 'entries' }),
      entries: group.entryIds.flatMap((id) => entries.filter((entry) => entry.id === id)),
    }));
  };

  return (
    <Labelled label={label}>
      {groupsOfRows().map((group) => (
        <EntryGroup key={group.id}>
          {group.name && <FieldLabel>{group.name}</FieldLabel>}
          <FeatureList aria-label={group.name ?? label}>{group.entries.map(row)}</FeatureList>
        </EntryGroup>
      ))}
    </Labelled>
  );
}
