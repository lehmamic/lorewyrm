import type { LocalizedText, PluginPack, SheetTab } from '@lorewyrm/plugin-api';

import { type PlacedHeader, placeSections } from './header/place-sections';
import { type SheetContent, shownFields } from './sheet-content';

type Sheet = NonNullable<PluginPack['sheet']>;

export type SheetLayout = {
  header: PlacedHeader | null;
  others: Sheet['sections'][number][];
  tabs: SheetTab[];
};

// keptTab stays even without a section to show, because the app puts something of its own into it
export function sheetLayout(sheet: Sheet, content: SheetContent, keptTab: string | null = null): SheetLayout {
  const sections = sheet.sections.filter((section) => shownFields(section.fields, content).length > 0);
  const { header, others } = placeSections(sheet, sections, content);
  const tabs = (sheet.tabs ?? []).filter(
    (tab) => tab.id === keptTab || others.some((section) => section.tab === tab.id),
  );

  return { header, others, tabs };
}

// Why: a tab id of a plugin cannot start with an underscore.
export const startTabId = '_start';
export const holdingTabId = '_holding';

export type ArrangedTab = {
  id: string;
  label: LocalizedText | null;
  sections: SheetLayout['others'];
};

export type SheetArrangement = {
  header: SheetLayout['others'];
  start: SheetLayout['others'];
  main: SheetLayout['others'];
  side: SheetLayout['others'];
  panels: ArrangedTab[];
  defaultPanel: string | undefined;
};

export function arrangeSections(
  { others, tabs }: Pick<SheetLayout, 'others' | 'tabs'>,
  isNarrow: boolean,
): SheetArrangement {
  const inArea = (area: NonNullable<SheetLayout['others'][number]['area']>) =>
    others.filter((section) => !section.tab && (section.area ?? 'main') === area);
  const header = inArea('header');
  const start = inArea('start');
  const main = inArea('main');
  const side = inArea('side');
  const panels: ArrangedTab[] = tabs.map(({ id, label }) => ({
    id,
    label,
    sections: others.filter((section) => section.tab === id),
  }));
  const defaultPanel = panels[0]?.id;

  if (!isNarrow || panels.length === 0 || start.length === 0) {
    return { header, start, main, side, panels, defaultPanel };
  }
  const startTab = { id: startTabId, label: null, sections: [...start, ...side] };
  return { header, start: [], main, side: [], panels: [startTab, ...panels], defaultPanel };
}

// Without tabs the sheet has no place for another one, so it stays as it is.
export function withTab(arrangement: SheetArrangement, id: string, label: LocalizedText): SheetArrangement {
  return arrangement.panels.length === 0
    ? arrangement
    : { ...arrangement, panels: [...arrangement.panels, { id, label, sections: [] }] };
}

export function openPanel({ panels, defaultPanel }: SheetArrangement, requested: string | null | undefined) {
  return panels.find(({ id }) => id === requested)?.id ?? defaultPanel;
}

export function panelIds({ panels, defaultPanel }: SheetArrangement): string[] {
  const ids = panels.map(({ id }) => id);
  return defaultPanel === undefined ? ids : [defaultPanel, ...ids.filter((id) => id !== defaultPanel)];
}
