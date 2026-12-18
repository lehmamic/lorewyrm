import type { WorldDraft } from './import-api.ts';
import type { ImportContext, ImportedWorld, ImportReport } from './importer.ts';

export async function findOrCreateWorld(
  context: ImportContext,
  draft: WorldDraft,
  report: ImportReport,
): Promise<ImportedWorld> {
  const known = context.worlds.get(draft.name);
  if (known) {
    return known;
  }

  const matches = (await context.api.worlds()).filter(
    (world) => world.viewerRole === 'OWNER' && world.name === draft.name,
  );
  if (matches.length > 1) {
    throw new Error(`You own ${matches.length} worlds with the name "${draft.name}". Rename one of them.`);
  }

  const existing = matches[0];
  const world: ImportedWorld = {
    id: existing?.id ?? (context.isDryRun ? 'planned:world' : await context.api.createWorld(draft)),
    exists: Boolean(existing) || !context.isDryRun,
    articleIds: null,
  };
  if (!existing) {
    report.created.push(`World "${draft.name}"`);
  }
  context.worlds.set(draft.name, world);
  return world;
}
