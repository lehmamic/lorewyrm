import type { CampaignDraft } from './import-api.ts';
import { emptyReport, type ImportContext, type Importer, type ImportReport } from './importer.ts';
import type { SourceCampaign } from './prototype-source.ts';
import { findOrCreateWorld } from './world-lookup.ts';

export const campaignsImporter: Importer = {
  name: 'Campaigns',
  async run(context) {
    const report = emptyReport();
    if (!context.prototype) {
      return report;
    }

    const activeSystems = new Set(
      (await context.api.ruleSystems()).filter((system) => system.status === 'ACTIVE').map((system) => system.id),
    );
    for (const campaign of context.prototype.campaigns) {
      const { ruleSystemId, ruleSystemName } = campaign;
      if (!ruleSystemId || !activeSystems.has(ruleSystemId)) {
        report.skipped.push(
          `Campaign "${campaign.draft.name}" and its articles: the rule system ${ruleSystemName} is not active yet.`,
        );
        continue;
      }
      await importCampaign(context, campaign, { ...campaign.draft, ruleSystemId }, report);
    }
    return report;
  },
};

async function importCampaign(
  context: ImportContext,
  campaign: SourceCampaign,
  draft: CampaignDraft,
  report: ImportReport,
): Promise<void> {
  const worldName = context.worldName ?? campaign.world?.name;
  if (!worldName) {
    report.skipped.push(`Campaign "${draft.name}" and its articles: it has no world, name one with --world.`);
    return;
  }
  if (!context.worldName && campaign.world?.isOfficial) {
    report.skipped.push(
      `Campaign "${draft.name}" and its articles: ${worldName} is an official setting, name a world with --world.`,
    );
    return;
  }

  const world = await findOrCreateWorld(
    context,
    { name: worldName, description: campaign.world?.description ?? null, color: campaign.world?.color ?? 'INDIGO' },
    report,
  );
  const matches = (await context.api.campaigns()).filter(
    (entry) =>
      entry.viewerRole === 'GAME_MASTER' && entry.world.worldId === world.id && entry.name === draft.name.trim(),
  );
  if (matches.length > 1) {
    throw new Error(`You lead ${matches.length} campaigns with the name "${draft.name}". Rename one of them.`);
  }

  const existing = matches[0];
  const id =
    existing?.id ?? (context.isDryRun ? `planned:${campaign.id}` : await context.api.createCampaign(world.id, draft));
  context.campaigns.set(campaign.id, { id, exists: Boolean(existing) || !context.isDryRun, worldName });
  if (existing) {
    report.unchanged += 1;
  } else {
    report.created.push(draft.name);
  }
}
