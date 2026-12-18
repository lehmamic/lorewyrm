import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { formatReport, type ImportContext, type ImportReport } from '../../../../../tooling/import/importer.ts';
import { importers } from '../../../../../tooling/import/importers.ts';
import { readPrototype } from '../../../../../tooling/import/prototype-source.ts';
import { readWiki } from '../../../../../tooling/import/wiki-source.ts';
import { InMemoryImportApi } from './in-memory-import-api.ts';

const seed = join(import.meta.dirname, '../../../../../seed');
const portKey = 'world/coast/port-ember';
const questKey = 'doc:arc-01-fog/phase-01/quest-wicks';
const cellarKey = 'doc:arc-01-fog/phase-01/place-cellar';

let api: InMemoryImportApi;

async function run(change: (context: ImportContext) => void = () => {}): Promise<ImportReport[]> {
  const context: ImportContext = {
    api,
    isDryRun: false,
    worldName: null,
    wiki: readWiki(join(seed, 'wiki')),
    prototype: readPrototype(join(seed, 'prototype'), ['camp:wiederkehr', 'camp:kornkammer']),
    worlds: new Map(),
    campaigns: new Map(),
  };
  change(context);
  api.writes.length = 0;

  const reports: ImportReport[] = [];
  for (const importer of importers) {
    reports.push(await importer.run(context));
  }
  return reports;
}

const sourceArticle = (context: ImportContext, key: string) =>
  [...context.wiki!.articles, ...context.prototype!.campaigns[0]!.articles].find((article) => article.key === key)!;

beforeEach(() => {
  api = new InMemoryImportApi();
});

describe('first import', () => {
  it('creates world, campaign and articles with parents, references and links', async () => {
    const [world, campaigns, campaignArticles] = await run();

    expect(world!.created).toHaveLength(9);
    expect(campaigns!.created).toEqual(['The Dimming Lamps']);
    expect(campaignArticles!.created).toHaveLength(12);
    expect(api.worldEntries[0]!.draft!.description).toBe('A small sample world for development and tests.');

    const worldId = api.worldEntries[0]!.id;
    const port = api.article(portKey);
    const order = api.article('world/order/index');
    expect(port).toMatchObject({ status: 'CANON', parentId: api.article('world/coast/index').articleId });
    expect(port.content).toContain(`[Lantern Order](/worlds/${worldId}/wiki/${order.articleId})`);
    expect(port.content).toContain('The old lighthouse has no article yet.');
    expect(order.references).toEqual([{ field: 'seat', target: { articleId: port.articleId } }]);
    expect(api.article('doc:kampagne').content).toContain(`[Port Ember](/worlds/${worldId}/wiki/${port.articleId})`);
    expect(world!.warnings).toContain(`${portKey}: The link to old-lighthouse.md became plain text.`);
  });

  it('puts ordered articles first and the others behind them', async () => {
    await run();

    expect([cellarKey, questKey].map((key) => api.article(key).order)).toEqual([0, 1]);
  });

  it('connects the scenes, also across plots', async () => {
    await run();

    const target = (key: string) => ({ articleId: api.article(key).articleId });
    expect(api.article('doc:scene-fog').transitions).toEqual([
      { target: target('doc:scene-door'), condition: 'if they follow the wax' },
      { target: target('doc:scene-watch'), condition: 'if they call the harbour watch' },
    ]);
    expect(api.article('doc:scene-door').transitions[0]!.target).toEqual(target('doc:scene-cliff'));
    expect(api.article('doc:scene-fog').parentId).toBe(target(questKey).articleId);
    expect(api.writes.filter((write) => write.startsWith('transitions'))).toHaveLength(4);
  });

  it('skips a campaign with an inactive rule system and goes on', async () => {
    const [, campaigns] = await run((context) => context.prototype!.campaigns.reverse());

    expect(campaigns!.skipped).toEqual([
      'Campaign "The Granary Heist" and its articles: the rule system Mausritter is not active yet.',
    ]);
    expect(api.campaignEntries.map((campaign) => campaign.name)).toEqual(['The Dimming Lamps']);
    expect(api.stored.some((article) => article.sourceKey === 'doc:heist')).toBe(false);
  });

  it('needs a world name for a campaign without a world', async () => {
    api.systems = api.systems.map((system) => ({ ...system, status: 'ACTIVE' }));

    const [, campaigns] = await run();
    expect(campaigns!.skipped[0]).toContain('name one with --world');

    await run((context) => (context.worldName = 'Thalmere'));
    expect(api.article('doc:heist').name).toBe('The way in');
  });

  it('writes nothing in a dry run', async () => {
    const [world, campaigns, campaignArticles] = await run((context) => (context.isDryRun = true));

    expect(api.writes).toEqual([]);
    expect([world, campaigns, campaignArticles].map((report) => report!.created.length)).toEqual([9, 1, 12]);
    expect(campaignArticles!.warnings).toEqual(['doc:kampagne: The link to print/handout.tex became plain text.']);
  });
});

describe('second import', () => {
  beforeEach(async () => {
    await run();
  });

  it('writes nothing without changes', async () => {
    const reports = await run();

    expect(api.writes).toEqual([]);
    expect(reports.map((report) => report.unchanged)).toEqual([8, 1, 12, 1]);
  });

  it('updates exactly the changed article, also after it was renamed', async () => {
    api.article(portKey).name = 'Renamed';

    const [world] = await run((context) => (sourceArticle(context, portKey).content = 'New text'));

    expect(api.writes).toEqual([`update ${portKey}`]);
    expect(world!.updated).toEqual(['Port Ember']);
    expect(api.article(portKey)).toMatchObject({ name: 'Port Ember', content: 'New text' });
  });

  it('overwrites transitions and counts a changed scene once', async () => {
    const fog = api.article('doc:scene-fog');
    fog.transitions = fog.transitions.slice(1);

    const [, , campaignArticles] = await run((context) => (sourceArticle(context, 'doc:scene-fog').content = 'New'));

    expect(api.writes).toEqual(['update doc:scene-fog', 'transitions doc:scene-fog']);
    expect(campaignArticles!.updated).toEqual(['Fog on the pier']);
    expect(campaignArticles!.unchanged).toBe(11);
    expect(fog.transitions).toHaveLength(2);
  });

  it('ignores differences in line endings and outer whitespace', async () => {
    const port = api.article(portKey);
    port.content = `\n${port.content!.replaceAll('\n', '\r\n')}\r\n`;

    await run();

    expect(api.writes).toEqual([]);
  });

  it('reports an article that is missing in the source and keeps it', async () => {
    const [world] = await run((context) => {
      context.wiki!.articles = context.wiki!.articles.filter((article) => article.key !== 'world/lamplight');
    });

    expect(world!.missing).toEqual(['Lamplight']);
    expect(api.writes).toEqual([]);
    expect(api.article('world/lamplight')).toBeDefined();
  });

  it('keeps references the source does not define, but not after a change of category', async () => {
    const mira = api.article('world/order/mira-voss');
    const target = { articleId: api.article(portKey).articleId };
    mira.references = [{ field: 'residence', target }];

    await run((context) => (sourceArticle(context, 'world/order/mira-voss').summary = 'Changed'));
    expect(mira.references).toEqual([{ field: 'residence', target }]);

    await run((context) => (sourceArticle(context, 'world/order/mira-voss').category = 'DEITY'));
    expect(mira.references).toEqual([]);
  });

  it('clears a seat that was removed in the source', async () => {
    const order = api.article('world/order/index');
    const removeSeat = (context: ImportContext) => {
      sourceArticle(context, 'world/order/index').references = [{ field: 'seat', targetKey: null }];
    };

    const [world] = await run(removeSeat);
    expect(order.references).toEqual([]);
    expect(world!.updated).toEqual(['Lantern Order']);

    await run(removeSeat);
    expect(api.writes).toEqual([]);
  });

  it('keeps the seat when the source names one that was not found', async () => {
    await run((context) => (sourceArticle(context, 'world/order/index').references = []));

    expect(api.writes).toEqual([]);
    expect(api.article('world/order/index').references).toHaveLength(1);
  });

  it('keeps status and summary that the prototype does not know', async () => {
    Object.assign(api.article(questKey), { status: 'CANON', summary: 'By hand' });

    await run();

    expect(api.writes).toEqual([]);
  });

  it('reorders only when the order differs and keeps other siblings behind', async () => {
    const quest = api.article(questKey);
    const own = api.add({ name: 'By hand', scopeId: quest.scopeId, parentId: quest.parentId });
    await run();
    expect(api.writes).toEqual([]);

    const [, , campaignArticles] = await run((context) => {
      sourceArticle(context, questKey).order = 0;
      sourceArticle(context, cellarKey).order = 1;
    });

    expect(api.writes).toEqual(['reorder']);
    expect(campaignArticles!.reordered).toBe(1);
    expect([questKey, cellarKey].map((key) => api.article(key).order)).toEqual([0, 1]);
    expect(own.order).toBe(3);
  });

  it('swaps a parent and its child', async () => {
    const coast = api.article('world/coast/index');

    await run((context) => {
      sourceArticle(context, portKey).parentKey = null;
      sourceArticle(context, 'world/coast/index').parentKey = portKey;
    });

    expect(api.writes).toEqual([`update ${portKey}`, 'update world/coast/index']);
    expect(coast.parentId).toBe(api.article(portKey).articleId);
  });

  it('links to the wiki on the server without the wiki folder', async () => {
    await run((context) => (context.wiki = null));

    expect(api.writes).toEqual([]);
  });

  it('completes a run that stopped halfway', async () => {
    const port = api.article(portKey);
    Object.assign(port, { content: null, status: 'DRAFT' });

    await run();

    expect(api.writes).toEqual([`update ${portKey}`]);
  });
});

describe('stat blocks', () => {
  const guardKey = 'statblock:wax-guard';
  const sourceGuard = (context: ImportContext) => context.prototype!.campaigns[0]!.statblocks[0]!;

  it('creates them in their campaign', async () => {
    const [, , , statblocks] = await run();

    expect(statblocks).toMatchObject({ created: ['Wax Guard'], warnings: [] });
    const guard = api.statblock(guardKey);
    expect(guard).toMatchObject({ name: 'Wax Guard', notes: null });
    expect(JSON.parse(guard.data)).toMatchObject({ cr: '1/2', hpDice: '2d8+4', size: 'medium' });
  });

  it('writes nothing in a dry run', async () => {
    const [, , , statblocks] = await run((context) => (context.isDryRun = true));

    expect(api.writes).toEqual([]);
    expect(statblocks!.created).toEqual(['Wax Guard']);
  });

  it('updates a changed one and keeps its base', async () => {
    await run();
    Object.assign(api.statblock(guardKey), { name: 'Renamed', baseEntryId: 'dnd-2024:monster:cave-toad' });

    const [, , , statblocks] = await run();

    expect(api.writes).toEqual([`update ${guardKey}`]);
    expect(statblocks!.updated).toEqual(['Wax Guard']);
    expect(api.statblock(guardKey)).toMatchObject({ name: 'Wax Guard', baseEntryId: 'dnd-2024:monster:cave-toad' });
  });

  it('ignores the order of the values', async () => {
    await run();
    const guard = api.statblock(guardKey);
    guard.data = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(guard.data) as object).reverse()));

    await run();

    expect(api.writes).toEqual([]);
  });

  it('reports one that is missing in the source and leaves the own ones alone', async () => {
    await run();
    await api.createStatblock(api.campaignEntries[0]!.id, { name: 'By hand', data: '{}', notes: null, sourceKey: 'x' });

    const [, , , statblocks] = await run((context) => (context.prototype!.campaigns[0]!.statblocks = []));

    expect(statblocks!.missing).toEqual(['Wax Guard']);
    expect(api.writes).toEqual([]);
  });

  it('names what it cannot map', async () => {
    const [, , , statblocks] = await run((context) => {
      sourceGuard(context).values = { size: 'Winzig', skills: 'Kochen +3', crit: '19' };
    });

    expect(statblocks!.warnings).toEqual([
      `${guardKey}: The skill "Kochen +3" is not known.`,
      `${guardKey}: The field "crit" is not supported.`,
    ]);
  });

  it('skips those of a rule system it has no mapping for', async () => {
    api.systems = api.systems.map((system) => ({ ...system, status: 'ACTIVE' }));
    const [, , , statblocks] = await run((context) => {
      context.worldName = 'Thalmere';
      context.prototype!.campaigns[1]!.statblocks = [{ ...sourceGuard(context), key: 'statblock:cat' }];
    });

    expect(statblocks!.skipped).toEqual(['The Granary Heist: 1 stat blocks of Mausritter (not supported yet)']);
    expect(api.storedStatblocks).toHaveLength(1);
  });
});

describe('invalid state', () => {
  it('stops when two live articles share a source key', async () => {
    await run();
    api.add({ name: 'Copy', scopeId: api.worldEntries[0]!.id, sourceKey: portKey });

    await expect(run()).rejects.toThrow(`Two articles have the source key ${portKey}`);
    expect(api.writes).toEqual([]);
  });

  it('stops when the world name is not unique', async () => {
    await run();
    await api.createWorld({ name: 'Thalmere', description: null, color: 'RED' });

    await expect(run()).rejects.toThrow('You own 2 worlds');
  });

  it('stops on a circle of parents', async () => {
    await expect(run((context) => (sourceArticle(context, 'world/coast/index').parentKey = portKey))).rejects.toThrow(
      'belongs to one of its own children',
    );
  });
});

it('reads many articles in batches', async () => {
  const many = (context: ImportContext) => {
    context.prototype = null;
    context.wiki!.articles = Array.from({ length: 60 }, (_, index) => ({
      ...context.wiki!.articles[0]!,
      key: `world/${index}`,
      parentKey: null,
      references: [],
    }));
  };
  await run(many);
  await run(many);

  expect(api.detailBatches).toEqual([25, 25, 10]);
  expect(api.writes).toEqual([]);
});

it('formats a report', async () => {
  const [, campaigns] = await run();

  expect(formatReport('Campaigns', campaigns!)).toBe(
    'Campaigns: 1 created, 0 updated, 0 unchanged\n  created: The Dimming Lamps\n  skipped: Campaign "The Granary Heist" and its articles: the rule system Mausritter is not active yet.',
  );
});
