import { useLingui } from '@lingui/react/macro';
import { Minus, Plus, X } from 'lucide-react';

import { Badge, Combobox, ControlSize, IconButton, Text, Tone } from '@dm-tool/design-system';

import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { EntryDetailsButton } from '../../workflows/entry-details-button';
import { EntryList, EntryRow } from '../sheet-field.styled';
import { useSheetPlay } from '../sheet-play';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

export function ConditionsWidget({ field, label, character, pack, find, localize }: WidgetProps) {
  const { t } = useLingui();
  const play = useSheetPlay();
  const { items } = useOfferedEntries(pack, field.from);
  const active = Object.entries(character.play?.conditions ?? {});
  const options = items
    .filter(({ entry }) => !active.some(([id]) => id === entry.id))
    .map(({ entry }) => ({ value: entry.id, label: localize(entry.name) }));
  const change = (id: string, level: number) => play?.change({ conditions: { [id]: level > 0 ? level : null } });

  return (
    <Labelled label={label}>
      {active.length === 0 ? (
        <Text>{missingValue}</Text>
      ) : (
        <EntryList aria-label={label}>
          {active.map(([id, level]) => {
            const entry = find(id);
            const name = entry ? localize(entry.name) : id;
            const highest = field.levels?.[id] ?? 1;
            return (
              <EntryRow key={id}>
                <Badge tone={Tone.Warning}>{highest > 1 ? t`${name} ${level}` : name}</Badge>
                {play && highest > 1 && (
                  <>
                    <IconButton
                      size={ControlSize.Small}
                      label={t`Lower ${name}`}
                      icon={<Minus aria-hidden />}
                      onClick={() => change(id, level - 1)}
                    />
                    <IconButton
                      size={ControlSize.Small}
                      label={t`Raise ${name}`}
                      icon={<Plus aria-hidden />}
                      disabled={level >= highest}
                      onClick={() => change(id, level + 1)}
                    />
                  </>
                )}
                <EntryDetailsButton entryId={id} name={name} />
                {play && (
                  <IconButton
                    size={ControlSize.Small}
                    label={t`Remove ${name}`}
                    icon={<X aria-hidden />}
                    onClick={() => change(id, 0)}
                  />
                )}
              </EntryRow>
            );
          })}
        </EntryList>
      )}
      {play && (
        <Combobox
          aria-label={t`Add a condition`}
          options={options}
          value={null}
          onValueChange={(id) => change(id, 1)}
          placeholder={t`Add a condition`}
          searchPlaceholder={t`Search conditions`}
          emptyText={t`No condition found`}
        />
      )}
    </Labelled>
  );
}
