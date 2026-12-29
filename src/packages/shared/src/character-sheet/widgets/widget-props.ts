import type { FindEntry, PluginPack, SheetField, SheetSection } from '@lorewyrm/plugin-api';

import type { Localize } from '../../rule-engine/use-localize';
import type { BindSource } from '../bind-value';
import type { SheetContent } from '../sheet-content';

export type WidgetProps = SheetContent & {
  field: SheetField;
  isDense?: boolean;
  isCard?: boolean;
  layout?: SheetSection['layout'];
  pack: PluginPack;
  pluginId: string;
  label: string;
  source: BindSource;
  find: FindEntry;
  localize: Localize;
};

export const missingValue = '—';
