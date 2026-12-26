import { ConditionMarks } from '../condition-marks';
import { removeConditions } from '../condition-removal';
import { useSheetPlay } from '../sheet-play';
import { useConditionCatalog } from '../use-condition-catalog';
import { Labelled } from './labelled';
import type { WidgetProps } from './widget-props';

export function ConditionsWidget({ field, label, character, pack }: WidgetProps) {
  const play = useSheetPlay();
  const catalog = useConditionCatalog(pack, field);

  return (
    <Labelled label={label}>
      <ConditionMarks
        label={label}
        active={Object.entries(character.play?.conditions ?? {}).map(([entryId, level]) => ({ entryId, level }))}
        catalog={catalog}
        explains
        {...(play
          ? {
              onChange: (id, level) => play.change({ conditions: { [id]: level > 0 ? level : null } }),
              onRemove: (removal) => removeConditions(play, removal),
            }
          : { onChange: undefined })}
      />
    </Labelled>
  );
}
