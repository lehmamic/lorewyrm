import { toDndStatblock } from './dnd-statblock.ts';
import type { StatblockEntry } from './import-api.ts';
import {
  emptyReport,
  type ImportContext,
  type ImportedCampaign,
  type Importer,
  type ImportReport,
  mergeReports,
} from './importer.ts';
import type { SourceCampaign } from './prototype-source.ts';

const keyPrefix = 'statblock:';
const mappedRuleSystem = 'dnd-2024';

export const statblocksImporter: Importer = {
  name: 'Stat blocks',
  async run(context) {
    const reports: ImportReport[] = [];
    for (const source of context.prototype?.campaigns ?? []) {
      const campaign = context.campaigns.get(source.id);
      if (campaign) {
        reports.push(await importStatblocks(context, campaign, source));
      }
    }
    return mergeReports(reports);
  },
};

async function importStatblocks(
  { api, isDryRun }: ImportContext,
  campaign: ImportedCampaign,
  source: SourceCampaign,
): Promise<ImportReport> {
  const report = emptyReport();
  if (source.ruleSystemId !== mappedRuleSystem) {
    if (source.statblocks.length > 0) {
      report.skipped.push(
        `${source.draft.name}: ${source.statblocks.length} stat blocks of ${source.ruleSystemName} (not supported yet)`,
      );
    }
    return report;
  }

  const existing = new Map<string, StatblockEntry>();
  const idByKey = new Map<string, string>();
  campaign.statblockIds = idByKey;
  for (const entry of campaign.exists ? await api.statblocks(campaign.id) : []) {
    if (entry.sourceKey?.startsWith(keyPrefix)) {
      existing.set(entry.sourceKey, entry);
      idByKey.set(entry.sourceKey, entry.id);
    }
  }

  for (const { key, name, notes, values } of source.statblocks) {
    const { data, warnings } = toDndStatblock(values);
    report.warnings.push(...warnings.map((warning) => `${key}: ${warning}`));

    const entry = existing.get(key);
    existing.delete(key);
    if (!entry) {
      report.created.push(name);
      const creation = { name, data: JSON.stringify(data), notes, sourceKey: key };
      idByKey.set(key, isDryRun ? `planned:${key}` : await api.createStatblock(campaign.id, creation));
    } else if (entry.name === name && (entry.notes ?? null) === notes && isSame(JSON.parse(entry.data), data)) {
      report.unchanged += 1;
    } else {
      report.updated.push(name);
      if (!isDryRun) {
        const { id, baseEntryId, baseStatblockId } = entry;
        await api.updateStatblock({ id, name, data: JSON.stringify(data), notes, baseEntryId, baseStatblockId });
      }
    }
  }

  report.missing.push(...[...existing.values()].map(({ name }) => name));
  return report;
}

function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(sorted(left)) === JSON.stringify(sorted(right));
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sorted);
  }
  return value !== null && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value)
          .sort(([first], [second]) => (first < second ? -1 : 1))
          .map(([key, entry]) => [key, sorted(entry)]),
      )
    : value;
}
