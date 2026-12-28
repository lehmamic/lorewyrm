import type { PluginPack, SheetSection } from '@lorewyrm/plugin-api';

import { placedSectionIds } from './header/place-sections';

function headerSections(pack: PluginPack): SheetSection[] {
  const placed = new Set(placedSectionIds(pack.sheet?.header));
  return (pack.sheet?.sections ?? []).filter(({ id, area }) => area === 'header' || placed.has(id));
}

// The sheet knows nothing of the sections that show only beside the steps of a workflow.
export function packOfSheet(pack: PluginPack): PluginPack {
  const sections = pack.sheet?.sections.filter(({ area }) => area !== 'preview');
  return pack.sheet && sections && sections.length < pack.sheet.sections.length
    ? { ...pack, sheet: { ...pack.sheet, sections } }
    : pack;
}

export function previewedHeaderSections(pack: PluginPack): SheetSection[] {
  const previewed = new Set(pack.workflows?.flatMap(({ preview }) => preview ?? []));
  return headerSections(pack).filter(({ id }) => previewed.has(id));
}

export function coreSections(pack: PluginPack): SheetSection[] {
  const previewed = previewedHeaderSections(pack);
  return previewed.length > 0 ? previewed : headerSections(pack);
}
