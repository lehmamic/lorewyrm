import type { ReactNode } from 'react';

import type {
  CharacterDraft,
  PluginPack,
  SheetField as SheetFieldData,
  SheetSection as SheetSectionData,
} from '@lorewyrm/plugin-api';

import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { valueLabel } from '../rule-engine/value-label';
import { boundKey } from './bind-value';
import { useSheetFeatures } from './features/sheet-features-context';
import type { CharacterSheetData } from './use-character-sheet';
import { AbilityWidget } from './widgets/ability-widget';
import { ActionsWidget } from './widgets/actions-widget';
import { AttacksWidget } from './widgets/attacks-widget';
import { ConditionsWidget } from './widgets/conditions-widget';
import { EntriesWidget } from './widgets/entries-widget';
import { ExperienceWidget } from './widgets/experience-widget';
import { HitPointsWidget } from './widgets/hit-points-widget';
import { InventoryWidget } from './widgets/inventory-widget';
import { NotesWidget } from './widgets/notes-widget';
import { PoolWidget } from './widgets/pool-widget';
import { ResourceListWidget } from './widgets/resource-list-widget';
import { RollWidget } from './widgets/roll-widget';
import { SlotGridWidget } from './widgets/slot-grid-widget';
import { MonitorWidget, StatWidget } from './widgets/stat-widget';
import { TagsWidget, TextWidget } from './widgets/text-widget';
import { ToggleWidget } from './widgets/toggle-widget';
import { ValueListWidget } from './widgets/value-list-widget';
import type { WidgetProps } from './widgets/widget-props';

type SheetFieldProps = {
  field: SheetFieldData;
  isDense?: boolean;
  isCard?: boolean;
  layout?: SheetSectionData['layout'];
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  data: CharacterSheetData;
};

const widgets: Partial<Record<string, (props: WidgetProps) => ReactNode>> = {
  number: StatWidget,
  stat: StatWidget,
  resource: StatWidget,
  track: MonitorWidget,
  'condition-monitor': MonitorWidget,
  'slot-grid': SlotGridWidget,
  'pool-roller': PoolWidget,
  roll: RollWidget,
  entries: EntriesWidget,
  tags: TagsWidget,
  text: TextWidget,
  markdown: TextWidget,
  'hit-points': HitPointsWidget,
  experience: ExperienceWidget,
  toggle: ToggleWidget,
  'resource-list': ResourceListWidget,
  'value-list': ValueListWidget,
  conditions: ConditionsWidget,
  attacks: AttacksWidget,
  inventory: InventoryWidget,
  notes: NotesWidget,
  ability: AbilityWidget,
  actions: ActionsWidget,
  aliases: () => null,
} satisfies Record<SheetFieldData['widget'], (props: WidgetProps) => ReactNode>;

export function SheetField(props: SheetFieldProps) {
  const { field, pack, character, data } = props;
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const { groupedKeys } = useSheetFeatures();
  const Widget = widgets[field.widget];

  if (!Widget) {
    return null;
  }
  return (
    <Widget
      {...props}
      label={field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize)}
      source={{ character, stats: data.stats }}
      find={find}
      groupedKeys={groupedKeys}
      localize={localize}
    />
  );
}
