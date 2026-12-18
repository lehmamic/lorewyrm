import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';

import { Badge, Text, Tone } from '@dm-tool/design-system';

import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { EntryDetailsButton } from '../../workflows/entry-details-button';
import { shownEntries, type ShownEntry } from '../sheet-content';
import { EntryGroup, EntryList, EntryRow, FieldLabel } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

export function EntriesWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { field, isDense, label, character, data, localize } = props;
  const ruleEntries = useRuleEntries();
  const entries = shownEntries(field, props);

  const list = (shown: readonly ShownEntry[], name: string) => (
    <EntryList aria-label={name}>
      {shown.map(({ id, entry }) => {
        const entryName = entry ? localize(entry.name) : id;
        const owned = data.stats.entries ? undefined : character.entries.find((candidate) => candidate.id === id);
        const isLocked = ruleEntries?.find(id)?.isOpen === false;
        return (
          <EntryRow key={id}>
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
          </EntryRow>
        );
      })}
    </EntryList>
  );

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
