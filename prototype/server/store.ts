// Shared data layer for the web API and the MCP server.
// Read-only reference data lives in data/*.json (built by scripts/import.mjs).
// Everything people change lives in workspace/state.json: own entities (items), edits to imported ones (overrides),
// worlds, campaigns, sessions, encounters. Plain JSON, easy for agents and git.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { mausDifficulty as mausDiff, mausFighter, mausStatblockHtml, mausStatblockMeta, mausTypeline, type MausFighter } from './mausritter.ts';

/** GitHub-flavoured markdown; «[]» at the start of a line is a task checkbox like in the editor preview (review #69) */
export const mdHtml = (src: string) => marked.parse(src.replace(/^(\s*)(?:([-*+]|\d+[.)])\s+)?\[( |x|X)?\](?=\s)/gm, (_m, ind, b, x) => `${ind}${b ?? '-'} [${/x/i.test(x ?? '') ? 'x' : ' '}]`), { async: false }) as string;

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
export const WORKSPACE = path.join(ROOT, 'workspace');
const STATE = path.join(WORKSPACE, 'state.json');

type L = Record<string, string>;
export type Entity = { id: string; kind: string; name: L; html?: L; md?: L; meta?: any; [k: string]: any };

const load = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
/** rule systems: D&D 2024 entries carry no system field, entries of other systems do (e.g. «Mausritter») */
export const DEFAULT_SYSTEM = 'D&D 2024';
export const MAUSRITTER = 'Mausritter';
export const systemOf = (e: { system?: string; [k: string]: any } | undefined) => e?.system ?? DEFAULT_SYSTEM;
const mausritter: { compendium: Entity[]; rules: any } = fs.existsSync(path.join(DATA, 'mausritter.json')) ? load('mausritter.json') : { compendium: [], rules: null };
export const mausRules = mausritter.rules;
export const compendium: Entity[] = [...load('compendium.json'), ...mausritter.compendium];
/** the compendium kinds; an entry outside them (npc, doc, world, statblock) belongs to no system */
export const COMPENDIUM_KINDS = new Set(['spell', 'monster', 'item', 'rule']);
export const MAIN = 'camp:wiederkehr';
export const ELARION = 'w:elarion';
/** world-builder category keys; the Elarion wiki and older prototype data still use a few old ones */
const CATEGORY_ALIAS: Record<string, string> = { generic: 'general', character: 'person', naturallaw: 'natural-law', report: 'session-report' };
const normCat = (c?: string) => (c ? CATEGORY_ALIAS[c] ?? c : c);
const importedWorld: Entity[] = load('world.json').map((a: Entity) => ({ ...a, worldId: ELARION, meta: a.meta && { ...a.meta, category: normCat(a.meta.category) } }));
const camp = load('campaign.json');
export const campaignStructure = camp.campaign;
const importedDocs: Entity[] = camp.docs.map((d: Entity) => ({ ...d, campaignId: MAIN, phase: phaseOfDoc(d.id) }));
const importedNpcs: Entity[] = camp.npcs.map((n: Entity) => ({ ...n, campaignId: MAIN }));
export const xpBudget: Record<string, { low: number; moderate: number; high: number }> = load('xp-budget.json');

function phaseOfDoc(id: string) {
  for (const a of camp.campaign.arcs) for (const p of a.phases) if ([...p.parts, ...p.quests, ...p.places].includes(id)) return p.id;
  return undefined;
}

const imported = new Map<string, Entity>();
for (const e of [...compendium, ...importedWorld, ...importedDocs, ...importedNpcs]) imported.set(e.id, e);

// ---------- state ----------
export type Combatant = { name: string; statblock: string | null; side: 'enemy' | 'ally' | 'pc'; loot?: { text: string; ref: string | null }[]; note?: string; npc?: string };
export type Encounter = { id: string; campaignId: string; title: string; phase?: string; doc?: string; combatants: Combatant[]; loot?: string; run?: any; participants?: string[] };
export type Vote = 'yes' | 'maybe' | 'no';
export type LogEntry = { id: string; author: string; kind: 'dm' | 'player'; text: string; at: string };
export type Task = { id: string; text: string; done: boolean };
export type Session = {
  id: string; campaignId: string; title: string; phase?: string; status: 'idea' | 'polling' | 'scheduled' | 'played'; date?: string;
  options: { date: string; votes: Record<string, Vote>; proposedBy?: string }[]; plan?: string; notes?: string;
  logs: LogEntry[]; tasks: Task[]; encounters: string[];
  /** what is planned for the session: scenes or whole plots (their scenes) */
  scenes?: string[];
  /** the way the table actually went while running the session: scenes and improvised notes, in order */
  path?: PathStep[]; current?: string;
};
export type PathStep = { scene?: string; note?: string; at: string };
/** a possible next scene of a scene, with the condition under which the table goes there */
export type Transition = { to: string; when?: string };
export type Player = { user: string; character: string; cls: string; level: number; invited?: boolean };
/** one recurring play slot: weekday and time, in monthly mode also the weeks of the month (5 = last) */
export type Slot = { weekday: number; time: string; nths?: number[] };
export type Series = { type: 'weekly' | 'monthly'; slots?: Slot[]; weekday?: number; nth?: number; weekdays?: number[]; nths?: number[]; time?: string };
export type User = { id: string; name: string };
/** own: a world people write (with wiki); published: an official setting used as a frame without own description */
export type World = { id: string; name: string; kind: 'own' | 'published'; setting?: string; systems?: string[]; image?: string; description: string; notes?: string; owner: string; contributors: string[]; hue: number; created: string;
  /** review #98, #99: public worlds can be read by everyone, private ones only by members; three levels: owner/admin, contributor, reader */
  visibility?: 'public' | 'private'; admins?: string[]; readers?: string[] };
export type Campaign = {
  id: string; /** none: a campaign without a world (review #115) */ worldId?: string; name: string; kind: 'campaign' | 'oneshot'; status: 'planning' | 'active' | 'done';
  pitch: string; ruleset: string; startLevel: number; plot: boolean; hue: number; image?: string; created: string;
  dms: string[]; party: { name: string; players: Player[] }; series?: Series;
};
/** a player character (or a full character sheet for an NPC); owned by a user, assigned to a campaign */
export type Character = {
  id: string; name: string; /** null: nobody plays it yet, it belongs to the campaign (review #71) */ owner: string | null; createdBy: string; campaignId?: string; npcId?: string;
  /** rule system the character is built for (review #54); a campaign only takes characters of its own system */
  system?: string;
  /** campaigns the character played in before (assignment moves it, review #53) */
  history?: string[];
  status: 'draft' | 'active' | 'dead' | 'retired'; portrait?: string;
  /** systems without classes (Mausritter) keep the level here */ level?: number; xp?: number;
  /** Mausritter: attributes, HP, pips, background, details and the inventory with its slots (web/systems/mausritter) */ mr?: any;
  species?: string; size?: string; background?: string;
  classes: { id: string; subclass?: string; level: number }[];
  abilities?: { method: 'standard' | 'pointbuy' | 'roll' | 'manual'; base: Record<string, number>; bonus: Record<string, number> };
  skills?: string[]; expertise?: string[]; feats?: string[];
  equipment?: { class?: string; background?: string; items?: string[]; gp?: number };
  spells?: { cantrips: string[]; prepared: string[] };
  hp?: { max?: number; current?: number; temp?: number; rolls?: number[] };
  details?: { alignment?: string; appearance?: string; backstory?: string; personality?: string; languages?: string };
  notes?: string; created: string; updated: string;
};
export type Override = { name?: string; body?: string; fields?: Record<string, any>; deleted?: boolean; by?: string; at?: string };
export type State = {
  version: 3; users: User[]; worlds: World[]; campaigns: Campaign[];
  items: Entity[]; overrides: Record<string, Override>; characters?: Character[];
  /** demo data added to an existing workspace once */ demos?: string[];
  encounters: Encounter[]; sessions: Session[]; notifications: { at: string; text: string; campaignId?: string; sessionId?: string; page?: string }[];
};

const now = () => new Date().toISOString();
export const uid = (p: string) => `${p}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function seed(): State {
  const phase1 = camp.campaign.arcs[0].phases[0].id;
  const P = (user: string, character: string, cls: string, level: number, invited = false): Player => ({ user, character, cls, level, ...(invited ? { invited } : {}) });
  return {
    version: 3,
    users: ['Michael', 'Anna', 'Ben', 'Chris', 'Dana', 'Eli', 'Fabian', 'Greta', 'Hanna', 'Ivo', 'Jana', 'Kim'].map(n => ({ id: n.toLowerCase(), name: n })),
    worlds: [
      { id: ELARION, name: 'Elarion', kind: 'own', description: (importedWorld.find(w => w.id === 'world:index')?.description?.de as string) ?? '', owner: 'michael', contributors: ['dana'], hue: 220, created: '2026-09-01' },
      { id: 'w:faerun', name: 'Faerûn', kind: 'published', setting: 'Forgotten Realms', systems: ['D&D 2024'], description: 'Offizielles Setting. Keine eigene Weltbeschreibung im Tool, Inhalte kommen aus den Quellenbüchern.', notes: '', owner: 'ivo', contributors: [], hue: 28, created: '2026-11-01' },
    ],
    campaigns: [
      { id: MAIN, worldId: ELARION, name: camp.campaign.title, kind: 'campaign', status: 'active', plot: true, hue: 220, created: '2026-09-01',
        pitch: 'Ein Kult will die Veyruh zurückbringen.', ruleset: 'D&D 2024', startLevel: 1, dms: ['michael'],
        party: { name: 'Die Gruppe aus Aldren', players: [P('anna', 'Liora', 'Cleric', 1), P('ben', 'Thorek', 'Fighter', 1), P('chris', 'Vex', 'Rogue', 1), P('dana', 'Isolde', 'Wizard', 1), P('eli', 'Brannoc', 'Ranger', 1)] },
        series: { type: 'monthly', nth: 1, weekday: 0, time: '14:00' } },
      { id: 'camp:zweite-runde', worldId: ELARION, name: 'Zweite Runde', kind: 'campaign', status: 'planning', plot: false, hue: 265, created: '2026-11-20',
        pitch: '', ruleset: 'D&D 2024', startLevel: 3, dms: ['michael'],
        party: { name: 'Mittwochsrunde', players: [P('fabian', '', '', 3, true), P('greta', '', '', 3, true), P('hanna', '', '', 3, true)] },
        series: { type: 'weekly', weekday: 3, time: '19:00' } },
      // here Michael plays, Ivo leads
      { id: 'camp:faerun-oneshot', worldId: 'w:faerun', name: 'Faerûn-Oneshot', kind: 'oneshot', status: 'active', plot: false, hue: 28, created: '2026-11-15',
        pitch: 'Ein Abend, vorgefertigte Charaktere.', ruleset: 'D&D 2024', startLevel: 3, dms: ['ivo'],
        party: { name: 'Büro-Runde', players: [P('michael', 'Kael', 'Paladin', 3), P('jana', 'Mira', 'Bard', 3), P('kim', 'Thistle', 'Druid', 3)] } },
    ],
    items: [], overrides: {},
    encounters: camp.encounters.map((e: any) => ({ ...e, campaignId: MAIN })),
    sessions: [
      { id: 'sess:1', campaignId: MAIN, title: 'Session 1: Die Strasse nach Greyford', phase: phase1, status: 'played', date: '2026-10-04T14:00', options: [],
        encounters: camp.encounters.filter((e: Encounter) => e.doc?.includes('teil-01')).map((e: Encounter) => e.id),
        scenes: ['doc:arc-01-die-eingesperrte-stadt/phase-01-greyford/teil-01-die-strasse-nach-greyford'],
        plan: 'Anreise mit Mattis, Bache, zwei Überfälle, Ankunft im Rostigen Anker.', tasks: [],
        logs: [
          { id: 'log:1', author: 'michael', kind: 'dm', at: '2026-10-04T19:30:00Z', text: 'Die Gruppe hat die Bache verscheucht statt getötet. Vex hat das Horn eingesteckt. Beim zweiten Überfall ist Brannoc auf 0 TP gefallen. Ankunft im Anker spät abends. Mattis hat von den ausbleibenden Greyfordern erzählt, niemand hat nachgehakt.' },
          { id: 'log:2', author: 'dana', kind: 'player', at: '2026-10-05T09:12:00Z', text: 'Isoldes Tagebuch: Drei Tage Regen, ein Händler, der nicht aufhört zu reden, und Goblins, die zu gut organisiert sind für Goblins. Wer bläst bei denen ins Horn?' },
        ] },
      { id: 'sess:2', campaignId: MAIN, title: 'Session 2: Die Stadt hinter der Mauer', phase: phase1, status: 'polling', options: [
        { date: '2026-12-06T14:00', votes: { anna: 'yes', ben: 'yes', chris: 'maybe', dana: 'yes' } },
        { date: '2026-12-13T14:00', votes: { anna: 'no', ben: 'yes', chris: 'yes', dana: 'yes', eli: 'yes' } },
        { date: '2026-12-20T18:00', votes: { ben: 'no', eli: 'maybe' }, proposedBy: 'eli' },
      ], encounters: [], logs: [],
        scenes: ['doc:arc-01-die-eingesperrte-stadt/phase-01-greyford/teil-02-die-stadt-hinter-der-mauer', 'doc:arc-01-die-eingesperrte-stadt/phase-01-greyford/quest-die-schneise'],
        plan: 'Erster Morgen in der Kaserne, Varne vergibt die Schneise. Elowen und Aldous treten auf.',
        tasks: [
          { id: 'task:1', text: 'Statblocks für Hilde, Torben, Maren, Aldric und Renna festlegen', done: false },
          { id: 'task:2', text: 'Vorlesetext für den ersten Morgen in der Kaserne', done: false },
          { id: 'task:3', text: 'Encounter «Die Schneise» gegen Stufe 1 prüfen', done: true },
          { id: 'task:4', text: 'Gerüchte im Anker vorbereiten (wer erzählt was)', done: false },
        ] },
      { id: 'sess:f1', campaignId: 'camp:faerun-oneshot', title: 'Oneshot-Abend', status: 'scheduled', date: '2026-12-11T18:30', options: [], encounters: [], logs: [], tasks: [], plan: '' },
      // review #92: a date poll in a campaign where Michael plays, so the player's side of voting can be tried out
      { id: 'sess:f2', campaignId: 'camp:faerun-oneshot', title: 'Oneshot, Teil 2', status: 'polling', options: [
        { date: '2027-01-08T18:30', votes: { jana: 'yes', kim: 'maybe' } },
        { date: '2027-01-15T18:30', votes: { jana: 'yes', kim: 'yes' } },
        { date: '2027-01-16T14:00', votes: { kim: 'no' }, proposedBy: 'jana' },
      ], encounters: [], logs: [], tasks: [], plan: '' },
    ],
    // review #100: a few examples for the notification center
    notifications: [{at: "2026-11-24T18:05:00.000Z", text: "Terminumfrage für «Session 2: Die Stadt hinter der Mauer» gestartet: 3 Vorschläge", campaignId: "camp:wiederkehr"}, {at: "2026-11-23T20:10:00.000Z", text: "Jana schlägt 2027-01-16 14:00 vor", campaignId: "camp:faerun-oneshot", sessionId: "sess:f2"}, {at: "2026-10-05T09:12:00.000Z", text: "Dana hat einen Log zu «Session 1: Die Strasse nach Greyford» geschrieben", campaignId: "camp:wiederkehr"}, {at: "2026-09-28T12:00:00.000Z", text: "«Session 1: Die Strasse nach Greyford» ist fix: 2026-10-04 14:00 (an WhatsApp-Gruppe gesendet)", campaignId: "camp:wiederkehr"}],
  };
}

export function readState(): State {
  if (!fs.existsSync(STATE)) writeState(seed());
  const st = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  if (st.version !== 3) { const fresh = seed(); writeState(fresh); return fresh; } // prototype: an older shape is reseeded
  if (!st.characters) { // the party list used to hold name/class/level; turn those into characters
    const now = new Date().toISOString();
    st.characters = st.campaigns.flatMap((c: Campaign) => c.party.players.filter(p => p.character).map(p => ({
      id: `char:${slug(p.character)}-${c.id.slice(5, 9)}`, name: p.character, owner: p.user, createdBy: p.user, campaignId: c.id, status: 'active',
      classes: [{ id: p.cls, level: p.level }], created: now, updated: now,
    })));
    writeState(st);
  }
  // review #54: characters carry their rule system; older ones take it from their campaign
  if (st.characters.some((ch: Character) => !ch.system)) {
    for (const ch of st.characters as Character[]) ch.system ??= st.campaigns.find((c: Campaign) => c.id === ch.campaignId)?.ruleset ?? 'D&D 2024';
    writeState(st);
  }
  // scenes as a graph: a demo plot with branching scenes for «Die Stadt hinter der Mauer»
  if (!st.items.some((i: Entity) => i.id.startsWith('doc:szene-'))) { st.items.push(...demoScenes()); writeState(st); }
  // Mausritter as a second system: a demo campaign with two mice and an encounter (once; deleting it keeps it deleted)
  if (mausRules && !(st.demos ?? []).includes('mausritter')) { mausDemo(st); st.demos = [...(st.demos ?? []), 'mausritter']; writeState(st); }
  // review #84: session logs are articles (category «log») that belong to a session; older logs move out of the session
  if ((st.sessions as Session[]).some(x => x.logs?.length)) {
    for (const x of st.sessions as Session[]) {
      for (const l of x.logs ?? []) st.items.push(logItem(x, l.author, l.kind, l.text, l.at, l.id, st.users?.find((u: any) => u.id === l.author)?.name));
      x.logs = [];
    }
    writeState(st);
  }
  return st;
}

// ---------- session logs as articles (review #84) ----------
function logItem(x: Session, author: string, kind: 'dm' | 'player', text: string, at = new Date().toISOString(), id?: string, who?: string): Entity {
  const title = `Log von ${who ?? author}: ${x.title.replace(/^Session \d+:\s*/, '')}`;
  return { id: id && id.startsWith('doc:') ? id : `doc:log-${(id ?? uid('log')).replace(/[^a-z0-9]+/gi, '-')}`, kind: 'doc', category: 'log', campaignId: x.campaignId, session: x.id, logKind: kind,
    name: { de: title, en: title }, md: { de: text }, author, created: at, parent: null } as Entity;
}
/** the logs of a session in the shape the session views use */
export function sessionLogs(sessionId: string, s = readState()): LogEntry[] {
  return s.items.filter(i => i.kind === 'doc' && i.category === 'log' && i.session === sessionId)
    .map(i => ({ id: i.id, author: i.author, kind: i.logKind ?? 'player', text: i.md?.de ?? '', at: i.created }))
    .sort((a, b) => a.at.localeCompare(b.at));
}
export function addSessionLog(sessionId: string, author: string, kind: 'dm' | 'player', text: string): LogEntry | null {
  let entry: LogEntry | null = null;
  update(st => {
    const x = st.sessions.find(y => y.id === sessionId);
    if (!x) return;
    const it = logItem(x, author, kind, text, undefined, undefined, st.users.find(u => u.id === author)?.name);
    st.items.push(it);
    entry = { id: it.id, author, kind, text, at: it.created };
  });
  return entry;
}
/** players see their own and other players' logs; the DM's log once the session was played */
export function logVisible(e: Entity, s = readState()) {
  if (e.logKind !== 'dm') return true;
  return s.sessions.find(x => x.id === e.session)?.status === 'played';
}
const PART2 = 'doc:arc-01-die-eingesperrte-stadt/phase-01-greyford/teil-02-die-stadt-hinter-der-mauer';
function demoScenes(): Entity[] {
  const sc = (id: string, name: string, body: string, next: Transition[]) => ({ id: 'doc:szene-' + id, kind: 'doc', category: 'scene', parent: PART2, campaignId: MAIN, name: { de: name, en: name }, md: { de: body }, next: next.map(t => ({ ...t, to: 'doc:szene-' + t.to })), author: 'michael', created: '2026-11-24T10:00:00Z' });
  return [
    sc('jorik', 'Jorik holt sie ab', 'Am Morgen steht **Jorik Brenn** vor dem Rostigen Anker. Der Kommandant erwarte sie in der Kaserne. Mehr weiss er nicht, und das sagt er auch.\n\nAuf dem Weg: Fragen, und zwischen den Fragen Veyricks Sicht auf die Stadt.', [{ to: 'kaserne', when: 'Auf dem Weg zur Kaserne' }]),
    sc('kaserne', 'Die Kaserne und die Gräfin', '> Vor der Kaserne ist mehr Betrieb als irgendwo sonst in Greyford. Ein Trupp rückt aus, ein anderer kommt zurück, und niemand steht herum.\n\nAus dem Eingang kommt **Elowen Serathis**, neben ihr **Aldous Merrick**. Sie begrüsst die Gruppe kurz im Vorbeigehen und hält sie für die Begleitung des Händlers.', [{ to: 'veyrick', when: 'Sie gehen hinein' }]),
    sc('veyrick', 'Veyrick erklärt die Lage', '**Spiel ihn geradeheraus.** Seit Wochen greifen die Goblins an, die Stadt hält mit dem, was sie hat. Er bittet um Hilfe und verweist für das Praktische an **Edric Varne**.', [{ to: 'varne', when: 'Sie bieten Hilfe an' }, { to: 'hafen', when: 'Sie lehnen ab und ziehen allein los' }]),
    sc('varne', 'Edric Varne und die Schneise', 'Der erste Auftrag: mit drei Holzfällern die Schneise nach Norden roden, solange es ruhig ist. Details in der Quest «Die Schneise».\n\nHier endet die feste Reihenfolge. Danach gehört der Gruppe die Stadt.', [{ to: 'hafen', when: 'Sie hören sich nachts am Hafen um' }, { to: 'flussmaeuse', when: 'Sie suchen einen Weg aus der Stadt' }]),
    sc('hafen', 'Schreie über dem Wasser', '> Draussen ist es still, bis auf den Fluss. Dann, ganz leise, ein Laut, der nicht vom Wasser kommt.\n\nIm Flussviertel und am Hafen hört man nachts die Kinder aus dem Verlies im Burgfelsen. Weiter landeinwärts hört es niemand.', [{ to: 'entlarven', when: 'Sie tragen es zu Elowen' }, { to: 'verlies', when: 'Sie steigen selbst ein' }]),
    sc('flussmaeuse', 'Die Flussmäuse', 'Die Schmuggler kennen die Wasserwege unter der Stadt. Für einen Gefallen zeigen sie einen Weg hinaus, und einen hinein in den Burgfelsen.', [{ to: 'verlies', when: 'Über den Wasserweg ins Verlies' }]),
    sc('entlarven', 'Beweise vor der Gräfin', 'Die Gruppe trägt, was sie weiss, zu jemandem mit Gewicht.\n\n**Das stürzt Veyrick noch nicht.** Er merkt, dass ihm die Stadt entgleitet, und provoziert den Einfall.', [{ to: 'einfall', when: 'Veyrick schlägt zurück' }]),
    sc('verlies', 'Das Verlies im Burgfelsen', 'Die Gruppe holt die Kinder aus dem Verlies. **Zurückbringen ist der zweite Teil**: ein Weg aus der geschlossenen Stadt, über die Flussmäuse oder Elowen.\n\nUnd dann steht sie vor **Einauge**. Wer ihm seine Kinder zurückbringt, redet mit ihm.', [{ to: 'einfall', when: 'Auf dem Rückweg' }]),
    sc('einfall', 'Der Einfall', 'Das Finale, es kommt in jedem Fall. Die Goblins kommen durch einen Tunnel unter der Mauer in die Stadt, Einauge unter ihnen.\n\n> Draussen schreit jemand. Dann schreien mehrere.', []),
  ];
}
const MAUS_DEMO = 'camp:grafschaft-ek';
function mausDemo(st: State) {
  if (st.campaigns.some(c => c.id === MAUS_DEMO)) return;
  const at = '2026-11-25T10:00:00.000Z';
  const P = (user: string, character: string, invited = false): Player => ({ user, character, cls: '', level: 1, ...(invited ? { invited } : {}) });
  st.campaigns.push({ id: MAUS_DEMO, name: 'Die Grafschaft von Ek', kind: 'campaign', status: 'active', plot: false, hue: 95, created: '2026-11-25',
    pitch: 'Mäuse in einer Welt voller Katzen, Eulen und Rattenbanden. Hexcrawl durch die Grafschaft von Ek.', ruleset: MAUSRITTER, startLevel: 1, dms: ['michael'],
    party: { name: 'Die Mäuse von Ek', players: [P('dana', 'Distel'), P('anna', 'Holly'), P('kim', '', true)] }, series: { type: 'weekly', weekday: 5, time: '19:30' } });
  const it = (name: string, type: string, slot: string | null, x: any = {}) => ({ uid: Math.random().toString(36).slice(2, 9), name, type, slot, uses: 3, used: 0, shape: 'one', ...x });
  const ref = (kind: string, name: string) => `${kind}:mr-${slug(name)}`;
  const mouse = (id: string, name: string, owner: string, a: [number, number, number], hp: number, pips: number, background: string, inv: any[], details: any) => ({
    id, name, owner, createdBy: owner, campaignId: MAUS_DEMO, system: MAUSRITTER, status: 'active' as const, classes: [], level: 1, xp: 0, created: at, updated: at,
    mr: { str: { max: a[0], cur: a[0] }, dex: { max: a[1], cur: a[1] }, wil: { max: a[2], cur: a[2] }, hp: { max: hp, cur: hp }, pips, background, inventory: inv, ...details },
  });
  (st.characters ??= []).push(
    mouse('char:distel-ek', 'Distel Dorn', 'dana', [10, 8, 7], 3, 1, 'Holzfäller:in', [
      it('Axt', 'weapon', 'main', { dmg: 'W6/W8', cls: 'Mittelschwer', ref: ref('item', 'Axt') }),
      it('Fackeln', 'light', 'pack1', { ref: ref('item', 'Fackeln') }), it('Rationen', 'ration', 'pack2', { ref: ref('item', 'Rationen') }),
      it('Zwirn, Rolle', 'gear', 'pack3'), it('Speer', 'weapon', 'body1', { dmg: 'W10', cls: 'Schwer', shape: 'tall', ref: ref('item', 'Speer') }),
    ], { birthsign: 'Stern', coat: { color: 'Hellbraun', pattern: 'Gestreift' }, look: 'Vernarbter Körper' }),
    mouse('char:holly-ek', 'Holly Pipp', 'anna', [7, 9, 11], 1, 4, 'Heckenhexe:r', [
      it('Dolch', 'weapon', 'main', { dmg: 'W6', cls: 'Leicht', ref: ref('item', 'Dolch') }),
      it('★ Heilung', 'spell', 'off', { ref: ref('spell', 'Heilung') }),
      it('Fackeln', 'light', 'pack1', { ref: ref('item', 'Fackeln') }), it('Rationen', 'ration', 'pack2', { ref: ref('item', 'Rationen'), used: 1 }),
      it('Räucherstäbchen', 'gear', 'pack3', { ref: ref('item', 'Räucherstäbchen') }),
    ], { birthsign: 'Mond', coat: { color: 'Grau', pattern: 'Gesprenkelt' }, look: 'Kluge Augen' }),
  );
  st.encounters.unshift({ id: 'enc:ek-muehle', campaignId: MAUS_DEMO, title: 'Ratten an der alten Mühle', combatants: [
    { name: 'Ratte 1', statblock: 'monster:mr-ratte', side: 'enemy', loot: [{ text: 'W6 × 10 Kerne', ref: null }] },
    { name: 'Ratte 2', statblock: 'monster:mr-ratte', side: 'enemy', loot: [] },
    { name: 'Spinne 1', statblock: 'monster:mr-spinne', side: 'enemy', loot: [] },
  ] });
  st.sessions.push({ id: 'sess:ek1', campaignId: MAUS_DEMO, title: 'Session 1: Aufbruch aus Eichhausen', status: 'scheduled', date: '2026-11-27T19:30', options: [], encounters: ['enc:ek-muehle'], logs: [], tasks: [], plan: 'Gerüchte im Gasthaus, dann zur alten Mühle.' });
}
export function writeState(s: State) {
  fs.mkdirSync(WORKSPACE, { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2));
}
export function update(fn: (s: State) => void): State {
  const s = readState();
  fn(s);
  writeState(s);
  return s;
}
/** review #113: a notification carries its target (a session, or a campaign page) so the bell can link there */
export function notify(text: string, campaignId?: string, target: { sessionId?: string; page?: string } = {}) {
  update(s => { s.notifications.unshift({ at: now(), text, campaignId, ...target }); s.notifications = s.notifications.slice(0, 50); });
}

export const campaignById = (id: string | undefined, s = readState()) => s.campaigns.find(c => c.id === id) ?? s.campaigns[0];
export const levels = (c: Campaign) => c.party.players.map(p => p.level);
export const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- roles: per campaign and per world, never per account ----------
export type Role = 'dm' | 'player' | 'none';
export function campaignRole(user: string, c: Campaign | undefined): Role {
  if (!c) return 'none';
  if (c.dms.includes(user)) return 'dm';
  if (c.party.players.some(p => p.user === user)) return 'player';
  return 'none';
}
/** owner/admin manages the world and its members, contributors write, readers read. Everyone in a campaign that plays in
 *  the world is a reader automatically. 'none': not a member (can still read a public world, but not write). */
export function worldRole(user: string, w: World | undefined, s?: State): 'owner' | 'contributor' | 'reader' | 'none' {
  if (!w) return 'none';
  if (w.owner === user || w.admins?.includes(user)) return 'owner';
  if (w.contributors.includes(user)) return 'contributor';
  if (w.readers?.includes(user)) return 'reader';
  const st = s ?? readState();
  return st.campaigns.some(c => c.worldId === w.id && campaignRole(user, c) !== 'none') ? 'reader' : 'none';
}
export const worldVisibility = (w: World) => w.visibility ?? (w.kind === 'published' ? 'public' : 'private');
export const canWriteWorld = (r: string) => r === 'owner' || r === 'contributor';
/** who reads the world because they play or lead one of its campaigns */
export function worldCampaignMembers(w: World, s = readState()) {
  const out = new Map<string, string[]>();
  for (const c of s.campaigns.filter(c => c.worldId === w.id)) for (const u of [...c.dms, ...c.party.players.map(p => p.user)]) out.set(u, [...(out.get(u) ?? []), c.name]);
  return [...out].map(([user, campaigns]) => ({ user, campaigns }));
}
export const myCampaigns = (user: string, s = readState()) => s.campaigns.filter(c => campaignRole(user, c) !== 'none');

// ---------- entities: imported + own, with edits and deletions applied ----------
function apply(e: Entity, o?: Override): Entity | undefined {
  if (!o) return e;
  if (o.deleted) return undefined;
  const out: Entity = { ...e, ...(o.fields ?? {}), edited: { by: o.by, at: o.at } };
  if (o.name) out.name = { ...e.name, de: o.name, ...(e.kind === 'npc' ? { en: o.name } : {}) };
  if (o.body !== undefined) { out.md = { ...(e.md ?? {}), de: o.body }; out.html = { ...(e.html ?? {}), de: mdHtml(o.body) }; }
  return out;
}
function renderItem(i: Entity): Entity {
  if (i.kind === 'statblock' && i.sb?.system === MAUSRITTER) {
    const notes = i.md?.de?.trim() ? mdHtml(i.md.de) : '';
    return { ...i, meta: mausStatblockMeta(i.sb), typeline: { de: mausTypeline(i.sb) }, html: { de: mausStatblockHtml(i.name?.de ?? '', i.sb, i.id) + notes } };
  }
  if (i.kind === 'statblock') {
    const notes = i.md?.de?.trim() ? mdHtml(i.md.de) : '';
    return { ...i, meta: statblockMeta(i.sb), typeline: { de: [[i.sb?.size, i.sb?.type].filter(Boolean).join(' '), i.sb?.alignment].filter(Boolean).join(', ') + ` · HG ${i.sb?.cr ?? '0'}` }, html: { de: statblockHtml(i.name?.de ?? '', i.sb) + notes } };
  }
  return i.md?.de !== undefined ? { ...i, html: { de: mdHtml(i.md.de) } } : i;
}

/** every campaign document is an article: a category (Elarion list plus «scene») and an optional parent.
 *  Older documents carry a type (part, quest, place …) and a plot link; both are mapped here. */
const TYPE_CATEGORY: Record<string, string> = { part: 'plot', quest: 'plot', plot: 'plot', scene: 'scene', place: 'settlement', note: 'general', overview: 'general', secret: 'general', log: 'session-report', cast: 'document' };
/** like Elarion, imported documents get their parent from the folder: everything inside an arc belongs to the arc's plot */
function folderParent(id: string) {
  const m = /^doc:(arc-[^/]+)\/(.+)$/.exec(id);
  if (!m || m[2] === '01-plot') return null;
  const plot = `doc:${m[1]}/01-plot`;
  return imported.has(plot) ? plot : null;
}
function shape(e: Entity): Entity {
  if (e.kind === 'world') return e.category ? { ...e, category: normCat(e.category) } : e;
  if (e.kind !== 'doc') return e;
  const category = normCat(e.category) ?? TYPE_CATEGORY[e.type] ?? (e.type === 'article' ? 'general' : 'scene');
  const parent = e.parent !== undefined ? e.parent : e.plot ?? folderParent(e.id);
  return { ...e, category, parent, next: (e.next ?? []).filter((t: Transition) => t?.to), ...splitOpen(e) };
}
/** review #77: open points are planning notes next to the document, not part of its text. Older documents kept them
 *  in a «## Offen» section; that section is taken out of the text and becomes the list (saved like that on the next edit). */
const OPEN_HEAD = /^#{2,3}\s+(Offen|Offene Punkte|Todo|To-do)\s*$/i;
function splitOpen(e: Entity): { open?: { text: string; done: boolean }[]; md?: any; html?: any } {
  if (Array.isArray(e.open)) return {};
  const src: string = e.md?.de ?? '';
  const lines = src.split('\n');
  const h = lines.findIndex(l => OPEN_HEAD.test(l));
  if (h < 0) return { open: [] };
  let end = lines.length;
  for (let i = h + 1; i < lines.length; i++) if (/^#{1,3}\s/.test(lines[i])) { end = i; break; }
  const open: { text: string; done: boolean }[] = [];
  for (let i = h + 1; i < end; i++) { const m = lines[i].match(/^[-*+]\s+(?:\[( |x|X)?\]\s+)?(.*)$/); if (m) open.push({ text: m[2], done: /x/i.test(m[1] ?? '') }); }
  lines.splice(h, end - h);
  const body = lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
  return { open, md: { ...(e.md ?? {}), de: body }, html: { ...(e.html ?? {}), de: mdHtml(body) } };
}

export function get(id: string, s = readState()): Entity | undefined {
  const base = imported.get(id);
  if (base) { const e = apply(base, s.overrides[id]); return e && shape(e); }
  const own = s.items.find(i => i.id === id);
  return own && shape(renderItem(own));
}

/** everything that is not compendium: world articles, campaign docs, NPCs (imported and own) */
export function content(s = readState()): Entity[] {
  const base = [...importedWorld, ...importedDocs, ...importedNpcs].map(e => apply(e, s.overrides[e.id])).filter(Boolean) as Entity[];
  return [...base, ...s.items.map(renderItem)].map(shape);
}
export const allNpcs = (s = readState()) => content(s).filter(e => e.kind === 'npc');
export const worldArticles = (s = readState()) => content(s).filter(e => e.kind === 'world');

/** what someone may see in a campaign: players get no campaign docs and no NPC secrets */
export function visible(e: Entity, role: string): Entity | null {
  if (role === 'dm') return e;
  if (e.kind === 'doc' && e.category === 'log') return logVisible(e) ? e : null;
  if (e.kind === 'doc' || e.kind === 'statblock') return null;
  if (e.kind === 'npc') { const { secret, relations, statblockText, ...rest } = e; return rest as Entity; }
  return e;
}

export function index(role = 'dm', s = readState()) {
  return [...compendium, ...content(s)]
    .filter(e => visible(e, role))
    .map(e => ({ id: e.id, kind: e.kind, name: e.name, aliases: e.aliases, sub: e.typeline ?? e.description ?? (e.role ? { de: e.role, en: e.role } : undefined), meta: e.kind === 'monster' || e.kind === 'statblock' ? e.meta : e.kind === 'world' ? { category: (e as any).meta?.category ?? (e as any).category } : undefined,
      // compendium entries and stat blocks belong to a rule system; the client filters by the campaign's system
      ...(COMPENDIUM_KINDS.has(e.kind) ? { system: systemOf(e) } : e.kind === 'statblock' ? { system: e.sb?.system ?? DEFAULT_SYSTEM, campaignId: e.campaignId } : {}) }));
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function search(q: string, opts: { kind?: string; lang?: string; limit?: number; role?: string; system?: string } = {}) {
  const nq = norm(q);
  const res: { e: Entity; score: number }[] = [];
  for (const e of [...compendium, ...content()]) {
    if (opts.kind && e.kind !== opts.kind) continue;
    if (opts.system && COMPENDIUM_KINDS.has(e.kind) && systemOf(e) !== opts.system) continue;
    if (!visible(e, opts.role ?? 'dm')) continue;
    const names = Object.values(e.name ?? {}).filter(Boolean).map(n => norm(String(n)));
    let score = 0;
    for (const n of names) {
      if (n === nq) score = Math.max(score, 100);
      else if (n.startsWith(nq)) score = Math.max(score, 60);
      else if (n.includes(nq)) score = Math.max(score, 40);
    }
    if (!score && nq.length > 3) {
      const body = norm(Object.values(e.html ?? {}).join(' ').replace(/<[^>]+>/g, ' '));
      if (body.includes(nq)) score = 10;
    }
    if (score) res.push({ e, score });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 30).map(r => r.e);
}

// ---------- CRUD (shared by web API and MCP) ----------
export type ItemInput = { kind: 'npc' | 'doc' | 'world' | 'statblock'; name: string; body?: string; campaignId?: string; worldId?: string; [field: string]: any };
export function createItem(input: ItemInput, author: string): Entity {
  const { kind, name, body, ...fields } = input;
  const prefix = kind === 'world' ? 'world' : kind;
  const e: Entity = { ...fields, id: `${prefix}:${slug(name)}-${Date.now().toString(36).slice(-4)}`, kind, name: { de: name, en: name }, md: { de: body ?? '' }, author, created: now(), ...(kind === 'npc' ? { relationIds: [] } : {}) };
  update(s => { s.items.push(e); });
  return renderItem(e);
}
export function updateItem(id: string, patch: { name?: string; body?: string; [field: string]: any }, by: string): Entity | undefined {
  const { name, body, ...fields } = patch;
  update(s => {
    const own = s.items.find(i => i.id === id);
    if (own) {
      if (name) own.name = { de: name, en: name };
      if (body !== undefined) own.md = { de: body };
      Object.assign(own, fields, { edited: { by, at: now() } });
    } else if (imported.has(id)) {
      const o = (s.overrides[id] ??= {});
      if (name) o.name = name;
      if (body !== undefined) o.body = body;
      if (Object.keys(fields).length) o.fields = { ...(o.fields ?? {}), ...fields };
      o.by = by; o.at = now();
    }
  });
  return get(id);
}
/** returns a snapshot so the client can undo */
export function deleteItem(id: string, by: string) {
  let snapshot: any = null;
  update(s => {
    const i = s.items.findIndex(x => x.id === id);
    if (i >= 0) { snapshot = { item: s.items[i] }; s.items.splice(i, 1); }
    else if (imported.has(id)) { snapshot = { override: s.overrides[id] ?? null }; s.overrides[id] = { ...(s.overrides[id] ?? {}), deleted: true, by, at: now() }; }
  });
  return { id, snapshot };
}
export function restoreItem(id: string, snapshot: any) {
  update(s => {
    if (snapshot?.item) s.items.push(snapshot.item);
    else if (snapshot && 'override' in snapshot) { if (snapshot.override) s.overrides[id] = snapshot.override; else delete s.overrides[id]; }
  });
  return get(id);
}

export const plain = (html = '') => html.replace(/<(br|\/p|\/li|\/h\d|\/tr)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

// ---------- encounter math (DMG 2024, "Combat Encounter Difficulty") ----------
/** XP budget per character × participants; monster XP summed plainly (no multiplier in 2024).
 *  Up to the Low budget = Low, up to Moderate = Moderate, up to High = High, above = beyond High. */
export function difficulty(enc: Pick<Encounter, 'combatants'>, lv: number[], system = DEFAULT_SYSTEM, party?: PoolEntry[]) {
  if (system === MAUSRITTER) return mausDiff(enc, party ?? lv.map(level => ({ level })), id => get(id));
  const xp = enc.combatants.filter(c => c.side === 'enemy').reduce((sum, c) => sum + (c.statblock ? get(c.statblock)?.meta?.xp ?? 0 : 0), 0);
  const budget = { low: 0, moderate: 0, high: 0 };
  for (const l of lv) for (const k of ['low', 'moderate', 'high'] as const) budget[k] += xpBudget[String(Math.min(20, Math.max(1, l)))][k];
  const rating = xp === 0 || !lv.length ? 'none' : xp <= budget.low ? 'low' : xp <= budget.moderate ? 'moderate' : xp <= budget.high ? 'high' : 'over';
  return { xp, budget, rating, levels: lv };
}
export type PoolEntry = { id: string; name: string; level: number; kind: 'pc' | 'player' | 'npc'; owner?: string; default: boolean; /** Mausritter: the values the encounter math needs */ mr?: MausFighter };
/** who can take part in an encounter: active player characters, players without a character (party level), NPC character sheets as allies */
export function encounterPool(c: Campaign, s = readState()): PoolEntry[] {
  const chars = (s.characters ?? []).filter(ch => ch.campaignId === c.id);
  const lvl = charLevel;
  const mr = (ch: Character) => (ch.system === MAUSRITTER ? { mr: mausFighter(ch) } : {});
  const pcs = chars.filter(ch => !ch.npcId && ch.status === 'active').map(ch => ({ id: ch.id, name: ch.name || 'Unbenannt', level: lvl(ch), kind: 'pc' as const, owner: ch.owner ?? undefined, default: true, ...mr(ch) }));
  const without = c.party.players.filter(p => !pcs.some(x => x.owner === p.user)).map(p => ({ id: 'user:' + p.user, name: p.character || p.user, level: p.level || c.startLevel || 1, kind: 'player' as const, owner: p.user, default: true }));
  const npcs = chars.filter(ch => ch.npcId && ch.status !== 'dead').map(ch => ({ id: ch.id, name: ch.name || 'NSC', level: lvl(ch), kind: 'npc' as const, default: false, ...mr(ch) }));
  return [...pcs, ...without, ...npcs];
}
/** levels of the characters fighting this encounter: the chosen participants, or by default the whole active party */
export function encounterParty(enc: Pick<Encounter, 'participants'>, c: Campaign, s = readState()) {
  const pool = encounterPool(c, s);
  return enc.participants ? pool.filter(p => enc.participants!.includes(p.id)) : pool.filter(p => p.default);
}
export function encounterLevels(enc: Pick<Encounter, 'participants'>, c: Campaign, s = readState()) {
  return encounterParty(enc, c, s).map(p => p.level);
}
/** difficulty in the campaign's own system */
export function campaignDifficulty(enc: Pick<Encounter, 'combatants' | 'participants'>, c: Campaign, s = readState()) {
  const party = encounterParty(enc, c, s);
  return difficulty(enc, party.map(p => p.level), c.ruleset, party);
}
export const charLevel = (ch: Pick<Character, 'classes'> & { level?: number }) => ch.level || ch.classes?.reduce((n, k) => n + (k.level ?? 0), 0) || 1;

// ---------- custom stat blocks (item kind "statblock") ----------
export const CR_XP: Record<string, number> = { '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000 };
const crNum = (cr = '0') => (cr.includes('/') ? Number(cr.split('/')[0]) / Number(cr.split('/')[1]) : Number(cr) || 0);
export const crPb = (cr?: string) => 2 + Math.max(0, Math.floor((Math.max(1, crNum(cr)) - 1) / 4));
const esc = (x: any) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sgn = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);
/** html in the same shape as the imported Monster Manual stat blocks, so peek, print and the tracker treat both alike */
export function statblockHtml(name: string, sb: any = {}) {
  const ab = sb.abilities ?? {};
  const pb = crPb(sb.cr);
  const saves: string[] = sb.saves ?? [];
  const row = (k: string, l: string) => { const v = Number(ab[k] ?? 10); const m = Math.floor((v - 10) / 2); return `<tr><th>${l}</th><td>${v}</td><td>${sgn(m)}</td><td>${sgn(m + (saves.includes(k) ? pb : 0))}</td></tr>`; };
  const head = '<thead><tr><th>Attribut</th><th>Wert</th><th>MOD</th><th>RW</th></tr></thead>';
  const line = (l: string, v: any) => (v ? `<p><strong>${l}</strong> ${esc(v)}</p>` : '');
  const md = (l: string, v: string) => (v?.trim() ? `<p class="monster-header">${l}</p>${marked.parse(v, { async: false })}` : '');
  const init = Math.floor((Number(ab.dex ?? 10) - 10) / 2) + (sb.initBonus ?? 0);
  return `<div class="stat-block custom-statblock"><h4>${esc(name)}</h4>
<p>${esc([sb.size, sb.type].filter(Boolean).join(' '))}${sb.alignment ? ', ' + esc(sb.alignment) : ''}</p>
<p><strong>RK</strong> ${esc(sb.ac ?? 10)} <strong>Initiative</strong> ${sgn(init)} (${10 + init})</p>
<p><strong>TP</strong> ${esc(sb.hp ?? 1)}${sb.hpFormula ? ` (${esc(sb.hpFormula)})` : ''}</p>
${line('Bewegungsrate', sb.speed)}
<div class="stats"><table class="physical abilities-saves">${head}<tbody>${row('str', 'STÄ')}${row('dex', 'GES')}${row('con', 'KON')}</tbody></table><table class="mental abilities-saves">${head}<tbody>${row('int', 'INT')}${row('wis', 'WEI')}${row('cha', 'CHA')}</tbody></table></div>
${line('Fertigkeiten', sb.skills)}${line('Resistenzen', sb.resistances)}${line('Immunitäten', sb.immunities)}${line('Ausrüstung', sb.gear)}${line('Sinne', sb.senses)}${line('Sprachen', sb.languages)}
<p><strong>HG</strong> ${esc(sb.cr ?? '0')} (EP ${CR_XP[sb.cr ?? '0'] ?? 0}; ÜB ${sgn(pb)})</p>
${md('Merkmale', sb.traits)}${md('Aktionen', sb.actions)}${md('Bonusaktionen', sb.bonus)}${md('Reaktionen', sb.reactions)}${md('Legendäre Aktionen', sb.legendary)}</div>`;
}
/** what encounters and the tracker read from a stat block */
export function statblockMeta(sb: any = {}) {
  const dex = Math.floor((Number(sb.abilities?.dex ?? 10) - 10) / 2);
  return { cr: sb.cr ?? '0', xp: CR_XP[sb.cr ?? '0'] ?? 0, ac: Number(sb.ac ?? 10), hp: Number(sb.hp ?? 1), init: dex + (sb.initBonus ?? 0), type: [sb.size, sb.type].filter(Boolean).join(' ') };
}

// ---------- dates ----------
/** normalise old shapes (weekday/nth, weekdays/nths + one time) to a list of slots */
export function seriesSlots(series: Series): Slot[] {
  if (series.slots?.length) return series.slots;
  const days = series.weekdays ?? [series.weekday ?? 0];
  const nths = series.type === 'monthly' ? series.nths ?? [series.nth ?? 1] : undefined;
  return days.map(weekday => ({ weekday, time: series.time ?? '19:00', ...(nths ? { nths } : {}) }));
}
export function seriesDates(series: Series, count = 4, from = new Date()) {
  const slots = seriesSlots(series);
  const out: string[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const pad = (n: number) => String(n).padStart(2, '0');
  for (let guard = 0; out.length < count && guard < 800; guard++) {
    d.setDate(d.getDate() + 1);
    const week = Math.ceil(d.getDate() / 7);
    const last = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7).getMonth() !== d.getMonth();
    // every slot on this weekday, in monthly mode only in its weeks (5 = last week of the month); each slot has its own time
    for (const s of slots.filter(x => x.weekday === d.getDay()).sort((a, b) => a.time.localeCompare(b.time))) {
      if (series.type === 'monthly' && !(s.nths ?? [1]).includes(week) && !(last && (s.nths ?? []).includes(5))) continue;
      if (out.length < count) out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${s.time}`);
    }
  }
  return out;
}
