import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { ConditionList } from '../condition-list';
import { useSheetPlay } from '../sheet-play';
import { Labelled } from './labelled';
import type { WidgetProps } from './widget-props';

export function ConditionsWidget({ field, label, character, pack, find, localize }: WidgetProps) {
  const play = useSheetPlay();
  const { items } = useOfferedEntries(pack, field.from);

  return (
    <Labelled label={label}>
      <ConditionList
        label={label}
        active={Object.entries(character.play?.conditions ?? {}).map(([entryId, level]) => ({ entryId, level }))}
        options={items.map(({ entry }) => ({ value: entry.id, label: localize(entry.name) }))}
        levels={field.levels}
        nameOf={(id) => {
          const entry = find(id);
          return entry ? localize(entry.name) : id;
        }}
        onChange={play ? (id, level) => play.change({ conditions: { [id]: level > 0 ? level : null } }) : undefined}
      />
    </Labelled>
  );
}
