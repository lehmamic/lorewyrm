import { createContext, useCallback, useContext, useEffect, useRef, useState, type RefObject, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

export type Lang = 'de' | 'en';
export type Role = 'dm' | 'player' | 'none';
export type L = Partial<Record<Lang, string>>;
export type IndexItem = { id: string; kind: string; name: L; aliases?: Record<string, string[]>; sub?: L; meta?: any; /** compendium entries and stat blocks: their rule system */ system?: string; campaignId?: string };

export const T = {
  de: {
    home: 'Übersicht', plot: 'Plot & NSCs', compendium: 'Kompendium', world: 'Welt', campaign: 'Kampagne', encounters: 'Begegnungen', sessions: 'Sessions', characters: 'Charaktere',
    search: 'Suchen… (⌘K)', dm: 'DM', player: 'Spieler', spell: 'Zauber', monster: 'Monster', item: 'Gegenstände', rule: 'Regeln', npc: 'NSC', doc: 'Kampagne',
    open: 'Öffnen', print: 'Als Karte drucken', agent: 'Assistent', ask: 'Frag den Assistenten…', send: 'Senden', newChat: 'Neuer Chat',
    level: 'Grad', cantrip: 'Zaubertrick', all: 'Alle', difficulty: 'Schwierigkeit', budget: 'Budget', add: 'Hinzufügen', run: 'Starten', round: 'Runde', next: 'Weiter',
    trivial: 'Trivial', low: 'Niedrig', moderate: 'Mittel', high: 'Hoch', deadly: 'Tödlich', over: 'Tödlich', none: '–', statblocks: 'Werteblöcke',
    vote: 'Abstimmen', propose: 'Gegenvorschlag', schedule: 'Fixieren', series: 'Serientermin', notifications: 'Benachrichtigungen', plan: 'Plan', log: 'Session-Log',
    relations: 'Beziehungen', location: 'Ort', motivation: 'Motivation', background: 'Hintergrund', secret: 'Verbirgt', rumors: 'Gerüchte', appearance: 'Aussehen', statblock: 'Wertekasten',
    loot: 'Beute', players: 'Spieler', npcs: 'NSCs', quests: 'Quests', parts: 'Teile', places: 'Orte', docs: 'Dokumente', back: 'Zurück',
  },
  en: {
    home: 'Overview', plot: 'Plot & NPCs', compendium: 'Compendium', world: 'World', campaign: 'Campaign', encounters: 'Encounters', sessions: 'Sessions', characters: 'Characters',
    search: 'Search… (⌘K)', dm: 'DM', player: 'Player', spell: 'Spells', monster: 'Monsters', item: 'Items', rule: 'Rules', npc: 'NPC', doc: 'Campaign',
    open: 'Open', print: 'Print as card', agent: 'Assistant', ask: 'Ask the assistant…', send: 'Send', newChat: 'New chat',
    level: 'Level', cantrip: 'Cantrip', all: 'All', difficulty: 'Difficulty', budget: 'Budget', add: 'Add', run: 'Run', round: 'Round', next: 'Next',
    trivial: 'Trivial', low: 'Low', moderate: 'Moderate', high: 'High', deadly: 'Deadly', over: 'Deadly', none: '–', statblocks: 'Stat blocks',
    vote: 'Vote', propose: 'Counter-proposal', schedule: 'Lock in', series: 'Recurring', notifications: 'Notifications', plan: 'Plan', log: 'Session log',
    relations: 'Relationships', location: 'Location', motivation: 'Motivation', background: 'Background', secret: 'Hides', rumors: 'Rumors', appearance: 'Appearance', statblock: 'Stat block',
    loot: 'Loot', players: 'Players', npcs: 'NPCs', quests: 'Quests', parts: 'Parts', places: 'Places', docs: 'Documents', back: 'Back',
  },
} as const;
export type TKey = keyof typeof T.de;

export type Settings = { agent: string; model: string; notifyWhatsapp: boolean; notifyEmail: boolean };
export const DEFAULT_SETTINGS: Settings = { agent: 'claude', model: 'sonnet', notifyWhatsapp: true, notifyEmail: false };
export type Toast = { text: string; undo?: () => void | Promise<void> };
type Ctx = {
  lang: Lang; setLang: (l: Lang) => void;
  /** role in the active campaign, derived from the logged-in user */
  role: Role;
  user: string; setUser: (u: string) => void; users: { id: string; name: string }[]; userName: (id: string) => string;
  surface: 'web' | 'studio';
  /** bump after every write: refetches lists, entities and the link index */
  rev: number; bump: () => void;
  toast: (t: Toast) => void;
  openPalette: (q?: string) => void;
  theme: 'dark' | 'light'; setTheme: (t: 'dark' | 'light') => void;
  /** per machine: which local agent CLI and model the Studio uses */
  settings: Settings; setSettings: (p: Partial<Settings>) => void;
  [k: string]: any;
  index: IndexItem[]; byId: Map<string, IndexItem>;
  peek: string | null; setPeek: (id: string | null) => void;
  agentOpen: boolean; setAgentOpen: (b: boolean) => void; askAgent: (prompt: string) => void; agentPrompt: string | null; clearAgentPrompt: () => void;
  context: string | null; setContext: (c: string | null) => void;
  campaignId: string; setCampaignId: (id: string) => void; campaigns: any[]; worlds: any[]; reloadMeta: () => void;
  campaign: any; world: any;
  /** rule system of the active campaign; the index only holds compendium entries of this system */
  system: string;
};
export const AppCtx = createContext<Ctx>(null as any);
export const useApp = () => useContext(AppCtx);
export const useT = () => { const { lang } = useApp(); return (k: TKey) => T[lang][k]; };
export const nm = (n: L | undefined, lang: Lang) => (n ? n[lang] ?? n.de ?? n.en ?? '' : '');

let currentUser = 'michael';
let currentCampaign = '';
export const setApiUser = (u: string) => { currentUser = u; };
export const setApiCampaign = (c: string) => { currentCampaign = c; };
export async function api<T = any>(url: string, init?: RequestInit & { json?: any }): Promise<T> {
  const r = await fetch(url, {
    ...init,
    method: init?.method ?? (init?.json ? 'POST' : 'GET'),
    headers: { 'x-user': currentUser, 'x-campaign': currentCampaign, ...(init?.json ? { 'content-type': 'application/json' } : {}) },
    body: init?.json ? JSON.stringify(init.json) : init?.body,
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `${r.status}`);
  return r.json();
}

/** manual order of sibling articles (field `order`), items without one keep the given fallback order after the sorted ones */
export const byOrder = (fallback: (a: any, b: any) => number = () => 0) => (a: any, b: any) => (a.order ?? 1e9) - (b.order ?? 1e9) || fallback(a, b);

export function useApi<T = any>(url: string | null, deps: any[] = []) {
  const { role, campaignId, user, rev } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    api<T>(url).then(d => live && setData(d)).catch(() => live && setData(null));
    return () => { live = false; };
  }, [url, role, campaignId, user, rev, tick, ...deps]);
  return [data, () => setTick(t => t + 1), setData] as const;
}

const cache = new Map<string, Promise<any>>();
export const clearEntityCache = () => cache.clear();
export function fetchEntity(id: string, role: Role | string) {
  const k = role + id;
  if (!cache.has(k)) cache.set(k, api(`/api/entity?id=${encodeURIComponent(id)}`).catch(() => null));
  return cache.get(k)!;
}

/** BCP 47 locale for the UI language; always format through Intl with this, never hardcode 'de-CH' */
export const locale = (lang: Lang) => (lang === 'de' ? 'de-CH' : 'en-GB');
export const fmtDate = (d: string, lang: Lang) =>
  new Date(d).toLocaleString(locale(lang), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** date only, e.g. «Sa., 7. Dez.» */
export const fmtDay = (d: string | Date, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat(locale(lang), opts).format(typeof d === 'string' ? new Date(d) : d);
/** numbers: grouping and decimal separator per locale. `fmtNum(1.5, lang, { maximumFractionDigits: 1 })` */
export const fmtNum = (n: number, lang: Lang, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale(lang), opts).format(n);
/** modifier with sign: +2, -1, +0 (D&D shows +0) */
export const fmtMod = (n: number, lang: Lang = 'de') => new Intl.NumberFormat(locale(lang), { signDisplay: 'always' }).format(n);
/** count with the right noun: plural(1, lang, ['Zusage', 'Zusagen']) → «1 Zusage». Uses Intl.PluralRules. */
export const plural = (n: number, lang: Lang, [one, other]: [string, string]) =>
  `${fmtNum(n, lang)}\u00a0${new Intl.PluralRules(locale(lang)).select(n) === 'one' ? one : other}`;
/** number + unit with a non-breaking space: unit(30, 'ft') → «30 ft» */
export const unit = (n: number | string, u: string) => `${n}\u00a0${u}`;

/** today as local YYYY-MM-DD (not UTC, unlike toISOString) */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** now as local YYYY-MM-DDTHH:MM, comparable with DateTimePicker values */
export const localNow = (d = new Date()) => `${localDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** UI state in the URL (deep-linkable): const [q, setQ] = useUrlState('q', ''). Empty / default values are removed from the URL; uses replace, so typing does not fill the history. */
export function useUrlState(key: string, fallback = ''): [string, (v: string) => void] {
  const [sp, setSp] = useSearchParams();
  const value = sp.get(key) ?? fallback;
  const set = useCallback((v: string) => setSp(prev => { const n = new URLSearchParams(prev); if (!v || v === fallback) n.delete(key); else n.set(key, v); return n; }, { replace: true }), [key, fallback, setSp]);
  return [value, set];
}

/** warn before closing / reloading the tab while there are unsaved changes. For in-app discards use `confirmAction`. */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}

/** modal / popover behaviour: focus moves in, Tab stays in (trap), Escape closes, focus returns on close. Put the ref on the dialog element. */
export function useDialog(ref: RefObject<HTMLElement | null>, onClose: () => void, opts: { trap?: boolean; initialFocus?: boolean } = {}) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []).filter(x => x.offsetParent !== null || x === document.activeElement);
    if (opts.initialFocus !== false && el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('[autofocus], [data-autofocus]') ?? focusables()[0] ?? el).focus?.();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab' || opts.trap === false || !el) return;
      const f = focusables(); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); if (prev && document.contains(prev)) prev.focus?.(); };
  }, []);
}

/** async action with pending state and error toast: const [busy, run] = useBusy(); onClick={() => run(() => api(...), 'Speichern fehlgeschlagen')}. Ignores calls while busy (no double submit). */
export function useBusy() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const live = useRef(true);
  const busyRef = useRef(false);
  useEffect(() => () => { live.current = false; }, []);
  const run = useCallback(async <R,>(fn: () => Promise<R>, errText = 'Das hat nicht geklappt'): Promise<R | undefined> => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try { return await fn(); }
    catch (e: any) { toast({ text: `${errText}: ${e?.message ?? e}. Bitte nochmals versuchen.` }); return undefined; }
    finally { busyRef.current = false; if (live.current) setBusy(false); }
  }, [toast]);
  return [busy, run] as const;
}

/** keyboard navigation for a suggestion list (combobox): returns the active index and a keydown handler for the input.
 *  ↑/↓ move, Enter picks the active item (or calls onEnter when none is active), Escape calls onEscape. */
export function useListNav<T>(items: T[], onPick: (item: T) => void, opts: { onEnter?: () => void; onEscape?: () => void } = {}) {
  const [active, setActive] = useState(-1);
  useEffect(() => { setActive(-1); }, [items.length]);
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); setActive(a => (a + 1) % items.length); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setActive(a => (a <= 0 ? items.length - 1 : a - 1)); }
    else if (e.key === 'Enter') { if (active >= 0 && items[active] !== undefined) { e.preventDefault(); onPick(items[active]); } else if (opts.onEnter) { e.preventDefault(); opts.onEnter(); } }
    else if (e.key === 'Escape' && opts.onEscape) { e.preventDefault(); opts.onEscape(); }
  };
  return { active, setActive, onKeyDown };
}

/** a change that can be undone from the toast: applies it, then offers «Rückgängig» which runs revert */
export async function withUndo(ctx: { toast: (t: Toast) => void; bump: () => void }, text: string, apply: () => any | Promise<any>, revert: () => any | Promise<any>) {
  await apply();
  ctx.bump();
  ctx.toast({ text, undo: async () => { await revert(); ctx.bump(); } });
}

/** in-app confirmation (no browser dialog): if (await confirmAction({ title, text, confirm: 'Beenden', danger: true })) … */
type ConfirmReq = { title: string; text?: string; confirm?: string; cancel?: string; danger?: boolean };
let confirmImpl: ((r: ConfirmReq) => Promise<boolean>) | null = null;
export const setConfirmImpl = (f: typeof confirmImpl) => { confirmImpl = f; };
export const confirmAction = (r: ConfirmReq) => (confirmImpl ? confirmImpl(r) : Promise.resolve(true));

/** cover for worlds and campaigns: a title image if there is one, else an aurora gradient from the hue */
export const cover = (hue: number, image?: string) => ({ ['--h' as any]: String(hue ?? 220), ...(image ? { backgroundImage: `linear-gradient(180deg, rgb(2 6 23 / .05), rgb(2 6 23 / .55)), url(${image})`, backgroundSize: 'cover', backgroundPosition: 'center', animation: 'none' } : {}) });
/** rule systems: one active at start, others visible as planned */
export const SYSTEMS: { id: string; label: string; status: 'active' | 'planned' }[] = [
  { id: 'D&D 2024', label: 'D&D 5.5e (2024)', status: 'active' },
  { id: 'Mausritter', label: 'Mausritter', status: 'active' },
  { id: 'Daggerheart', label: 'Daggerheart', status: 'planned' },
  { id: 'Shadowrun', label: 'Shadowrun', status: 'planned' },
];
export const systemLabel = (id?: string) => SYSTEMS.find(s => s.id === id)?.label ?? id ?? '';
/** official settings per system; editable list, plus free text for whatever is missing */
export const SETTINGS_BY_SYSTEM: Record<string, string[]> = {
  'D&D 2024': ['Forgotten Realms (Faerûn)', 'Eberron', 'Greyhawk', 'Exandria', 'Ravenloft', 'Planescape', 'Dragonlance', 'Spelljammer', 'Theros', 'Ravnica', 'Strixhaven'],
  Mausritter: ['Die Mäusekönigreiche', 'Grafschaft von Ek'],
  Daggerheart: [],
  Shadowrun: ['Sechste Welt'],
};
export const RULESETS = SYSTEMS.map(s => s.id);
export const DEFAULT_SYSTEM = 'D&D 2024';
export const MAUSRITTER = 'Mausritter';
/** one line per system for choosers */
export const SYSTEM_INFO: Record<string, string> = {
  'D&D 2024': 'Geführte Erstellung nach dem Spielerhandbuch 2024',
  Mausritter: 'Maus auswürfeln: Attribute, Hintergrund, Ausrüstung, Inventarplätze',
};
/** is an index entry usable in a campaign of this system (compendium and stat blocks carry a system, everything else fits all) */
export const inSystem = (i: { system?: string }, system: string) => !i.system || i.system === system;

/** weekday names (0 = Sunday) from Intl, not hardcoded */
export const weekdays = (lang: Lang = 'de') => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(lang), { weekday: 'long' }).format(new Date(2024, 0, 7 + i)));
export const WEEKDAYS = weekdays('de');
/** play rhythm: weekly or monthly, as a list of slots (weekday + time, monthly also the weeks; 5 = last week) */
export type Slot = { weekday: number; time: string; nths?: number[] };
export type Series = { type: 'weekly' | 'monthly'; slots?: Slot[]; weekdays?: number[]; nths?: number[]; weekday?: number; nth?: number; time?: string };
const list = (xs: string[], lang: Lang = 'de') => new Intl.ListFormat(locale(lang), { style: 'long', type: 'conjunction' }).format(xs);
export function seriesSlots(s: Series): Slot[] {
  if (s.slots?.length) return s.slots;
  const nths = s.type === 'monthly' ? s.nths ?? [s.nth ?? 1] : undefined;
  return (s.weekdays ?? [s.weekday ?? 0]).map(weekday => ({ weekday, time: s.time ?? '19:00', ...(nths ? { nths } : {}) }));
}
export function seriesText(s: Series) {
  const parts = seriesSlots(s).map(x => {
    const day = `${WEEKDAYS[x.weekday]}\u00a0${x.time}`;
    if (s.type === 'weekly') return day;
    const weeks = (x.nths ?? [1]).map(n => (n === 5 ? 'letzten' : `${n}.`));
    return `${list(weeks)} ${day}`;
  });
  return (s.type === 'weekly' ? 'Jede Woche: ' : 'Im Monat: ') + list(parts);
}
export const SETTINGS = SETTINGS_BY_SYSTEM['D&D 2024'];

/** resize an uploaded image in the browser and return it as a data URL (prototype storage) */
export function readImage(file: File, max = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.82));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** delete with undo: calls the delete endpoint, then offers to restore the returned snapshot */
export async function removeWithUndo(ctx: { toast: (t: Toast) => void; bump: () => void }, label: string, del: () => Promise<any>, restore: (r: any) => Promise<any>) {
  const r = await del();
  ctx.bump();
  ctx.toast({ text: `«${label}» gelöscht`, undo: async () => { await restore(r); ctx.bump(); } });
}
export const KIND_LABEL: Record<string, string> = { npc: 'NSC', doc: 'Kampagnen-Artikel', world: 'Welt-Artikel' };
export const DOC_TYPES: Record<string, string> = { part: 'Plot', scene: 'Szene', quest: 'Plot', place: 'Ort', note: 'Notiz', article: 'Artikel', plot: 'Plot', overview: 'Übersicht', log: 'Stand', cast: 'Besetzung', secret: 'Geheimwissen' };

/** article categories, same keys, labels and order as world-builder (`use-article-categories.ts`); icons in `components/Icon.tsx` */
export const ARTICLE_CATEGORIES: Record<string, string> = {
  general: 'Allgemein', geography: 'Geografie', settlement: 'Siedlung', building: 'Gebäude', country: 'Land', person: 'Person',
  organisation: 'Organisation', species: 'Spezies', culture: 'Kultur / Ethnie', religion: 'Religion', deity: 'Gottheit', myth: 'Mythos',
  tradition: 'Tradition', language: 'Sprache', title: 'Titel', profession: 'Beruf', military: 'Militär', formation: 'Militärische Formation',
  conflict: 'Konflikt', item: 'Gegenstand', material: 'Material', vehicle: 'Fahrzeug', technology: 'Technologie', spell: 'Zauber',
  'natural-law': 'Naturgesetz', condition: 'Zustand', document: 'Dokument', prose: 'Prosa', plot: 'Plot', 'session-report': 'Sitzungsbericht',
};
/** categories that only exist in campaigns, not in world-builder: «scene» and the session log */
export const CAMPAIGN_ONLY_CATEGORIES: Record<string, string> = { scene: 'Szene', log: 'Session-Log' };
/** campaign articles use the same categories plus the campaign-only ones */
export const DOC_CATEGORIES: Record<string, string> = { ...CAMPAIGN_ONLY_CATEGORIES, ...ARTICLE_CATEGORIES };
export const catLabel = (c?: string) => DOC_CATEGORIES[c ?? ''] ?? c ?? 'Artikel';
export const PLACE_CATEGORIES = ['geography', 'settlement', 'building', 'country'];
export const FACTION_CATEGORIES = ['organisation', 'military', 'religion', 'species', 'culture', 'country'];

/** world article status (review #73): label and meaning, shown on hover */
export const ARTICLE_STATUS: Record<string, string> = { canon: 'Freigegeben', draft: 'Entwurf', stub: 'Platzhalter', outdated: 'Veraltet' };
/** review #73: what each status means, shown on hover like the session status dots */
export const ARTICLE_STATUS_INFO: Record<string, string> = {
  canon: 'Gilt in der Welt. Spielleitungen und Agenten dürfen sich darauf verlassen.',
  draft: 'In Arbeit. Kann sich noch ändern, noch nicht verbindlich.',
  stub: 'Nur Titel oder ein Satz. Muss noch geschrieben werden.',
  outdated: 'Stimmt nicht mehr mit der Welt überein. Überarbeiten oder ersetzen.',
};
export const statusTip = (k?: string) => (k && ARTICLE_STATUS[k] ? `${ARTICLE_STATUS[k]}: ${ARTICLE_STATUS_INFO[k]}` : '');

/** where an entry opens as a full page. In the Studio it stays in the Studio (never the web app): campaign articles and
 *  NPCs are selected in their list, stat blocks in theirs, everything else gets a Studio page. */
export function entityPath(id: string, surface: 'web' | 'studio' | string, worldId?: string) {
  const e = encodeURIComponent(id);
  if (surface !== 'studio') return '/e/' + e;
  // review #111: a world article opens in the world's wiki, like campaign articles open in their list
  if (id.startsWith('world:') && worldId) return `/studio/write?world=${encodeURIComponent(worldId)}&sel=${e}`;
  if (id.startsWith('doc:')) return '/studio/plan/docs?sel=' + e;
  if (id.startsWith('npc:')) return '/studio/plan/npcs?sel=' + e;
  if (id.startsWith('statblock:')) return '/studio/plan/statblocks/' + e;
  return '/studio/e/' + e;
}
