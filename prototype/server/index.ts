// Web API for both prototypes (Studio = agent app, Web = group app). Run: npm run server (port 5174, vite proxies /api)
// Login is mocked: the client sends x-user. Roles come from the campaign (dm/player) and the world (owner/contributor).
import express from 'express';
import { bookImage, bookList, bookLocate, bookPage, bookSearch } from './books.ts';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {
  ROOT, WORKSPACE, campaignStructure, compendium, get, visible, index, search, readState, update, content, worldArticles,
  difficulty, encounterLevels, encounterPool, campaignDifficulty, systemOf, mausRules, MAUSRITTER, COMPENDIUM_KINDS, seriesDates, xpBudget, notify, campaignById, levels, slug, uid, campaignRole, worldRole, worldVisibility, canWriteWorld, worldCampaignMembers,
  createItem, updateItem, deleteItem, restoreItem, sessionLogs, addSessionLog,
  type Encounter, type Session, type Vote, type World, type Campaign,
} from './store.ts';

const app = express();
app.use(express.json({ limit: '10mb' })); // title images arrive as data URLs
type Req = express.Request;
const user = (req: Req) => req.header('x-user') || 'michael';
const cid = (req: Req) => campaignById(req.header('x-campaign') || undefined).id;
const role = (req: Req) => campaignRole(user(req), campaignById(cid(req)));
const deny = (res: express.Response, why = 'not allowed') => res.status(403).json({ error: why });
const today = () => new Date().toISOString().slice(0, 10);

// ---------- who am I ----------
app.get('/api/me', (req, res) => {
  const s = readState();
  const u = user(req);
  res.json({
    user: s.users.find(x => x.id === u), users: s.users,
    campaigns: s.campaigns.map(c => ({ ...c, myRole: campaignRole(u, c), world: s.worlds.find(w => w.id === c.worldId) })).filter(c => c.myRole !== 'none'),
    worlds: s.worlds.map(w => ({ ...w, visibility: worldVisibility(w), myRole: worldRole(u, w, s), viaCampaigns: worldCampaignMembers(w, s), campaigns: s.campaigns.filter(c => c.worldId === w.id).map(c => ({ id: c.id, name: c.name, kind: c.kind, status: c.status, hue: c.hue, myRole: campaignRole(u, c) })), articles: worldArticles(s).filter(a => a.worldId === w.id).length }))
      // review #98: private worlds only for members
      .filter(w => w.myRole !== 'none' || w.visibility === 'public'),
  });
});

/** review #100: notifications of all my campaigns, newest first (prototype: no per-user read state on the server) */
app.get('/api/notifications', (req, res) => {
  const s = readState();
  const u = user(req);
  const mine = new Map(s.campaigns.filter(c => campaignRole(u, c) !== 'none').map(c => [c.id, c.name]));
  // review #113: older notifications have no target yet; find the session by the «title» in the text
  const sessionOfText = (n: any) => n.sessionId ?? s.sessions.find(x => x.campaignId === n.campaignId && n.text.includes(`«${x.title}»`))?.id;
  res.json(s.notifications.filter(n => !n.campaignId || mine.has(n.campaignId)).map(n => ({ ...n, sessionId: sessionOfText(n), campaignName: n.campaignId ? mine.get(n.campaignId) : undefined })).slice(0, 40));
});

/** profile: the display name (prototype; the real login comes from Keycloak) */
app.put('/api/me', (req, res) => {
  update(s => { const u = s.users.find(x => x.id === user(req)); if (u && req.body.name?.trim()) u.name = req.body.name.trim(); });
  res.json({ ok: true });
});

// ---------- reference & lookup ----------
app.get('/api/index', (req, res) => res.json(index(role(req) === 'dm' ? 'dm' : 'player')));
app.get('/api/entity', (req, res) => {
  const e = get(String(req.query.id));
  const v = e && visible(e, role(req) === 'dm' ? 'dm' : 'player');
  if (!v) return res.status(404).json({ error: 'not found' });
  if (v.kind === 'npc' && v.statblock) return res.json({ ...v, statblockEntity: get(v.statblock) });
  res.json(v);
});
app.get('/api/search', (req, res) => res.json(search(String(req.query.q ?? ''), { kind: req.query.kind as string, system: req.query.system as string | undefined, role: role(req) === 'dm' ? 'dm' : 'player', limit: 40 })
  .map(e => ({ id: e.id, kind: e.kind, name: e.name, sub: e.typeline ?? e.description, meta: e.meta, ...(COMPENDIUM_KINDS.has(e.kind) ? { system: systemOf(e) } : {}) }))));
/** the compendium of one rule system (default: the active campaign's) */
app.get('/api/compendium', (req, res) => {
  const kind = String(req.query.kind ?? 'spell');
  const system = String(req.query.system || campaignById(cid(req)).ruleset);
  res.json(compendium.filter(e => e.kind === kind && systemOf(e) === system).map(e => ({ id: e.id, kind, name: e.name, sub: e.typeline, meta: e.meta, system })));
});
// review #135: the rule books to browse
app.get('/api/books', (_req, res) => res.json(bookList()));
app.get('/api/books/search', (req, res) => res.json(bookSearch(String(req.query.q ?? ''), req.query.lang as string | undefined)));
app.get('/api/books/locate', (req, res) => res.json(bookLocate(String(req.query.id ?? ''))));
app.get('/api/books/:book/:lang/images/:file', (req, res) => {
  const f = bookImage(req.params.book, req.params.lang, req.params.file);
  if (!f) return res.status(404).end();
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(f);
});
app.get('/api/books/:book/:chapter', (req, res) => {
  const p = bookPage(req.params.book, req.params.chapter, { lang: req.query.lang as string | undefined, page: req.query.page !== undefined ? Number(req.query.page) : undefined, anchor: req.query.anchor as string | undefined });
  p ? res.json(p) : res.status(404).json({ error: 'not found' });
});
app.get('/api/world', (req, res) => {
  const wid = String(req.query.worldId ?? 'w:elarion');
  res.json(worldArticles().filter(a => a.worldId === wid).map(({ html, md, ...rest }) => rest));
});
app.get('/api/xp-budget', (_req, res) => res.json(xpBudget));

// ---------- items: NPCs, campaign docs (scenes, quests, places, notes), world articles. Full CRUD. ----------
function canEdit(req: Req, e: { kind: string; campaignId?: string; worldId?: string; category?: string; author?: string }) {
  const s = readState();
  // review #84: a session log belongs to its author, players included
  if (e.kind === 'doc' && e.category === 'log') return e.author === user(req);
  if (e.kind === 'world') return canWriteWorld(worldRole(user(req), s.worlds.find(w => w.id === e.worldId), s));
  return campaignRole(user(req), campaignById(e.campaignId ?? cid(req), s)) === 'dm';
}
app.get('/api/items', (req, res) => {
  const { kind, campaignId, worldId, phase } = req.query as Record<string, string>;
  const r = role(req) === 'dm' ? 'dm' : 'player';
  res.json(content()
    .filter(e => (!kind || e.kind === kind) && (!campaignId || e.campaignId === campaignId) && (!worldId || e.worldId === worldId) && (!phase || e.phase === phase))
    .map(e => visible(e, r)).filter(Boolean)
    .map(e => { const { html, ...rest } = e!; return rest; }));
});
app.post('/api/items', (req, res) => {
  const b = req.body;
  if (b.kind !== 'world' && !b.campaignId) b.campaignId = cid(req);
  if (!canEdit(req, b)) return deny(res);
  res.json(createItem(b, user(req)));
});
app.put('/api/items', (req, res) => {
  const { id, ...patch } = req.body;
  const e = get(id);
  if (!e) return res.status(404).json({ error: 'not found' });
  if (!canEdit(req, e as any)) return deny(res);
  res.json(updateItem(id, patch, user(req)));
});
app.delete('/api/items', (req, res) => {
  const e = get(String(req.query.id));
  if (!e) return res.status(404).json({ error: 'not found' });
  if (!canEdit(req, e as any)) return deny(res);
  res.json(deleteItem(e.id, user(req)));
});
app.post('/api/items/restore', (req, res) => res.json(restoreItem(req.body.id, req.body.snapshot)));

// ---------- worlds ----------
app.post('/api/worlds', (req, res) => {
  const b = req.body;
  const w: World = { id: 'w:' + slug(b.name), name: b.name, kind: b.kind === 'published' ? 'published' : 'own', setting: b.setting, systems: b.systems, image: b.image, description: b.description ?? '', notes: '', owner: user(req), contributors: b.contributors ?? [], hue: Number(b.hue ?? 200), created: today() };
  update(s => { if (!s.worlds.some(x => x.id === w.id)) s.worlds.push(w); });
  res.json(w);
});
app.put('/api/worlds', (req, res) => {
  const s = readState();
  const w = s.worlds.find(x => x.id === req.body.id);
  const r = worldRole(user(req), w);
  if (!canWriteWorld(r)) return deny(res);
  const patch = { ...req.body };
  if (r !== 'owner') { delete patch.contributors; delete patch.owner; delete patch.admins; delete patch.readers; delete patch.visibility; } // only owners/admins manage members and visibility
  update(st => { const i = st.worlds.findIndex(x => x.id === patch.id); st.worlds[i] = { ...st.worlds[i], ...patch }; });
  res.json(patch);
});
app.delete('/api/worlds', (req, res) => {
  const s = readState();
  const w = s.worlds.find(x => x.id === req.query.id);
  if (worldRole(user(req), w) !== 'owner') return deny(res, 'only the owner can delete a world');
  if (s.campaigns.some(c => c.worldId === w!.id)) return deny(res, 'world still has campaigns');
  update(st => { st.worlds = st.worlds.filter(x => x.id !== w!.id); });
  res.json({ id: w!.id, snapshot: w });
});

// ---------- campaigns ----------
app.post('/api/campaigns', (req, res) => {
  const b = req.body;
  let worldId = b.worldId;
  if (b.newWorld) {
    const w: World = { id: 'w:' + slug(b.newWorld.name), name: b.newWorld.name, kind: b.newWorld.kind, setting: b.newWorld.setting, systems: b.newWorld.systems, image: b.newWorld.image, description: b.newWorld.description ?? '', owner: user(req), contributors: [], hue: Number(b.newWorld.hue ?? b.hue ?? 200), created: today() };
    update(s => { if (!s.worlds.some(x => x.id === w.id)) s.worlds.push(w); });
    worldId = w.id;
  }
  const s0 = readState();
  const userFor = (name: string) => s0.users.find(u => u.name.toLowerCase() === name.trim().toLowerCase())?.id ?? slug(name);
  const c: Campaign = {
    id: 'camp:' + slug(b.name) + '-' + Date.now().toString(36).slice(-3), worldId, name: b.name, kind: b.kind ?? 'campaign', status: 'planning', plot: false,
    pitch: b.pitch ?? '', ruleset: b.ruleset ?? 'D&D 2024', startLevel: Number(b.startLevel ?? 1), hue: Number(b.hue ?? 200), image: b.image, created: today(), dms: [user(req)],
    party: { name: b.partyName || 'Neue Gruppe', players: (b.players ?? []).filter((p: string) => p.trim()).map((name: string) => ({ user: userFor(name), character: '', cls: '', level: Number(b.startLevel ?? 1), invited: true })) },
    series: b.series ?? undefined,
  };
  update(s => {
    for (const p of c.party.players) if (!s.users.some(u => u.id === p.user)) s.users.push({ id: p.user, name: p.user[0].toUpperCase() + p.user.slice(1) });
    s.campaigns.push(c);
  });
  if (c.party.players.length) notify(`Einladung zu «${c.name}» an ${c.party.players.map(p => p.user).join(', ')} gesendet`, c.id, { page: 'members' });
  res.json(c);
});
app.put('/api/campaigns', (req, res) => {
  const c = campaignById(req.body.id);
  if (campaignRole(user(req), c) !== 'dm') return deny(res);
  update(s => {
    const i = s.campaigns.findIndex(x => x.id === c.id);
    s.campaigns[i] = { ...s.campaigns[i], ...req.body };
    if (!s.campaigns[i].worldId) delete s.campaigns[i].worldId; // review #115: without a world
  });
  res.json(req.body);
});
app.delete('/api/campaigns', (req, res) => {
  const s = readState();
  const c = s.campaigns.find(x => x.id === req.query.id);
  if (!c || campaignRole(user(req), c) !== 'dm') return deny(res);
  update(st => { st.campaigns = st.campaigns.filter(x => x.id !== c.id); });
  res.json({ id: c.id, snapshot: c });
});
app.post('/api/campaigns/restore', (req, res) => { update(s => { s.campaigns.push(req.body.snapshot); }); res.json(req.body.snapshot); });
/** a player edits their own character */
app.put('/api/party/me', (req, res) => {
  const c = campaignById(cid(req));
  const u = user(req);
  if (campaignRole(u, c) !== 'player') return deny(res);
  update(s => { const p = s.campaigns.find(x => x.id === c.id)!.party.players.find(p => p.user === u)!; Object.assign(p, { character: req.body.character, cls: req.body.cls, level: Number(req.body.level ?? p.level), invited: false }); });
  res.json(campaignById(c.id).party);
});

/** plot structure of the active campaign (DM only) */
app.get('/api/campaign', (req, res) => {
  const s = readState();
  const c = campaignById(cid(req), s);
  const w = s.worlds.find(x => x.id === c.worldId);
  const items = content(s).filter(e => e.campaignId === c.id);
  const encounters = s.encounters.filter(e => e.campaignId === c.id).map(e => ({ id: e.id, title: e.title, phase: e.phase, doc: e.doc, count: e.combatants.length }));
  if (role(req) !== 'dm') return res.json({ meta: c, world: w, campaign: { title: c.name, docs: [], arcs: [] }, docs: [], npcs: [], encounters: [] });
  res.json({
    meta: c, world: w, campaign: c.plot ? campaignStructure : { title: c.name, docs: [], arcs: [] },
    docs: items.filter(e => e.kind === 'doc').map(({ html, md, ...d }) => d),
    npcs: items.filter(e => e.kind === 'npc').map(({ html, md, ...n }) => n),
    encounters,
  });
});

// ---------- members of campaigns and worlds ----------
function ensureUser(s: any, nameOrId: string) {
  const key = nameOrId.trim();
  const found = s.users.find((u: any) => u.id === key.toLowerCase() || u.name.toLowerCase() === key.toLowerCase() || `${u.id}@example.org` === key.toLowerCase());
  if (found) return found.id;
  const id = slug(key.split('@')[0]);
  s.users.push({ id, name: key.split('@')[0].replace(/^./, (c: string) => c.toUpperCase()) });
  return id;
}
/** campaign members: invite, change role (player ↔ co-DM), remove. DM only; the last DM cannot leave. */
app.put('/api/campaigns/members', (req, res) => {
  const c = campaignById(req.body.campaignId ?? cid(req));
  if (campaignRole(user(req), c) !== 'dm') return deny(res);
  const { action, member, role: newRole } = req.body as { action: 'invite' | 'role' | 'remove'; member: string; role?: 'dm' | 'player' };
  let err = '';
  update(s => {
    const camp = s.campaigns.find(x => x.id === c.id)!;
    const id = action === 'invite' ? ensureUser(s, member) : member;
    const isDm = camp.dms.includes(id), player = camp.party.players.find(p => p.user === id);
    if (action === 'invite') {
      if (isDm || player) { err = 'already a member'; return; }
      if (newRole === 'dm') camp.dms.push(id); else camp.party.players.push({ user: id, character: '', cls: '', level: camp.startLevel, invited: true });
    } else if (action === 'remove') {
      if (isDm && camp.dms.length === 1) { err = 'the last DM cannot be removed'; return; }
      camp.dms = camp.dms.filter(x => x !== id); camp.party.players = camp.party.players.filter(p => p.user !== id);
    } else if (action === 'role') {
      if (newRole === 'dm' && player) { camp.party.players = camp.party.players.filter(p => p.user !== id); camp.dms.push(id); }
      if (newRole === 'player' && isDm) { if (camp.dms.length === 1) { err = 'the last DM cannot be removed'; return; } camp.dms = camp.dms.filter(x => x !== id); camp.party.players.push({ user: id, character: '', cls: '', level: camp.startLevel }); }
    }
  });
  if (err) return res.status(400).json({ error: err });
  if (action === 'invite') notify(`${member} zu «${c.name}» eingeladen`, c.id, { page: 'members' });
  res.json(campaignById(c.id));
});
/** world members (reviews #98, #99): owners/admins invite with a role (admin, contributor, reader), change roles, remove
 *  members and set the visibility. The creator stays owner and cannot be removed. */
app.put('/api/worlds/members', (req, res) => {
  const s0 = readState();
  const w = s0.worlds.find(x => x.id === req.body.worldId);
  if (worldRole(user(req), w, s0) !== 'owner') return deny(res, 'only owners and admins manage members');
  const { action, member, role, visibility } = req.body as { action: 'invite' | 'remove' | 'role' | 'visibility'; member: string; role?: 'admin' | 'contributor' | 'reader'; visibility?: 'public' | 'private' };
  if (member === w!.owner && action !== 'visibility') return deny(res, 'the owner keeps the world');
  update(s => {
    const world = s.worlds.find(x => x.id === w!.id)!;
    if (action === 'visibility') { world.visibility = visibility === 'public' ? 'public' : 'private'; return; }
    const id = action === 'invite' ? ensureUser(s, member) : member;
    world.admins = (world.admins ?? []).filter(x => x !== id);
    world.contributors = world.contributors.filter(x => x !== id);
    world.readers = (world.readers ?? []).filter(x => x !== id);
    if (action === 'remove') return;
    const r = role ?? 'contributor';
    (r === 'admin' ? world.admins : r === 'reader' ? world.readers : world.contributors).push(id);
  });
  res.json(readState().worlds.find(x => x.id === w!.id));
});

// ---------- characters: owned by a user, assigned to a campaign; several per player; NPCs can have one too ----------
const RULES_FILE = path.join(ROOT, 'data/rules.json');
app.get('/api/rules', (req, res) => {
  if (req.query.system === MAUSRITTER) return mausRules ? res.json(mausRules) : res.status(404).json({ error: 'run npm run import:mausritter' });
  return fs.existsSync(RULES_FILE) ? res.sendFile(RULES_FILE) : res.status(404).json({ error: 'run npm run import:rules' });
});
function charAccess(u: string, ch: any, s = readState()): 'edit' | 'view' | null {
  if (ch.owner === u || ch.createdBy === u && !ch.campaignId) return 'edit';
  const c = ch.campaignId && s.campaigns.find(x => x.id === ch.campaignId);
  if (c && campaignRole(u, c) === 'dm') return 'edit';
  if (c && campaignRole(u, c) === 'player' && !ch.npcId) return 'view';
  return null;
}
app.get('/api/characters', (req, res) => {
  const s = readState();
  const u = user(req);
  const { campaignId, npcId, mine } = req.query as Record<string, string>;
  res.json((s.characters ?? [])
    .filter(ch => (!campaignId || ch.campaignId === campaignId) && (!npcId || ch.npcId === npcId) && (!mine || (ch.owner === u && !ch.npcId)))
    .map(ch => {
      const c = ch.campaignId ? s.campaigns.find(x => x.id === ch.campaignId) : undefined;
      return { ...ch, access: charAccess(u, ch, s), campaignName: c?.name, createdByName: ch.createdBy !== ch.owner ? (s.users.find(x => x.id === ch.createdBy)?.name ?? ch.createdBy) : undefined };
    })
    .filter(ch => ch.access));
});
app.get('/api/characters/one', (req, res) => {
  const s = readState();
  const ch = (s.characters ?? []).find(x => x.id === req.query.id);
  const access = ch && charAccess(user(req), ch, s);
  if (!access) return res.status(404).json({ error: 'not found' });
  res.json({ ...ch, access, campaignName: s.campaigns.find(x => x.id === ch!.campaignId)?.name });
});
app.post('/api/characters', (req, res) => {
  const s = readState();
  const u = user(req);
  const { access, history, ...b } = req.body;
  const now = new Date().toISOString();
  // reviews #52–#54: a character belongs to its owner and is built for a rule system; a campaign is optional.
  // Inside a campaign the campaign's ruleset is the system, and its DM may create characters for players or NPCs.
  let owner: string | null = u, campaignId: string | undefined, system = b.system ?? 'D&D 2024';
  if (b.campaignId) {
    const camp = s.campaigns.find(x => x.id === b.campaignId);
    const role = camp ? campaignRole(u, camp) : 'none';
    if (!camp || role === 'none') return res.status(400).json({ error: 'not a member of this campaign' });
    if (b.system && b.system !== camp.ruleset) return res.status(400).json({ error: 'system does not match the campaign' });
    system = camp.ruleset;
    campaignId = camp.id;
    // review #71: the DM can create a character that belongs to nobody yet (owner null): it belongs to the campaign
    if (b.owner === null) {
      if (role !== 'dm' || b.npcId) return deny(res);
      owner = null;
    } else if (b.owner && b.owner !== u) {
      if (role !== 'dm') return deny(res);
      if (campaignRole(b.owner, camp) !== 'player') return res.status(400).json({ error: 'owner is not a player of this campaign' });
      owner = b.owner;
    }
    if (b.npcId && role !== 'dm') return deny(res);
    if (role === 'player' && !b.npcId) { /* a player creates their own character right in the campaign */ }
  }
  const ch = { classes: [], ...b, id: uid('char'), owner, createdBy: u, campaignId, system, history: [], status: b.status ?? 'draft', created: now, updated: now };
  update(st => { (st.characters ??= []).push(ch); });
  res.json(ch);
});
app.put('/api/characters', (req, res) => {
  const s = readState();
  const ch = (s.characters ?? []).find(x => x.id === req.body.id);
  if (!ch || charAccess(user(req), ch, s) !== 'edit') return deny(res);
  // assignment, system and ownership go through their own rules, not through a plain edit
  const { access, campaignId, system, history, owner, createdBy, campaignName, createdByName, ...patch } = req.body;
  update(st => { const i = st.characters!.findIndex(x => x.id === ch.id); st.characters![i] = { ...st.characters![i], ...patch, updated: new Date().toISOString() }; });
  res.json(readState().characters!.find(x => x.id === ch.id));
});
app.delete('/api/characters', (req, res) => {
  const s = readState();
  const ch = (s.characters ?? []).find(x => x.id === req.query.id);
  if (!ch || charAccess(user(req), ch, s) !== 'edit') return deny(res);
  update(st => { st.characters = st.characters!.filter(x => x.id !== ch.id); });
  res.json({ id: ch.id, snapshot: ch });
});
/** characters that can be assigned to a campaign for a player: the player sees all own characters of the campaign's system,
 *  the DM sees the player's characters that are not playing anywhere (review #53) */
app.get('/api/characters/assignable', (req, res) => {
  const s = readState();
  const u = user(req);
  const { campaignId, owner } = req.query as Record<string, string>;
  const c = s.campaigns.find(x => x.id === campaignId);
  if (!c) return res.status(404).json({ error: 'not found' });
  const role = campaignRole(u, c);
  const forSelf = owner === u && role === 'player';
  if (!forSelf && !(role === 'dm' && campaignRole(owner, c) === 'player')) return deny(res);
  res.json((s.characters ?? [])
    .filter(ch => ch.owner === owner && !ch.npcId && ch.campaignId !== c.id && (ch.system ?? 'D&D 2024') === c.ruleset && (forSelf || !ch.campaignId))
    .map(ch => ({ id: ch.id, name: ch.name, status: ch.status, classes: ch.classes, species: ch.species, campaignId: ch.campaignId, campaignName: s.campaigns.find(x => x.id === ch.campaignId)?.name })));
});
/** assign a character to a campaign (it moves: one campaign at a time) or unassign it with campaignId null */
app.post('/api/characters/assign', (req, res) => {
  const s = readState();
  const u = user(req);
  const { id, campaignId } = req.body;
  const ch = (s.characters ?? []).find(x => x.id === id);
  if (!ch) return res.status(404).json({ error: 'not found' });
  if (ch.npcId) return res.status(400).json({ error: 'npc characters stay with their NPC' });
  if (!ch.owner) return res.status(400).json({ error: 'a character without player belongs to its campaign; assign a player first' });
  const from = ch.campaignId ? s.campaigns.find(x => x.id === ch.campaignId) : undefined;
  if (campaignId) {
    const to = s.campaigns.find(x => x.id === campaignId);
    if (!to) return res.status(404).json({ error: 'not found' });
    if ((ch.system ?? 'D&D 2024') !== to.ruleset) return res.status(400).json({ error: 'different system' });
    if (campaignRole(ch.owner, to) !== 'player') return res.status(400).json({ error: 'owner does not play in this campaign' });
    // the owner moves their own character; the DM of the target only takes characters that play nowhere
    const may = ch.owner === u || (campaignRole(u, to) === 'dm' && !ch.campaignId);
    if (!may) return deny(res);
  } else {
    const may = ch.owner === u || (from && campaignRole(u, from) === 'dm');
    if (!may) return deny(res);
  }
  update(st => {
    const x = st.characters!.find(y => y.id === ch.id)!;
    if (x.campaignId && x.campaignId !== campaignId) x.history = [...(x.history ?? []).filter(h => h !== x.campaignId), x.campaignId].slice(-10);
    x.campaignId = campaignId || undefined;
    if (campaignId && x.status === 'retired') x.status = 'active';
    x.updated = new Date().toISOString();
  });
  res.json(readState().characters!.find(x => x.id === ch.id));
});
/** review #71: the DM of the character's campaign gives it to a player of the campaign, or takes it back (owner null: it belongs to the campaign) */
app.post('/api/characters/owner', (req, res) => {
  const s = readState();
  const u = user(req);
  const { id, owner } = req.body as { id: string; owner: string | null };
  const ch = (s.characters ?? []).find(x => x.id === id);
  if (!ch) return res.status(404).json({ error: 'not found' });
  if (ch.npcId) return res.status(400).json({ error: 'npc characters stay with their NPC' });
  const c = ch.campaignId ? s.campaigns.find(x => x.id === ch.campaignId) : undefined;
  if (!c || campaignRole(u, c) !== 'dm') return deny(res);
  if (owner && campaignRole(owner, c) !== 'player') return res.status(400).json({ error: 'owner is not a player of this campaign' });
  update(st => { const x = st.characters!.find(y => y.id === ch.id)!; x.owner = owner || null; x.updated = new Date().toISOString(); });
  res.json(readState().characters!.find(x => x.id === ch.id));
});
app.post('/api/characters/restore', (req, res) => { update(s => { (s.characters ??= []).push(req.body.snapshot); }); res.json(req.body.snapshot); });

// ---------- party, encounters ----------
app.get('/api/party', (req, res) => res.json(campaignById(cid(req)).party));
app.get('/api/encounters', (req, res) => {
  const s = readState();
  const c = campaignById(cid(req), s);
  if (campaignRole(user(req), c) !== 'dm') return res.json([]);
  res.json(s.encounters.filter(e => e.campaignId === c.id).map(e => ({ ...e, difficulty: campaignDifficulty(e, c, s) })));
});
app.post('/api/encounters', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  const enc: Encounter = { id: uid('enc'), campaignId: cid(req), title: req.body.title ?? 'Neuer Encounter', combatants: req.body.combatants ?? [], phase: req.body.phase, ...(req.body.doc ? { doc: req.body.doc } : {}) };
  update(s => { s.encounters.unshift(enc); });
  res.json(enc);
});
app.put('/api/encounters', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  update(s => { const i = s.encounters.findIndex(e => e.id === req.body.id); if (i >= 0) s.encounters[i] = req.body; });
  res.json(req.body);
});
app.delete('/api/encounters', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  let snapshot: any;
  update(s => { snapshot = s.encounters.find(e => e.id === req.query.id); s.encounters = s.encounters.filter(e => e.id !== req.query.id); });
  res.json({ id: req.query.id, snapshot });
});
app.post('/api/encounters/restore', (req, res) => { update(s => { s.encounters.unshift(req.body.snapshot); }); res.json(req.body.snapshot); });
app.post('/api/difficulty', (req, res) => { const c = campaignById(cid(req)); res.json(req.body.levels ? difficulty(req.body, req.body.levels, c.ruleset) : campaignDifficulty(req.body, c)); });
/** who can take part in an encounter of the active campaign (characters, players without one, NPC sheets) */
app.get('/api/encounters/pool', (req, res) => res.json(encounterPool(campaignById(cid(req)))));

// ---------- sessions ----------
app.get('/api/sessions', (req, res) => {
  const s = readState();
  const c = campaignById(cid(req), s);
  const r = campaignRole(user(req), c);
  // review #84: logs are articles of the session; the list here is built from them
  const sessions = s.sessions.filter(x => x.campaignId === c.id).map(x => ({ ...x, logs: sessionLogs(x.id, s) }))
    .map(x => (r === 'dm' ? x : { ...x, plan: undefined, notes: undefined, path: undefined, current: undefined, scenes: undefined, tasks: [], logs: x.logs.filter(l => l.kind === 'player' || x.status === 'played') }));
  res.json({ sessions, party: c.party, series: c.series, nextSeries: c.series ? seriesDates(c.series, 10) : [], notifications: s.notifications.filter(n => !n.campaignId || n.campaignId === c.id), users: s.users });
});
app.post('/api/sessions', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  const sess: Session = { id: uid('sess'), campaignId: cid(req), title: req.body.title, phase: req.body.phase, date: req.body.date, status: req.body.options?.length ? 'polling' : req.body.date ? 'scheduled' : 'idea', options: (req.body.options ?? []).map((date: string) => ({ date, votes: {} })), encounters: [], logs: [], tasks: [], plan: req.body.plan ?? '' };
  update(s => { s.sessions.push(sess); });
  if (sess.status === 'polling') notify(`Terminumfrage für «${sess.title}» gestartet: ${sess.options.length} Vorschläge`, sess.campaignId, { sessionId: sess.id });
  res.json(sess);
});
app.put('/api/sessions', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  update(s => { const i = s.sessions.findIndex(x => x.id === req.body.id); if (i >= 0) s.sessions[i] = { ...s.sessions[i], ...req.body }; });
  res.json(req.body);
});
app.delete('/api/sessions', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  let snapshot: any;
  update(s => { snapshot = s.sessions.find(x => x.id === req.query.id); s.sessions = s.sessions.filter(x => x.id !== req.query.id); });
  res.json({ id: req.query.id, snapshot });
});
app.post('/api/sessions/restore', (req, res) => { update(s => { s.sessions.push(req.body.snapshot); }); res.json(req.body.snapshot); });
app.post('/api/sessions/vote', (req, res) => {
  const { id, date, vote } = req.body as { id: string; date: string; vote: Vote | 'propose' };
  const u = user(req);
  const target = readState().sessions.find(x => x.id === id);
  if (!target || campaignRole(u, campaignById(target.campaignId)) === 'none') return deny(res);
  const s = update(st => {
    const sess = st.sessions.find(x => x.id === id)!;
    let opt = sess.options.find(o => o.date === date);
    if (!opt) { opt = { date, votes: {}, proposedBy: u }; sess.options.push(opt); }
    opt.votes[u] = vote === 'propose' ? 'yes' : vote;
  });
  const sess = s.sessions.find(x => x.id === id)!;
  if (vote === 'propose') notify(`${u} schlägt ${date.replace('T', ' ')} vor`, sess.campaignId, { sessionId: sess.id });
  res.json(sess);
});
app.post('/api/sessions/schedule', (req, res) => {
  if (role(req) !== 'dm') return deny(res);
  const s = update(st => { const sess = st.sessions.find(x => x.id === req.body.id)!; sess.status = 'scheduled'; sess.date = req.body.date; });
  const sess = s.sessions.find(x => x.id === req.body.id)!;
  notify(`«${sess.title}» ist fix: ${req.body.date.replace('T', ' ')} (an WhatsApp-Gruppe gesendet)`, sess.campaignId, { sessionId: sess.id });
  res.json(sess);
});
// session logs (review #84): articles of category «log» tied to a session. Everyone in the campaign writes their own,
// at any time; edits and deletes only their own. These endpoints are a shortcut for the session views.
const logOf = (id: string) => { const e = get(id); return e && e.kind === 'doc' && e.category === 'log' ? e : undefined; };
app.post('/api/sessions/log', (req, res) => {
  const sess = readState().sessions.find(x => x.id === req.body.sessionId);
  const r = sess ? campaignRole(user(req), campaignById(sess.campaignId)) : 'none';
  if (!sess || r === 'none' || !String(req.body.text ?? '').trim()) return deny(res);
  res.json(addSessionLog(sess.id, user(req), r === 'dm' ? 'dm' : 'player', req.body.text));
});
app.put('/api/sessions/log', (req, res) => {
  const l = logOf(req.body.id);
  if (!l || l.author !== user(req)) return deny(res, 'only the author edits a log entry');
  updateItem(l.id, { body: req.body.text }, user(req));
  res.json({ ok: true });
});
app.delete('/api/sessions/log', (req, res) => {
  const l = logOf(String(req.query.id));
  if (!l || l.author !== user(req)) return deny(res, 'only the author deletes a log entry');
  res.json(deleteItem(l.id, user(req)));
});
app.post('/api/sessions/log/restore', (req, res) => res.json(restoreItem(req.body.snapshot?.item?.id ?? req.body.id, req.body.snapshot)));

// ---------- studio dashboard: everything I lead or write, across campaigns ----------
app.get('/api/studio/overview', (req, res) => {
  const s = readState();
  const u = user(req);
  const lead = s.campaigns.filter(c => campaignRole(u, c) === 'dm');
  res.json({
    lead: lead.map(c => {
      const ss = s.sessions.filter(x => x.campaignId === c.id);
      return { ...c, world: s.worlds.find(w => w.id === c.worldId), sessions: ss.map(x => ({ id: x.id, title: x.title, status: x.status, date: x.date, openTasks: x.tasks.filter(t => !t.done), logs: sessionLogs(x.id, s).length })) };
    }),
    play: s.campaigns.filter(c => campaignRole(u, c) === 'player').map(c => ({ ...c, world: s.worlds.find(w => w.id === c.worldId) })),
    write: s.worlds.filter(w => canWriteWorld(worldRole(u, w, s))).map(w => ({ ...w, myRole: worldRole(u, w), articles: worldArticles(s).filter(a => a.worldId === w.id).length, drafts: worldArticles(s).filter(a => a.worldId === w.id && (a.meta?.status ?? a.status) !== 'canon').length })),
  });
});

// ---------- review comments on the prototype itself ----------
// Stored as JSON for the UI and as Markdown for the agent that implements them (reviews/REVIEWS.md).
const REVIEW_DIR = path.join(ROOT, 'reviews');
const REVIEW_JSON = path.join(REVIEW_DIR, 'reviews.json');
type Review = { id: string; n: number; status: 'open' | 'done' | 'wontfix'; type: string; text: string; author: string; at: string; route: string; surface: string; selector: string; tag: string; label: string; snippet: string; components: string[]; source?: string; viewport: string; theme: string; resolution?: string };
const readReviews = (): Review[] => (fs.existsSync(REVIEW_JSON) ? JSON.parse(fs.readFileSync(REVIEW_JSON, 'utf8')) : []);
function writeReviews(list: Review[]) {
  fs.mkdirSync(REVIEW_DIR, { recursive: true });
  fs.writeFileSync(REVIEW_JSON, JSON.stringify(list, null, 2));
  const TYPE: Record<string, string> = { bug: 'Fehler', change: 'Änderung', idea: 'Idee', question: 'Frage' };
  const block = (r: Review) => [
    `### #${r.n} ${TYPE[r.type] ?? r.type}: ${r.text.split('\n')[0].slice(0, 90)}`,
    '',
    r.text.includes('\n') || r.text.length > 90 ? r.text + '\n' : '',
    `- Seite: \`${r.route}\` (${r.surface === 'studio' ? 'Studio' : 'Web-App'}), ${r.viewport}, ${r.theme}`,
    `- Element: \`${r.selector}\``,
    r.label ? `- Beschriftung: «${r.label}»` : '',
    r.snippet ? `- Text: «${r.snippet}»` : '',
    r.components.length ? `- Komponenten: ${r.components.join(' › ')}` : '',
    r.source ? `- Quelle: \`${r.source}\`` : '',
    `- Von ${r.author}, ${r.at.slice(0, 16).replace('T', ' ')}`,
    r.resolution ? `- Umsetzung: ${r.resolution}` : '',
    '',
  ].filter(x => x !== '').join('\n');
  const open = list.filter(r => r.status === 'open');
  const closed = list.filter(r => r.status !== 'open');
  const md = [
    '# Review-Kommentare zum Prototyp',
    '',
    'Erfasst im Review-Modus des Prototyps. Wird bei jeder Änderung neu geschrieben; Quelle ist `reviews.json`.',
    'Umsetzen: Kommentar lesen, Element über Selektor, Komponente und Quelle finden, ändern, dann den Status auf `done` setzen (mit `resolution`).',
    '',
    `## Offen (${open.length})`, '', ...open.map(block), '',
    `## Erledigt (${closed.length})`, '', ...closed.map(block),
  ].join('\n');
  fs.writeFileSync(path.join(REVIEW_DIR, 'REVIEWS.md'), md + '\n');
}
app.get('/api/reviews', (_req, res) => res.json(readReviews()));
app.post('/api/reviews', (req, res) => {
  const list = readReviews();
  const r: Review = { ...req.body, id: uid('rev'), n: (list.reduce((m, x) => Math.max(m, x.n), 0) + 1), status: 'open', author: user(req), at: new Date().toISOString() };
  list.push(r);
  writeReviews(list);
  res.json(r);
});
app.put('/api/reviews', (req, res) => {
  const list = readReviews();
  const i = list.findIndex(r => r.id === req.body.id);
  if (i < 0) return res.status(404).json({ error: 'not found' });
  list[i] = { ...list[i], ...req.body };
  writeReviews(list);
  res.json(list[i]);
});
app.delete('/api/reviews', (req, res) => {
  const list = readReviews();
  const r = list.find(x => x.id === req.query.id);
  writeReviews(list.filter(x => x.id !== req.query.id));
  res.json({ id: req.query.id, snapshot: r });
});
app.post('/api/reviews/restore', (req, res) => { const list = readReviews(); list.push(req.body.snapshot); list.sort((a, b) => a.n - b.n); writeReviews(list); res.json(req.body.snapshot); });

// ---------- web assistant (mock for a limited model such as Gemini): answers only from what the user may see ----------
app.post('/api/assistant', (req, res) => {
  const q = String(req.body.q ?? '');
  const words = q.replace(/[?.!,]/g, ' ').split(/\s+/).filter(w => w.length > 3);
  const r = role(req) === 'dm' ? 'dm' : 'player';
  const seen = new Set<string>();
  const hits = words.flatMap(w => search(w, { role: r, limit: 3 })).filter(e => e.kind !== 'doc' && !seen.has(e.id) && seen.add(e.id)).slice(0, 4);
  res.json({ answer: hits.length ? 'Dazu habe ich in den freigegebenen Inhalten gefunden:' : 'Dazu finde ich nichts in den freigegebenen Inhalten. Frag deinen Spielleiter.', refs: hits.map(e => ({ id: e.id, kind: e.kind, name: e.name })) });
});

// ---------- studio agents: one adapter per local agent CLI, as in Magpie (Dg.AgentWorkspace, core/sessions/agents.ts) ----------
// Each adapter knows its binary, how to pass the prompt and how to hand over the dmtool MCP server.
// Claude Code streams structured events; Codex and Gemini are run in plain text mode (untested here: CLIs not installed).
const TSX = path.join(ROOT, 'node_modules/.bin/tsx');
const MCP_SCRIPT = path.join(ROOT, 'server/mcp.ts');
const mcpConfig = JSON.stringify({ mcpServers: { dmtool: { command: TSX, args: [MCP_SCRIPT] } } });
type Adapter = { id: string; label: string; binary: string; structured: boolean; models?: string[]; args: (prompt: string, resume?: string, model?: string, player?: boolean) => string[]; prepare?: () => void };
const ADAPTERS: Adapter[] = [
  { id: 'claude', label: 'Claude Code', binary: 'claude', structured: true, models: ['sonnet', 'opus', 'haiku'],
    // a player's agent gets the MCP tools only: the workspace files hold every secret of the campaign
    args: (prompt, resume, model, player) => ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--mcp-config', mcpConfig, '--strict-mcp-config',
      '--allowedTools', player ? 'mcp__dmtool' : 'mcp__dmtool Read Glob Grep', ...(player ? ['--disallowedTools', 'Read Glob Grep Bash Edit Write NotebookEdit WebFetch WebSearch'] : []),
      '--model', model || process.env.AGENT_MODEL || 'sonnet', ...(resume ? ['--resume', resume] : [])] },
  { id: 'codex', label: 'OpenAI Codex', binary: 'codex', structured: false,
    args: prompt => ['exec', '-c', `mcp_servers.dmtool.command=${JSON.stringify(TSX)}`, '-c', `mcp_servers.dmtool.args=${JSON.stringify([MCP_SCRIPT])}`, prompt] },
  { id: 'gemini', label: 'Gemini CLI', binary: 'gemini', structured: false,
    // like Magpie: Gemini reads MCP servers from .gemini/settings.json in the working directory
    prepare: () => { fs.mkdirSync(path.join(WORKSPACE, '.gemini'), { recursive: true }); fs.writeFileSync(path.join(WORKSPACE, '.gemini/settings.json'), JSON.stringify({ mcpServers: { dmtool: { command: TSX, args: [MCP_SCRIPT] } } }, null, 2)); },
    args: prompt => ['-p', prompt] },
];
const which = (bin: string) => (process.env.PATH ?? '').split(':').some(d => d && fs.existsSync(path.join(d, bin)));
/** an empty working folder per player, outside the workspace, with a short brief instead of the DM's CLAUDE.md */
function playerSandbox(u: string) {
  const dir = path.join(ROOT, '.agents', 'player-' + u.replace(/[^a-z0-9_-]/gi, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `# DM Tool, als Spieler\n\nDu hilfst ${u}, der in dieser Kampagne mitspielt. Du arbeitest nur über die MCP-Werkzeuge von dmtool und siehst dort, was Spieler sehen dürfen: Gruppe, Sessions, Logs, freigegebene NSCs, Welt-Wiki und Kompendium. Geheimnisse der Spielleitung, Pläne und Encounter siehst du nicht, versuch auch nicht, sie herauszufinden.\n\nDu kannst Logs schreiben, bei Terminumfragen abstimmen und Regeln nachschlagen. Schreiben und Abstimmen nur nach Zustimmung zum konkreten Text bzw. Termin.\n`);
  return dir;
}
app.get('/api/agents', (_req, res) => res.json(ADAPTERS.map(a => ({ id: a.id, label: a.label, binary: a.binary, available: which(a.binary), structured: a.structured, models: a.models ?? [] }))));

app.post('/api/agent', (req, res) => {
  const { prompt, sessionId, context, lang, agent = 'claude', model } = req.body as { prompt: string; sessionId?: string; context?: string; lang?: string; agent?: string; model?: string };
  const ad = ADAPTERS.find(a => a.id === agent) ?? ADAPTERS[0];
  const st = readState();
  const c = campaignById(cid(req), st);
  const w = st.worlds.find(x => x.id === c.worldId);
  const ctx = `\n\n[Benutzer: ${user(req)}. Aktive Kampagne: «${c.name}» (${c.id}), Rolle: ${campaignRole(user(req), c) === 'dm' ? 'Spielleitung' : 'Spieler (nur Spieler-Rechte)'}. Welt: ${w ? `${w.name} (${w.kind === 'published' ? 'offizielles Setting ohne eigene Beschreibung' : 'eigene Welt'})` : 'keine, die Kampagne spielt ohne Welt'}${context ? `. Offen ist gerade: ${context}` : ''}. Sprache: ${lang ?? 'de'}]`;
  res.setHeader('Content-Type', 'application/x-ndjson');
  const send = (o: any) => res.write(JSON.stringify(o) + '\n');
  if (!which(ad.binary)) { send({ type: 'done', error: `${ad.label} ist auf diesem Rechner nicht installiert (${ad.binary} nicht im PATH).` }); return res.end(); }
  // players open their campaigns in the studio too: the agent then runs as a player, in an empty folder of its own,
  // without file tools, and the MCP server applies the player rules (sees what players see, does what players may)
  const player = campaignRole(user(req), c) !== 'dm';
  if (player && ad.id !== 'claude') { send({ type: 'done', error: `In Kampagnen, in denen du mitspielst, geht vorerst nur Claude Code: bei ${ad.label} lässt sich der Dateizugriff noch nicht sperren.` }); return res.end(); }
  const cwd = player ? playerSandbox(user(req)) : WORKSPACE;
  if (!player) ad.prepare?.();
  const child = spawn(ad.binary, ad.args(prompt + ctx, sessionId, model, player), { cwd, env: { ...process.env, DMTOOL_USER: user(req), DMTOOL_CAMPAIGN: c.id }, stdio: ['ignore', 'pipe', 'pipe'] });
  let wrote = false;
  let buf = '';
  child.stdout.on('data', d => {
    if (!ad.structured) { send({ type: 'text', text: String(d) }); return; }
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      try {
        const m = JSON.parse(line);
        if (m.type === 'system' && m.subtype === 'init') send({ type: 'session', id: m.session_id });
        else if (m.type === 'stream_event' && m.event?.type === 'message_start' && wrote) send({ type: 'text', text: '\n\n' });
        else if (m.type === 'stream_event' && m.event?.delta?.type === 'text_delta') { wrote = true; send({ type: 'text', text: m.event.delta.text }); }
        else if (m.type === 'assistant') { for (const c2 of m.message?.content ?? []) if (c2.type === 'tool_use' && c2.name !== 'ToolSearch') send({ type: 'tool', name: c2.name.replace('mcp__dmtool__', ''), input: c2.input }); }
        else if (m.type === 'result') send({ type: 'done', cost: m.total_cost_usd, error: m.is_error ? m.result : undefined });
      } catch { /* partial line */ }
    }
  });
  child.stderr.on('data', d => { if (!ad.structured) send({ type: 'stderr', text: String(d) }); });
  child.on('error', e => send({ type: 'done', error: String(e) }));
  child.on('close', () => { if (!ad.structured) send({ type: 'done' }); res.end(); });
  res.on('close', () => { if (!res.writableFinished) child.kill(); });
});

fs.mkdirSync(WORKSPACE, { recursive: true });
readState();
app.listen(5174, () => console.log('api on http://localhost:5174'));
