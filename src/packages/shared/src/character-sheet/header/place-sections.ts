import type { PluginPack, SheetField, SheetHeader, SheetSection } from '@lorewyrm/plugin-api';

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

function hitPointsIn(section: SheetSection | undefined): PlacedHitPoints | undefined {
  const field = section?.fields.find(({ widget }) => widget === 'hit-points');

  return section && field && { section, field, others: section.fields.filter((other) => other !== field) };
}

export function placeSections(
  sheet: Pick<Sheet, 'header'>,
  shown: readonly SheetSection[],
): { header: PlacedHeader | null; others: SheetSection[] } {
  const { header } = sheet;
  if (!header) {
    return { header: null, others: [...shown] };
  }
  const sectionOf = (id: string | undefined) => shown.find((section) => section.id === id);
  const placed = placedSectionIds(header);

  return {
    header: {
      identity: sectionOf(header.identity),
      progress: sectionOf(header.progress),
      hitPoints: hitPointsIn(sectionOf(header.hitPoints)),
      atZero: sectionOf(header.atZero),
      core: (header.core ?? []).flatMap((id) => sectionOf(id) ?? []),
    },
    others: shown.filter((section) => !placed.includes(section.id)),
  };
}
