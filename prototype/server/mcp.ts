// MCP server: gives Claude Code (or any agent) the same operations the Studio UI has: read and full CRUD.
// The agent can do nothing the UI cannot, for the user it runs as (DMTOOL_USER): in a campaign where that user
// only plays, it sees what a player sees and does what a player may (sessions: read, vote, own log entries).
// Used by the Studio's agent pane, and from a terminal: cd workspace && claude
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  campaignStructure, get, search, plain, readState, update, content, difficulty, encounterLevels, campaignDifficulty, systemOf, COMPENDIUM_KINDS, seriesDates, notify, campaignById, levels, slug, uid,
  createItem, updateItem, deleteItem, campaignRole, worldRole, canWriteWorld, visible, type Combatant, sessionLogs, addSessionLog } from './store.ts';

const USER = process.env.DMTOOL_USER ?? 'michael';
const server = new McpServer({ name: 'dmtool', version: '0.2.0' });
const ok = (data: unknown) => ({ content: [{ type: 'text' as const, text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] });
const CID = z.string().optional().describe('campaign id, e.g. camp:wiederkehr. Defaults to the active campaign named in the prompt context');
const ACTIVE = process.env.DMTOOL_CAMPAIGN;

// ---------- access: same rules as the HTTP API ----------
class Denied extends Error {}
const roleIn = (c: any) => campaignRole(USER, c);
/** a campaign the user is part of (DM or player); never someone else's */
function camp(id?: string) {
  const s = readState();
  const mine = s.campaigns.filter(c => roleIn(c) !== 'none');
  const c = id ? mine.find(x => x.id === id) : mine.find(x => x.id === ACTIVE) ?? mine[0];
  if (!c) throw new Denied(id ? `no access to campaign ${id}` : 'not part of any campaign');
  return c;
}
const dmOf = (id?: string) => { const c = camp(id); if (roleIn(c) !== 'dm') throw new Denied(`only the DM of «${c.name}» may do this; you are a player there`); return c; };
/** the entry as this user may see it, or null */
function see(e: any) {
  if (!e) return null;
  if (e.campaignId) { const r = roleIn(campaignById(e.campaignId)); return r === 'none' ? null : visible(e, r); }
  if (e.kind === 'statblock') return null; // custom stat blocks always belong to a campaign
  return e; // compendium and world wiki
}
function mayEdit(e: { kind: string; campaignId?: string; worldId?: string }) {
  if (e.kind === 'world') { const w = readState().worlds.find(x => x.id === e.worldId); if (!w || !canWriteWorld(worldRole(USER, w))) throw new Denied('only owner and contributors of the world may change its articles'); return; }
  dmOf(e.campaignId);
}
/** wraps a handler so access errors come back as a readable answer instead of a crash */
const guard = <A,>(f: (a: A) => any) => async (a: A) => { try { return await f(a); } catch (err) { if (err instanceof Denied) return ok(`Nicht erlaubt: ${err.message}`); throw err; } };

// ---------- read ----------
server.tool('search', 'Search the compendium (spell, monster, item, rule), world wiki articles (world), campaign documents (doc) and NPCs (npc). Matches German and English names. The compendium exists per rule system: pass system (the campaign\'s ruleset, e.g. "Mausritter") to search only that one.',
  { query: z.string(), kind: z.enum(['spell', 'monster', 'item', 'rule', 'world', 'doc', 'npc', 'statblock']).optional(), system: z.enum(['D&D 2024', 'Mausritter']).optional() },
  async ({ query, kind, system }) => ok(search(query, { kind, system, limit: 40 }).map(see).filter(Boolean).slice(0, 15).map((e: any) => ({ id: e.id, kind: e.kind, name: e.name, sub: e.typeline?.en ?? e.typeline?.de ?? e.description?.de ?? e.role, ...(COMPENDIUM_KINDS.has(e.kind) ? { system: systemOf(e) } : {}) }))));

server.tool('get', 'Full entry by id (e.g. spell:Fireball, monster:GoblinWarrior, world:westmarch/deepwild, doc:arc-01-.../01-plot, npc:dargan-veyrick). Returns markdown source when it is editable.',
  { id: z.string(), lang: z.enum(['de', 'en']).default('de') },
  async ({ id, lang }) => {
    const e = see(get(id));
    if (!e) return ok(`not found: ${id}`);
    const { html, md, ...rest } = e as any;
    return ok({ ...rest, markdown: md?.[lang] ?? md?.de, text: md ? undefined : plain(html?.[lang] ?? html?.de ?? html?.en ?? '') });
  });

server.tool('list_worlds_and_campaigns', 'All worlds (own worlds with wiki and their owner/contributors, or published settings like Faerûn) and their campaigns with DMs and party.', {}, async () => {
  const s = readState();
  // only campaigns I lead or play in, each with my role
  return ok(s.worlds.map(w => ({ ...w, campaigns: s.campaigns.filter(c => c.worldId === w.id && roleIn(c) !== 'none').map(c => ({ ...c, myRole: roleIn(c) })) })));
});

server.tool('campaign_overview', 'One campaign: world, DMs, party, sessions, encounters, docs, NPCs and (if written) the arc/phase structure. For players: party, sessions and the NPCs they may see.', { campaignId: CID }, guard(async ({ campaignId }: any) => {
  const s = readState();
  const c = camp(campaignId);
  const items = content(s).filter(e => e.campaignId === c.id);
  if (roleIn(c) !== 'dm') return ok({
    campaign: { id: c.id, name: c.name, kind: c.kind, status: c.status, pitch: c.pitch, ruleset: c.ruleset, dms: c.dms, party: c.party, myRole: 'player' }, world: s.worlds.find(w => w.id === c.worldId),
    npcs: items.filter(e => e.kind === 'npc').map(e => see(e)).filter(Boolean).map((e: any) => ({ id: e.id, name: e.name.de, role: e.role })),
    sessions: s.sessions.filter(x => x.campaignId === c.id).map(x => ({ id: x.id, title: x.title, status: x.status, date: x.date })),
  });
  return ok({
    campaign: { ...c, myRole: 'dm' }, world: s.worlds.find(w => w.id === c.worldId),
    arcs: c.plot ? campaignStructure.arcs.map((a: any) => ({ id: a.id, title: a.title, phases: a.phases.map((p: any) => ({ id: p.id, title: p.title })) })) : [],
    docs: items.filter(e => e.kind === 'doc').map(e => ({ id: e.id, name: e.name.de, type: e.type, phase: e.phase })),
    npcs: items.filter(e => e.kind === 'npc').map(e => ({ id: e.id, name: e.name.de, role: e.role, phase: e.phase })),
    encounters: s.encounters.filter(e => e.campaignId === c.id).map(e => ({ id: e.id, title: e.title, phase: e.phase, doc: e.doc })),
    sessions: s.sessions.filter(x => x.campaignId === c.id).map(x => ({ id: x.id, title: x.title, status: x.status, date: x.date, openTasks: x.tasks.filter(t => !t.done).length })),
  });
}));

// ---------- CRUD on content: NPCs, campaign articles (category + parent), world articles ----------
server.tool('create_item', 'Create an NPC (kind npc), a campaign article (kind doc: category is a world-builder article category (general, geography, settlement, building, country, person, organisation, species, culture, religion, deity, myth, tradition, language, title, profession, military, formation, conflict, item, material, vehicle, technology, spell, natural-law, condition, document, prose, plot, session-report) or «scene»; plot, general for notes, settlement/building for places; parent is the id of the parent article, a scene\'s parent is its plot; next lists the possible following scenes as {to, when}) a world article (kind world, needs worldId) or a custom stat block (kind statblock, fields in sb: size, type, alignment, ac, hp, hpFormula, speed, abilities{str,dex,con,int,wis,cha}, saves[], skills, resistances, immunities, senses, languages, cr, traits/actions/bonus/reactions/legendary as markdown). body is markdown. Only with the DM\'s consent; fill only what was decided.',
  { kind: z.enum(['npc', 'doc', 'world', 'statblock']), name: z.string(), body: z.string().optional(), campaignId: CID, worldId: z.string().optional(), type: z.string().optional(), phase: z.string().optional(),
    role: z.string().optional(), location: z.string().optional(), motivation: z.string().optional(), background: z.string().optional(), secret: z.string().optional(), relations: z.string().optional(),
    statblock: z.string().optional().describe('monster id (monster:GoblinBoss) or custom stat block id (statblock:…)'), sb: z.record(z.string(), z.any()).optional(), category: z.string().optional(), parent: z.string().optional(), next: z.array(z.object({ to: z.string(), when: z.string().optional() })).optional() },
  guard(async (a: any) => { const b = { ...a, campaignId: a.kind === 'world' ? undefined : camp(a.campaignId).id }; mayEdit(b); return ok(createItem(b, USER)); }));

server.tool('update_item', 'Change an NPC, campaign article or world article (imported or own). Pass only the fields to change (e.g. category, parent, next for the transitions of a scene, order for the position among sibling articles); body replaces the markdown text.',
  { id: z.string(), name: z.string().optional(), body: z.string().optional(), fields: z.record(z.string(), z.any()).optional() },
  guard(async ({ id, name, body, fields }: any) => { const e = get(id); if (!e) return ok(`not found: ${id}`); mayEdit(e as any); return ok(updateItem(id, { name, body, ...(fields ?? {}) }, USER)); }));

server.tool('delete_item', 'Delete an NPC, document or world article. Only when the DM explicitly asks for it.', { id: z.string() },
  guard(async ({ id }: any) => { const e = get(id); if (!e) return ok(`not found: ${id}`); mayEdit(e as any); return ok(deleteItem(id, USER)); }));

// ---------- encounters ----------
server.tool('encounter_difficulty', 'Difficulty in the campaign\'s rule system. D&D 2024: DMG budget (XP budget per character: Low/Moderate/High, monster XP summed without multiplier). Mausritter: the tool\'s rule of thumb (rounds the party needs vs rounds the enemies need; warband-size creatures). Of a set of monsters or custom stat blocks (statblock:…) against the campaign\'s active characters (or given levels).',
  { campaignId: CID, monsters: z.array(z.object({ id: z.string(), count: z.number().default(1) })), levels: z.array(z.number()).optional() },
  guard(async ({ campaignId, monsters, levels: lv }: any) => {
    dmOf(campaignId);
    const combatants = monsters.flatMap(m => Array.from({ length: m.count }, () => ({ name: m.id, statblock: m.id.includes(':') ? m.id : 'monster:' + m.id, side: 'enemy' as const })));
    const c = camp(campaignId);
    return ok(lv ? difficulty({ combatants }, lv, c.ruleset) : campaignDifficulty({ combatants }, c));
  }));

server.tool('create_encounter', 'Save an encounter in a campaign. Unique foes reference a base stat block (e.g. "Einauge" with monster:GoblinBoss).',
  { campaignId: CID, title: z.string(), phase: z.string().optional(), doc: z.string().optional().describe('the plot or scene document (doc:…) this encounter belongs to'), participants: z.array(z.string()).optional().describe('character ids (char:…) or user:<id> taking part; default: all active player characters'), combatants: z.array(z.object({ name: z.string(), statblock: z.string().nullable(), side: z.enum(['enemy', 'ally']).default('enemy'), loot: z.array(z.string()).optional(), note: z.string().optional() })) },
  guard(async ({ campaignId, title, phase, doc, participants, combatants }: any) => {
    const c = dmOf(campaignId);
    const enc = { id: uid('enc'), campaignId: c.id, title, phase, ...(doc ? { doc } : {}), participants, combatants: combatants.map((x: any) => ({ ...x, loot: (x.loot ?? []).map((t: string) => ({ text: t, ref: null })) })) as Combatant[] };
    update(st => { st.encounters.unshift(enc); });
    return ok({ ...enc, difficulty: campaignDifficulty(enc, c) });
  }));

// ---------- sessions ----------
server.tool('list_sessions', 'Sessions of a campaign with status, date poll, logs (DM and player entries) and, for the DM, plan and prep tasks.', { campaignId: CID }, guard(async ({ campaignId }: any) => {
  const s = readState();
  const c = camp(campaignId);
  const dm = roleIn(c) === 'dm';
  // players: no plan, notes or tasks; DM logs only once the session was played (same as the web app)
  const sessions = s.sessions.filter(x => x.campaignId === c.id).map(x => ({ ...x, logs: sessionLogs(x.id, s) })).map(x => (dm ? x : { ...x, plan: undefined, notes: undefined, path: undefined, current: undefined, scenes: undefined, tasks: [], logs: x.logs.filter(l => l.kind === 'player' || x.status === 'played') }));
  return ok({ myRole: dm ? 'dm' : 'player', sessions, nextSeriesDates: c.series ? seriesDates(c.series, 6) : [] });
}));
const sessionOf = (id: string) => { const x = readState().sessions.find(y => y.id === id); if (!x) throw new Denied(`not found: ${id}`); camp(x.campaignId); return x; };

server.tool('update_session', 'Set plan or live notes of a session (markdown), or add prep tasks.',
  { id: z.string(), plan: z.string().optional(), notes: z.string().optional(), addTasks: z.array(z.string()).optional() },
  guard(async ({ id, plan, notes, addTasks }: any) => {
    dmOf(sessionOf(id).campaignId);
    const s = update(st => {
      const x = st.sessions.find(y => y.id === id);
      if (!x) return;
      if (plan !== undefined) x.plan = plan;
      if (notes !== undefined) x.notes = notes;
      for (const t of addTasks ?? []) x.tasks.push({ id: uid('task'), text: t, done: false });
    });
    return ok(s.sessions.find(x => x.id === id) ?? `not found: ${id}`);
  }));

server.tool('add_session_log', 'Add a log entry (stored as a campaign article of category «log» tied to the session) to a session under the user\'s own name, at any time: for the DM what actually happened at the table, for a player their own entry (diary of their character, summary, notes). Only with the user\'s consent to the text.',
  { sessionId: z.string(), text: z.string() },
  guard(async ({ sessionId, text }: any) => {
    const c = camp(sessionOf(sessionId).campaignId);
    // review #84: the log is an article of category «log» tied to the session
    return ok(addSessionLog(sessionId, USER, roleIn(c) === 'dm' ? 'dm' : 'player', text));
  }));

server.tool('vote_session_date', 'Answer a date poll for the user: yes, maybe or no for one proposed date (YYYY-MM-DDTHH:MM), or propose a new date. Only with the user\'s consent.',
  { sessionId: z.string(), date: z.string(), vote: z.enum(['yes', 'maybe', 'no', 'propose']) },
  guard(async ({ sessionId, date, vote }: any) => {
    const x = sessionOf(sessionId);
    if (x.status !== 'polling') return ok('Für diese Session läuft keine Terminumfrage.');
    const s = update(st => {
      const sess = st.sessions.find(y => y.id === sessionId)!;
      let opt = sess.options.find(o => o.date === date);
      if (!opt) { if (vote !== 'propose') return; opt = { date, votes: {}, proposedBy: USER } as any; sess.options.push(opt!); }
      opt!.votes[USER] = vote === 'propose' ? 'yes' : vote;
    });
    if (vote === 'propose') notify(`${USER} schlägt ${date.replace('T', ' ')} vor`, x.campaignId, { sessionId: x.id });
    return ok(s.sessions.find(y => y.id === sessionId)!.options);
  }));

server.tool('my_characters', 'The user\'s own characters (all systems) with the campaign each plays in.', {}, async () => {
  const s = readState();
  return ok((s.characters ?? []).filter((ch: any) => ch.owner === USER && !ch.npcId).map((ch: any) => ({ id: ch.id, name: ch.name, system: ch.system, species: ch.species, classes: ch.classes, status: ch.status, campaign: s.campaigns.find(c => c.id === ch.campaignId)?.name })));
});

server.tool('propose_session_dates', 'Start a date poll for a new session of a campaign. Dates as YYYY-MM-DDTHH:MM. Players get notified.',
  { campaignId: CID, title: z.string(), dates: z.array(z.string()), phase: z.string().optional() },
  guard(async ({ campaignId, title, dates, phase }: any) => {
    const c = dmOf(campaignId);
    const sess = { id: uid('sess'), campaignId: c.id, title, phase, status: 'polling' as const, options: dates.map((date: string) => ({ date, votes: {} })), encounters: [], logs: [], tasks: [], plan: '' };
    update(st => { st.sessions.push(sess); });
    notify(`Terminumfrage für «${title}» gestartet: ${dates.length} Vorschläge`, c.id, { sessionId: sess.id });
    return ok(sess);
  }));

// ---------- worlds & campaigns ----------
server.tool('create_world', 'Create a world. kind "own" for a world people write, "published" for an official setting (e.g. Faerûn). Only with the DM\'s consent.',
  { name: z.string(), kind: z.enum(['own', 'published']), setting: z.string().optional(), description: z.string().optional(), contributors: z.array(z.string()).default([]) },
  async ({ name, kind, setting, description, contributors }) => {
    const w = { id: 'w:' + slug(name), name, kind, setting, description: description ?? '', notes: '', owner: USER, contributors, hue: Math.floor(Math.random() * 360), created: new Date().toISOString().slice(0, 10) };
    update(s => { s.worlds.push(w); });
    return ok(w);
  });

server.tool('create_campaign', 'Create a campaign or one-shot in a world, with its own party. The creator becomes DM. Only with the DM\'s consent.',
  { name: z.string(), worldId: z.string().optional().describe('omit for a campaign without a world'), kind: z.enum(['campaign', 'oneshot']).default('campaign'), pitch: z.string().optional(), startLevel: z.number().default(1), ruleset: z.enum(['D&D 2024', 'Mausritter']).default('D&D 2024').describe('rule system'), players: z.array(z.string()).default([]).describe('user ids'), partyName: z.string().optional() },
  async a => {
    const c = { id: 'camp:' + slug(a.name), ...(a.worldId ? { worldId: a.worldId } : {}), name: a.name, kind: a.kind, status: 'planning' as const, plot: false, pitch: a.pitch ?? '', ruleset: a.ruleset, startLevel: a.startLevel, hue: Math.floor(Math.random() * 360), created: new Date().toISOString().slice(0, 10),
      dms: [USER], party: { name: a.partyName ?? 'Neue Gruppe', players: a.players.map(user => ({ user, character: '', cls: '', level: a.startLevel, invited: true })) } };
    update(s => { s.campaigns.push(c); });
    return ok(c);
  });

await server.connect(new StdioServerTransport());
