import type { PluginPack, SheetField, SheetHeader, SheetSection } from '@lorewyrm/plugin-api';

import { type SheetContent, shownFields } from '../sheet-content';

export type PlacedHitPoints = { section: SheetSection; field: SheetField; others: SheetField[] };

export type PlacedHeader = {
  identity?: SheetSection;
  progress?: SheetSection;
  hitPoints?: PlacedHitPoints;
  atZero?: SheetSection;
  core: SheetSection[];
};

type Sheet = NonNullable<PluginPack['sheet']>;

export function placedSectionIds(header: SheetHeader | undefined): string[] {
  return Object.values(header ?? {}).flat();
}

function hitPointsIn(section: SheetSection | undefined, content: SheetContent): PlacedHitPoints | undefined {
  const field = section && shownFields(section.fields, content).find(({ widget }) => widget === 'hit-points');

  return field && { section, field, others: section.fields.filter((other) => other !== field) };
}

export function placeSections(
  sheet: Pick<Sheet, 'header'>,
  shown: readonly SheetSection[],
  content: SheetContent,
): { header: PlacedHeader | null; others: SheetSection[] } {
  const { header } = sheet;
  if (!header) {
    return { header: null, others: [...shown] };
  }
  const sectionOf = (id: string | undefined) => shown.find((section) => section.id === id);
  const identity = sectionOf(header.identity);
  const progress = sectionOf(header.progress);
  const hitPoints = hitPointsIn(sectionOf(header.hitPoints), content);
  const atZero = hitPoints && sectionOf(header.atZero);
  const core = (header.core ?? []).flatMap((id) => sectionOf(id) ?? []);
  const placed = [identity, progress, hitPoints?.section, atZero, ...core];

  return {
    header: { identity, progress, hitPoints, atZero, core },
    others: shown.filter((section) => !placed.includes(section)),
  };
}
