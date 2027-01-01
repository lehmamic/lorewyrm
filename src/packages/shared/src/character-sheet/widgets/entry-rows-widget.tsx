import { useLingui } from '@lingui/react/macro';

import { VisuallyHidden } from '@lorewyrm/design-system';

import { useFindAddition } from '../../characters/additions-context';
import { type FeatureOfChoice, groupedEntries } from '../../features/feature-groups';
import { EntryName } from '../../links/entry-name';
import { OptionBonus } from '../../workflows/option-bonus';
import { rollOf } from '../../workflows/roll-of';
import { useEntryMarks } from '../features/entry-marks';
import { useEntryOrigins } from '../features/use-entry-origin';
import { useIsSectionLabel } from '../section-label';
import { shownEntries, type ShownEntry } from '../sheet-content';
import { FieldLabel } from '../sheet-field.styled';
import {
  EntryRowGroup,
  EntryRowList,
  EntryRowName,
  EntryRowRoot,
  EntryRowsField,
  EntryRowText,
} from './entry-rows-widget.styled';
import type { WidgetProps } from './widget-props';

type RowGroup = { id: string; name: string | null; entries: readonly ShownEntry[] };

export function EntryRowsWidget({ featureOfChoice, ...props }: WidgetProps & { featureOfChoice: FeatureOfChoice }) {
  const { field, label, data, localize } = props;
  const { t } = useLingui();
  const isRepeated = useIsSectionLabel(label);
  const marksOf = useEntryMarks(props);
  const originsOf = useEntryOrigins(props, featureOfChoice);
  const findAddition = useFindAddition();
  const entries = shownEntries(field, props);

  const row = (shown: ShownEntry) => {
    const { id, entry, roles = [] } = shown;
    const name = entry ? localize(entry.name) : id;
    const words = [...new Set(roles)].flatMap((role) => {
      const word = field.roleLabels?.[role];
      return word ? [localize(word)] : [];
    });
    // The badge of an addition already names where it comes from.
    const isMarked = findAddition(id) !== undefined;
    const origins = originsOf(id).filter(({ kind }) => kind !== 'added' || !isMarked);
    const isUnexplained = origins.length === 0 && words.length === 0 && !isMarked;
    return (
      <EntryRowRoot key={id}>
        <EntryRowName>{entry ? <EntryName entryId={id}>{name}</EntryName> : name}</EntryRowName>
        {marksOf(shown)}
        <OptionBonus option={{ roll: rollOf(data, id) }} />
        {origins.length > 0 && (
          <EntryRowText>
            {origins.map(({ from, detail }) => [from, detail].filter(Boolean).join(' · ')).join(', ')}
          </EntryRowText>
        )}
        {words.length > 0 && <EntryRowText>{words.join(', ')}</EntryRowText>}
        {isUnexplained && <EntryRowText>{t`Rules`}</EntryRowText>}
      </EntryRowRoot>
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
    <EntryRowsField>
      {isRepeated ? <VisuallyHidden>{label}</VisuallyHidden> : <FieldLabel>{label}</FieldLabel>}
      {groupsOfRows().map((group) => (
        <EntryRowGroup key={group.id}>
          {group.name && group.name !== label && <FieldLabel>{group.name}</FieldLabel>}
          <EntryRowList aria-label={group.name ?? label}>{group.entries.map(row)}</EntryRowList>
        </EntryRowGroup>
      ))}
    </EntryRowsField>
  );
}
