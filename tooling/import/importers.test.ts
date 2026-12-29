import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { formatReport, type ImportContext, type ImportReport } from './importer.ts';
import { importers } from './importers.ts';
import { InMemoryImportApi } from './in-memory-import-api.ts';
import { readPrototype } from './prototype-source.ts';
import { readWiki } from './wiki-source.ts';

const seed = join(import.meta.dirname, '../../seed');
const portKey = 'world/coast/port-ember';
const questKey = 'doc:arc-01-fog/phase-01/quest-wicks';
const cellarKey = 'doc:arc-01-fog/phase-01/place-cellar';

let api: InMemoryImportApi;

async function run(change: (context: ImportContext) => void = () => {}): Promise<ImportReport[]> {
  const context: ImportContext = {
    api,
    isDryRun: false,
    language: 'en',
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
    const [world, campaigns, , campaignArticles] = await run();

    expect(world!.created).toHaveLength(9);
    expect(campaigns!.created).toEqual(['The Dimming Lamps']);
    expect(campaignArticles!.created).toHaveLength(13);
    expect(api.worldEntries[0]!.draft!.description).toBe('A small sample world for development and tests.');

    const worldId = api.worldEntries[0]!.id;
    const port = api.article(portKey);
    const order = api.article('world/order/index');
    expect(order.status).toBe('STUB');
    expect(port).toMatchObject({ status: 'DRAFT', parentId: api.article('world/coast/index').articleId });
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
    const [world, campaigns, , campaignArticles] = await run((context) => (context.isDryRun = true));

    expect(api.writes).toEqual([]);
    expect([world, campaigns, campaignArticles].map((report) => report!.created.length)).toEqual([9, 1, 13]);
    expect(campaignArticles!.warnings).toEqual([
      `npc:tallow: "Port Ember, the stall on the pier" is no article for location and went into the content.`,
      'doc:kampagne: The link to print/handout.tex became plain text.',
    ]);
  });
});

describe('second import', () => {
  beforeEach(async () => {
    await run();
  });

  it('writes nothing without changes', async () => {
    const reports = await run();

    expect(api.writes).toEqual([]);
    expect(reports.map((report) => report.unchanged)).toEqual([8, 1, 1, 13]);
  });

  it('updates exactly the changed article, also after it was renamed', async () => {
    api.article(portKey).name = 'Renamed';

    const [world] = await run((context) => (sourceArticle(context, portKey).content = 'New text'));

    expect(api.writes).toEqual([`update ${portKey}`]);
    expect(world!.updated).toEqual(['Port Ember']);
    expect(api.article(portKey)).toMatchObject({ name: 'Port Ember', content: 'New text' });
  });

  it('overwrites aliases only when the source names them', async () => {
    api.article(portKey).aliases = ['By hand'];

    await run();
    expect(api.writes).toEqual([]);

    await run((context) => (sourceArticle(context, portKey).aliases = ['The Port']));
    expect(api.writes).toEqual([`update ${portKey}`]);
    expect(api.article(portKey).aliases).toEqual(['The Port']);

    await run((context) => (sourceArticle(context, portKey).aliases = ['The Port']));
    expect(api.writes).toEqual([]);
  });

  it('overwrites transitions and counts a changed scene once', async () => {
    const fog = api.article('doc:scene-fog');
    fog.transitions = fog.transitions.slice(1);

    const [, , , campaignArticles] = await run((context) => (sourceArticle(context, 'doc:scene-fog').content = 'New'));

    expect(api.writes).toEqual(['update doc:scene-fog', 'transitions doc:scene-fog']);
    expect(campaignArticles!.updated).toEqual(['Fog on the pier']);
    expect(campaignArticles!.unchanged).toBe(12);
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
    mira.references = [{ field: 'location', target }];

    await run((context) => (sourceArticle(context, 'world/order/mira-voss').summary = 'Changed'));
    expect(mira.references).toEqual([{ field: 'location', target }]);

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

  it.each(['PUBLISHED', 'OUTDATED'] as const)('keeps the status %s of existing articles', async (status) => {
    const order = api.article('world/order/index');
    order.status = status;

    await run();
    expect(api.writes).toEqual([]);

    await run((context) => (sourceArticle(context, 'world/order/index').summary = 'Changed'));
    expect(order).toMatchObject({ status, summary: 'Changed' });
  });

  it('keeps status and summary that the prototype does not know', async () => {
    Object.assign(api.article(questKey), { status: 'PUBLISHED', summary: 'By hand' });

    await run();

    expect(api.writes).toEqual([]);
  });

  it('reorders only when the order differs and keeps other siblings behind', async () => {
    const quest = api.article(questKey);
    const own = api.add({ name: 'By hand', scopeId: quest.scopeId, parentId: quest.parentId });
    await run();
    expect(api.writes).toEqual([]);

    const [, , , campaignArticles] = await run((context) => {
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

describe('a second language', () => {
  const tallowKey = 'npc:tallow';
  const german = (context: ImportContext) => (context.language = 'de');
  const translated = (context: ImportContext) => {
    german(context);
    sourceArticle(context, portKey).name = 'Glutfurt';
    sourceArticle(context, portKey).content = 'Ein Hafen.';
  };
  const textIn = (key: string, language: string) => api.article(key).texts.find((text) => text.language === language);

  beforeEach(async () => {
    await run();
  });

  it('is added next to the first, which stays', async () => {
    const english = structuredClone(api.article(portKey).texts);
    const tallow = structuredClone(textIn(tallowKey, 'en'));

    const [world, , , campaignArticles] = await run(translated);

    expect([world!.updated.length, world!.created, campaignArticles!.updated.length]).toEqual([8, [], 13]);
    expect(api.article(portKey).texts).toEqual([
      ...english,
      {
        language: 'de',
        name: 'Glutfurt',
        aliases: [],
        summary: english[0]!.summary,
        role: null,
        content: 'Ein Hafen.',
        npc: null,
      },
    ]);
    expect(textIn(tallowKey, 'en')).toEqual(tallow);
    expect(textIn(tallowKey, 'de')).toMatchObject({ role: 'Wax trader', npc: { rumours: tallow!.npc!.rumours } });
  });

  it('changes nothing when the import runs again, whatever the language of the user', async () => {
    await run(translated);

    for (const userLocale of [null, 'de-CH']) {
      api.userLocale = userLocale;
      const german = await run(translated);
      expect(api.writes).toEqual([]);
      expect(german.map((report) => report.unchanged)).toEqual([8, 1, 1, 13]);

      await run();
      expect(api.writes).toEqual([]);
    }
  });

  it('is compared by its own text, also when the user sees another one', async () => {
    await run(translated);
    api.userLocale = 'de';

    const [world] = await run((context) => (sourceArticle(context, portKey).content = 'New text'));

    expect(api.writes).toEqual([`update ${portKey}`]);
    expect(world!.updated).toEqual(['Port Ember']);
    expect(textIn(portKey, 'en')!.content).toBe('New text');
    expect(textIn(portKey, 'de')!.content).toBe('Ein Hafen.');
  });

  it('does not take over the summary that the source does not know', async () => {
    textIn(questKey, 'en')!.summary = 'By hand';

    await run(german);

    expect(textIn(questKey, 'de')!.summary).toBeNull();
    expect(textIn(questKey, 'en')!.summary).toBe('By hand');
  });

  it('finds a place by its name in that language', async () => {
    const scopeId = api.campaignEntries[0]!.id;
    const chandlers = api.add({ name: 'The Chandlers', category: 'ORGANISATION', scopeId });
    chandlers.texts.push({ ...chandlers.texts[0]!, language: 'de', name: 'Die Kerzengilde' });

    const [, , , campaignArticles] = await run((context) => {
      german(context);
      sourceArticle(context, tallowKey).npc!.group = { key: null, name: 'Die Kerzengilde' };
    });

    expect(api.article(tallowKey).references[0]).toEqual({
      field: 'faction',
      target: { articleId: chandlers.articleId },
    });
    expect(campaignArticles!.warnings.join()).not.toContain('Die Kerzengilde');
  });
});

describe('stat blocks', () => {
  const guardKey = 'statblock:wax-guard';
  const sourceGuard = (context: ImportContext) => context.prototype!.campaigns[0]!.statblocks[0]!;

  it('creates them in their campaign', async () => {
    const [, , statblocks] = await run();

    expect(statblocks).toMatchObject({ created: ['Wax Guard'], warnings: [] });
    const guard = api.statblock(guardKey);
    expect(guard).toMatchObject({ name: 'Wax Guard', notes: null });
    expect(JSON.parse(guard.data)).toMatchObject({ cr: '1/2', hpDice: '2d8+4', size: 'medium' });
  });

  it('writes nothing in a dry run', async () => {
    const [, , statblocks] = await run((context) => (context.isDryRun = true));

    expect(api.writes).toEqual([]);
    expect(statblocks!.created).toEqual(['Wax Guard']);
  });

  it('updates a changed one and keeps its base', async () => {
    await run();
    Object.assign(api.statblock(guardKey), { name: 'Renamed', baseEntryId: 'dnd-2024:monster:cave-toad' });

    const [, , statblocks] = await run();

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

    const [, , statblocks] = await run((context) => (context.prototype!.campaigns[0]!.statblocks = []));

    expect(statblocks!.missing).toEqual(['Wax Guard']);
    expect(api.writes).toEqual([]);
  });

  it('names what it cannot map', async () => {
    const [, , statblocks] = await run((context) => {
      sourceGuard(context).values = { size: 'Winzig', skills: 'Kochen +3', crit: '19' };
    });

    expect(statblocks!.warnings).toEqual([
      `${guardKey}: The skill "Kochen +3" is not known.`,
      `${guardKey}: The field "crit" is not supported.`,
    ]);
  });

  it('skips those of a rule system it has no mapping for', async () => {
    api.systems = api.systems.map((system) => ({ ...system, status: 'ACTIVE' }));
    const [, , statblocks] = await run((context) => {
      context.worldName = 'Thalmere';
      context.prototype!.campaigns[1]!.statblocks = [{ ...sourceGuard(context), key: 'statblock:cat' }];
    });

    expect(statblocks!.skipped).toEqual(['The Granary Heist: 1 stat blocks of Mausritter (not supported yet)']);
    expect(api.storedStatblocks).toHaveLength(1);
  });
});

describe('NPCs', () => {
  const tallowKey = 'npc:tallow';
  const tallow = (context: ImportContext) => sourceArticle(context, tallowKey).npc!;
  const entry = (id: string, restricted = false) => ({ id, restricted });

  it('become people with references, texts, stat block and loot', async () => {
    const [, , , campaignArticles] = await run();

    const npc = api.article(tallowKey);
    const campaignId = api.campaignEntries[0]!.id;
    expect(npc).toMatchObject({ name: 'Tallow', category: 'PERSON', status: 'DRAFT', summary: 'Wax trader' });
    expect(npc.role).toBe('Wax trader');
    expect(npc.content).toBe('**Ort:** Port Ember, the stall on the pier\n\nBuys candle ends and asks no questions.');
    expect(npc.references).toEqual([
      { field: 'faction', target: { articleId: api.article('world/order/index').articleId } },
      { field: 'location', target: { articleId: api.article(portKey).articleId } },
    ]);
    expect(npc.npc).toEqual({
      appearance: 'Sleeves stiff with wax.',
      background: 'Once lit the lamps himself.',
      motivation: 'Pays off an old debt.',
      relationships: `Meets the thief in the [cellar](/campaigns/${campaignId}/articles/${api.article(cellarKey).articleId}).`,
      rumours: 'Never sleeps when it is dark.',
      secret:
        'Melts the stolen wicks.\n\n**Statblock:** Wax Guard. Wears a coat over the wax\n\n## Offen\n\n- [ ] Who is the debt owed to?',
      statblock: { entryId: null, statblockId: api.statblock('statblock:wax-guard').id },
      loot: [
        { entryId: null, text: '2W6 copper coins' },
        { entryId: null, text: 'a bent wick trimmer' },
      ],
    });
    expect(campaignArticles!.skipped).toEqual(
      expect.arrayContaining(['The Dimming Lamps: "phase" of 1 NPCs', 'The Dimming Lamps: "relationIds" of 1 NPCs']),
    );
  });

  it('take monsters and items from the compendium', async () => {
    api.compendium = [entry('dnd-2024:monster:goblin-boss'), entry('dnd-2024:magic-item:bag-of-holding')];

    await run((context) =>
      Object.assign(tallow(context), {
        statblock: 'monster:GoblinBoss',
        loot: ['magic-item:BagOfHolding', 'item:Unknown', 'note: burnt'],
      }),
    );

    expect(api.article(tallowKey).npc).toMatchObject({
      statblock: { entryId: 'dnd-2024:monster:goblin-boss', statblockId: null },
      loot: [
        { entryId: 'dnd-2024:magic-item:bag-of-holding', text: null },
        { entryId: null, text: 'item:Unknown' },
        { entryId: null, text: 'note: burnt' },
      ],
    });
  });

  it.each([
    ['unknown', [], 'The stat block monster:GoblinBoss was not found.'],
    [
      'locked',
      [entry('dnd-2024:monster:goblin-boss', true)],
      'The stat block monster:GoblinBoss is in a book that is locked in this campaign. Unlock it and import again.',
    ],
  ])('warn about an %s monster and come without a stat block', async (_case, compendium, warning) => {
    api.compendium = compendium;

    const [, , , campaignArticles] = await run((context) => (tallow(context).statblock = 'monster:GoblinBoss'));

    expect(campaignArticles!.warnings).toContain(`${tallowKey}: ${warning}`);
    expect(api.article(tallowKey).npc!.statblock).toBeNull();
  });

  it('keep a faction without an article in the content', async () => {
    const [, , , campaignArticles] = await run((context) => (tallow(context).group.name = 'The Forest'));

    expect(api.article(tallowKey).content).toMatch(/^\*\*Fraktion:\*\* The Forest\\\n\*\*Ort:\*\*/);
    expect(api.article(tallowKey).references.map(({ field }) => field)).toEqual(['location']);
    expect(campaignArticles!.warnings).toContain(
      `${tallowKey}: "The Forest" is no article for faction and went into the content.`,
    );
  });

  it('prefer the linked article and one of the campaign over the world', async () => {
    await run();
    const scopeId = api.campaignEntries[0]!.id;
    const order = api.add({ name: 'Lantern Order', category: 'MILITARY', scopeId });

    await run((context) => (tallow(context).location = { key: cellarKey, name: 'The wax cellar' }));

    expect(api.article(tallowKey).references).toEqual([
      { field: 'faction', target: { articleId: order.articleId } },
      { field: 'location', target: { articleId: api.article(cellarKey).articleId } },
    ]);
  });

  it('overwrite the role once, but keep one set by hand when the source has none', async () => {
    await run();
    api.article(tallowKey).role = 'Harbour master';

    await run((context) => (tallow(context).role = null));
    expect(api.writes).toEqual([]);
    expect(api.article(tallowKey).role).toBe('Harbour master');

    await run();
    expect(api.article(tallowKey).role).toBe('Wax trader');

    await run();
    expect(api.writes).toEqual([]);
  });

  it('keep a stat block and loot set by hand and the release', async () => {
    await run();
    const npc = api.article(tallowKey);
    const byHand = {
      statblock: { entryId: 'dnd-2024:monster:knight', statblockId: null },
      loot: [{ entryId: null, text: 'A ring' }],
    };
    Object.assign(npc, { status: 'PUBLISHED', npc: { ...npc.npc!, ...byHand } });

    await run((context) => Object.assign(tallow(context), { statblock: null, loot: [] }));
    expect(api.writes).toEqual([]);

    const [, , , campaignArticles] = await run((context) => {
      Object.assign(tallow(context), { statblock: null, loot: [] });
      tallow(context).texts.rumours = 'Changed';
    });
    expect(campaignArticles!.updated).toEqual(['Tallow']);
    expect(npc).toMatchObject({ status: 'PUBLISHED', npc: { ...byHand, rumours: 'Changed' } });
  });

  it('keep the character sheet that was created in the app', async () => {
    await run();
    const npc = api.article(tallowKey);
    const statblock = { entryId: null, statblockId: null, characterId: 'character-1' };
    npc.npc = { ...npc.npc!, statblock };

    await run((context) => {
      tallow(context).statblock = null;
      tallow(context).texts.rumours = 'Changed';
    });

    expect(npc.npc).toMatchObject({ statblock, rumours: 'Changed' });
  });

  it('keep a stat block and loot set by hand after a change of the category', async () => {
    await run();
    const npc = api.article(tallowKey);
    const byHand = {
      statblock: { entryId: 'dnd-2024:monster:knight', statblockId: null },
      loot: [{ entryId: null, text: 'A ring' }],
    };
    const change = (context: ImportContext) => {
      Object.assign(tallow(context), { statblock: null, loot: [] });
      tallow(context).texts.rumours = 'Changed';
    };
    Object.assign(npc, { category: 'GENERAL', npc: { ...npc.npc!, ...byHand } });

    const [, , , planned] = await run((context) => {
      change(context);
      context.isDryRun = true;
    });
    expect(planned!.updated).toEqual(['Tallow']);
    expect(api.writes).toEqual([]);

    const [, , , campaignArticles] = await run(change);
    expect(campaignArticles!.updated).toEqual(['Tallow']);
    expect(npc).toMatchObject({ category: 'PERSON', npc: { ...byHand, rumours: 'Changed' } });

    await run(change);
    expect(api.writes).toEqual([]);
  });

  it('shorten a long role and loot text and keep the full text', async () => {
    const role = 'r'.repeat(301);
    const loot = `${'l'.repeat(198)}😀 and more`;
    const change = (context: ImportContext) => {
      const article = sourceArticle(context, tallowKey);
      Object.assign(article, { summary: role, npc: { ...article.npc!, role, loot: [loot, 'x'.repeat(200)] } });
    };

    const [, , , planned] = await run((context) => {
      change(context);
      context.isDryRun = true;
    });
    const [, , , campaignArticles] = await run(change);

    const npc = api.article(tallowKey);
    expect(npc.summary).toBe(`${'r'.repeat(299)}…`);
    expect(npc.role).toBe(`${'r'.repeat(199)}…`);
    expect(npc.content).toContain(`**Rolle:** ${role}`);
    expect(npc.npc!.loot.map(({ text }) => text)).toEqual([`${'l'.repeat(198)}…`, 'x'.repeat(200)]);
    expect(npc.npc!.secret).toContain(`**Loot:** ${loot}`);
    for (const report of [planned!, campaignArticles!]) {
      expect(report.warnings.filter((warning) => warning.includes('was shortened'))).toEqual([
        `${tallowKey}: The role is longer than 300 characters. It was shortened and went into the content in full.`,
        `${tallowKey}: A loot text is longer than 200 characters. It was shortened and went into the secret in full.`,
      ]);
    }

    await run(change);
    expect(api.writes).toEqual([]);
  });

  it('are reported when they are missing in the source', async () => {
    await run();

    const [, , , campaignArticles] = await run((context) => {
      const campaign = context.prototype!.campaigns[0]!;
      campaign.articles = campaign.articles.filter(({ key }) => key !== tallowKey);
    });

    expect(campaignArticles!.missing).toEqual(['Tallow']);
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
