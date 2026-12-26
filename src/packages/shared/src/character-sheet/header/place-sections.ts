import {
  type HeaderLayout,
  layoutSectionIds,
  type PluginPack,
  type SheetField,
  type SheetHeader,
  type SheetSection,
} from '@lorewyrm/plugin-api';

import { type SheetContent, shownFields } from '../sheet-content';
import { layoutOf } from './layout-of';

export type PlacedHitPoints = { section: SheetSection; field: SheetField; others: SheetField[] };

export type PlacedHeader = {
  identity?: SheetSection;
  progress?: SheetSection;
  hitPoints?: PlacedHitPoints;
  atZero?: SheetSection;
  layout: HeaderLayout;
  sections: SheetSection[];
};

type Sheet = NonNullable<PluginPack['sheet']>;

export function placedSectionIds(header: SheetHeader | undefined): string[] {
  const { layout, ...places }: SheetHeader = header ?? {};
  return [...Object.values(places).flat(), ...(layout ? layoutSectionIds(layout) : [])];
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
  const layout = layoutOf(header);
  const sections = layoutSectionIds(layout).flatMap((id) => sectionOf(id) ?? []);
  const placed = [identity, progress, hitPoints?.section, atZero, ...sections];

  return {
    header: { identity, progress, hitPoints, atZero, layout, sections },
    others: shown.filter((section) => !placed.includes(section)),
  };
}
