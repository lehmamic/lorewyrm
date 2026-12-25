import type { PluginPack, SheetTab } from '@lorewyrm/plugin-api';

import { type PlacedHeader, placeSections } from './header/place-sections';
import { type SheetContent, shownFields } from './sheet-content';

type Sheet = NonNullable<PluginPack['sheet']>;

export type SheetLayout = {
  header: PlacedHeader | null;
  others: Sheet['sections'][number][];
  tabs: SheetTab[];
};

export function sheetLayout(sheet: Sheet, content: SheetContent): SheetLayout {
  const sections = sheet.sections.filter((section) => shownFields(section.fields, content).length > 0);
  const { header, others } = placeSections(sheet, sections, content);
  const tabs = (sheet.tabs ?? []).filter((tab) => others.some((section) => section.tab === tab.id));

  return { header, others, tabs };
}

export function shownTabs(sheet: Sheet, content: SheetContent): SheetTab[] {
  return sheetLayout(sheet, content).tabs;
}
