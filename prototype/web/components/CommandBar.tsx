// Command bar ⌘P, modelled on Magpie's (Dg.AgentWorkspace docs/03-screens.md, "Command bar ⌘P"):
// fuzzy match, groups ordered by their best hit, prefixes, recents bonus, commands that take text switch to an input mode.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, BookOpen, CalendarDays, CornerDownLeft, FilePlus, Globe, LayoutDashboard, ListChecks, Map as MapIcon, Moon, PanelRight,
  Play, Plus, Settings, Sparkles, Swords, UserPlus, Users, Languages, ArrowRightLeft, type LucideIcon,
} from 'lucide-react';
import { api, cover, nm, useApi, useApp, entityPath, fmtDay, plural, useBusy, useDialog } from '../lib';
import { KindIcon } from './Icon';

type Item = { key: string; group: string; title: string; sub?: string; icon?: LucideIcon; kind?: string; hue?: number; image?: string; shortcut?: string; run: (full?: boolean) => void; score?: number; hits?: number[] };
type InputMode = { chip: string; placeholder: string; submit: (text: string) => void | Promise<void> };

const PREFIX: Record<string, string> = { '>': 'Befehle', '#': 'Kompendium', '@': 'Inhalte', '!': 'Sessions' };
const GROUP_OF_KIND: Record<string, string> = { spell: 'Kompendium', monster: 'Kompendium', item: 'Kompendium', rule: 'Kompendium', npc: 'Inhalte', doc: 'Inhalte', world: 'Inhalte' };

/** letters in order; word starts, consecutive letters and an early start score higher */
export function fuzzy(q: string, text: string): { score: number; hits: number[] } | null {
  if (!q) return { score: 0, hits: [] };
  const t = text.toLowerCase(), n = q.toLowerCase();
  let ti = 0, score = 0, prev = -2;
  const hits: number[] = [];
  for (const ch of n) {
    if (ch === ' ') continue;
    const i = t.indexOf(ch, ti);
    if (i < 0) return null;
    const wordStart = i === 0 || /[\s\-:'«(./]/.test(t[i - 1]);
    score += 1 + (wordStart ? 8 : 0) + (i === prev + 1 ? 5 : 0);
    hits.push(i); prev = i; ti = i + 1;
  }
  score -= hits[0] * 0.15;
  if (t.startsWith(n)) score += 20;
  return { score, hits };
}

function Highlight({ text, hits }: { text: string; hits?: number[] }) {
  if (!hits?.length) return <>{text}</>;
  const set = new Set(hits);
  return <>{[...text].map((c, i) => (set.has(i) ? <mark key={i}>{c}</mark> : c))}</>;
}

const RECENT_KEY = 'cmd-recent';
const recents = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); } catch { return []; } };
const remember = (key: string) => localStorage.setItem(RECENT_KEY, JSON.stringify([key, ...recents().filter(k => k !== key)].slice(0, 20)));

export function CommandBar({ initial = '', onClose }: { initial?: string; onClose: () => void }) {
  const ctx = useApp();
  const { index, lang, campaigns, campaign, world, worlds, surface, role, setPeek, setCampaignId, theme, setTheme, setLang, askAgent, setAgentOpen, agentOpen } = ctx;
  const nav = useNavigate();
  const [q, setQ] = useState(initial);
  const [sel, setSel] = useState(0);
  const [mode, setMode] = useState<InputMode | null>(null);
  const [text, setText] = useState('');
  const [mouse, setMouse] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [sess] = useApi<any>('/api/sessions');
  const [busy, run] = useBusy();
  // modal: Tab stays inside, focus returns on close; Escape leaves the text mode first, then closes.
  // Declared before the focus effect so it remembers the element that had focus before the bar opened.
  useDialog(box, () => (mode ? setMode(null) : onClose()), { trap: true, initialFocus: false });
  useEffect(() => { input.current?.focus(); }, [mode]);
  const studio = surface === 'studio';
  const leads = campaigns.some(c => c.myRole === 'dm');
  const writes = worlds.some(w => ['owner', 'contributor'].includes(w.myRole));

  const close = () => onClose();
  const go = (path: string) => () => { nav(path); close(); };
  const ask = (chip: string, placeholder: string, submit: InputMode['submit']) => () => { setMode({ chip, placeholder, submit }); setText(''); };

  const commands: Item[] = useMemo(() => {
    const c: (Item | false)[] = [
      // navigation
      ...(studio ? [
        { key: 'go:dashboard', group: 'Befehle', title: 'Gehe zu Dashboard', icon: LayoutDashboard, run: go('/studio') },
        leads && { key: 'go:plan', group: 'Befehle', title: 'Gehe zu Planung', sub: campaign?.name, icon: ListChecks, run: go('/studio/plan') },
        leads && { key: 'go:plot', group: 'Befehle', title: 'Gehe zu Plot & Graph', icon: MapIcon, run: go('/studio/plan/plot') },
        leads && { key: 'go:npcs', group: 'Befehle', title: 'Gehe zu NSCs', icon: Users, run: go('/studio/plan/npcs') },
        leads && { key: 'go:encounters', group: 'Befehle', title: 'Gehe zu Begegnungen', icon: Swords, run: go('/studio/plan/encounters') },
        { key: 'go:write', group: 'Befehle', title: 'Gehe zu Welten', icon: BookOpen, run: go('/studio/write') },
        { key: 'go:party', group: 'Befehle', title: 'Gehe zu Charaktere der Kampagne', sub: campaign?.name, icon: Users, run: go('/studio/party') },
        { key: 'go:mychars', group: 'Befehle', title: 'Gehe zu Meine Charaktere', icon: Users, run: go('/studio/characters') },
        { key: 'go:compendium', group: 'Befehle', title: 'Gehe zu Kompendium', sub: campaign?.name, icon: BookOpen, run: go('/studio/compendium/spell') },
        leads && { key: 'go:run', group: 'Befehle', title: 'Session leiten', icon: Play, run: go('/studio/session') },
        { key: 'go:web', group: 'Befehle', title: 'Wechseln zur Web-App', icon: ArrowRightLeft, run: go('/') },
      ] : [
        { key: 'go:home', group: 'Befehle', title: 'Gehe zu Start', icon: LayoutDashboard, run: go('/') },
        { key: 'go:sessions', group: 'Befehle', title: 'Gehe zu Sessions', icon: CalendarDays, run: go('/sessions') },
        { key: 'go:char', group: 'Befehle', title: role === 'dm' ? 'Gehe zu Gruppe' : 'Gehe zu Mein Charakter', icon: Users, run: go('/characters') },
        { key: 'go:compendium', group: 'Befehle', title: 'Gehe zu Kompendium', icon: BookOpen, run: go('/compendium/spell') },
        world && { key: 'go:world', group: 'Befehle', title: `Gehe zu ${world.name}`, icon: Globe, run: go('/worlds/' + world.id.slice(2)) },
        { key: 'go:worlds', group: 'Befehle', title: 'Gehe zu Alle Welten', icon: Globe, run: go('/worlds') },
        (leads || writes) && { key: 'go:studio', group: 'Befehle', title: 'Wechseln zum Studio', icon: ArrowRightLeft, run: go('/studio') },
      ]),
      { key: 'go:settings', group: 'Befehle', title: 'Einstellungen', icon: Settings, shortcut: '⌘,', run: go((studio ? '/studio' : '') + '/settings') },
      studio && { key: 'go:agent-settings', group: 'Befehle', title: 'Agent wählen', sub: 'Einstellungen › Agent', icon: Sparkles, run: go('/studio/settings/agent') },
      // create (studio, with rights)
      ...(studio && leads ? [
        { key: 'new:npc', group: 'Befehle', title: 'Neuer NSC…', sub: campaign?.name, icon: UserPlus, run: ask(`Neuer NSC in ${campaign?.name}`, 'Name des NSC', async t => { const e = await api('/api/items', { json: { kind: 'npc', name: t, campaignId: campaign.id } }); ctx.bump(); nav('/studio/plan/npcs'); setPeek(e.id); ctx.toast({ text: `«${t}» angelegt` }); close(); }) },
        { key: 'new:doc', group: 'Befehle', title: 'Neue Szene…', sub: campaign?.name, icon: FilePlus, run: ask(`Neue Szene in ${campaign?.name}`, 'Titel der Szene', async t => { const e = await api('/api/items', { json: { kind: 'doc', category: 'scene', name: t, campaignId: campaign.id, body: '' } }); ctx.bump(); nav('/studio/plan/docs'); setPeek(e.id); ctx.toast({ text: `«${t}» angelegt` }); close(); }) },
        { key: 'new:session', group: 'Befehle', title: 'Neue Session…', sub: campaign?.name, icon: CalendarDays, run: ask(`Neue Session in ${campaign?.name}`, 'Titel, z. B. Session 3: Ruine im Wald', async t => { const s = await api('/api/sessions', { json: { title: t } }); ctx.bump(); nav('/studio/plan?s=' + encodeURIComponent(s.id)); close(); }) },
        { key: 'new:encounter', group: 'Befehle', title: 'Neue Begegnung…', sub: campaign?.name, icon: Swords, run: ask(`Neue Begegnung in ${campaign?.name}`, 'Titel der Begegnung', async t => { const e = await api('/api/encounters', { json: { title: t } }); ctx.bump(); nav('/studio/plan/encounters/' + encodeURIComponent(e.id)); close(); }) },
      ] : []),
      studio && writes && { key: 'new:article', group: 'Befehle', title: 'Neuer Welt-Artikel…', sub: world?.name, icon: FilePlus, run: ask(`Neuer Artikel in ${(worlds.find(w => ['owner', 'contributor'].includes(w.myRole)) ?? world)?.name}`, 'Titel des Artikels', async t => { const w = worlds.find(x => ['owner', 'contributor'].includes(x.myRole)); const e = await api('/api/items', { json: { kind: 'world', name: t, worldId: w.id, status: 'draft', parent: 'world:index', body: '' } }); ctx.bump(); nav('/studio/write?world=' + encodeURIComponent(w.id)); setPeek(e.id); close(); }) },
      studio && { key: 'new:campaign', group: 'Befehle', title: 'Neue Kampagne', icon: Plus, run: go('/studio/new/campaign') },
      studio && { key: 'new:world', group: 'Befehle', title: 'Neue Welt', icon: Plus, run: go('/studio/new/world') },
      // agent
      studio && { key: 'agent:ask', group: 'Befehle', title: 'Agent fragen…', icon: Sparkles, run: ask('Agent fragen', 'Frage oder Auftrag an den Agenten', t => { askAgent(t); close(); }) },
      studio && { key: 'agent:toggle', group: 'Befehle', title: agentOpen ? 'Agent ausblenden' : 'Agent einblenden', icon: PanelRight, run: () => { setAgentOpen(!agentOpen); close(); } },
      // appearance
      { key: 'ui:theme', group: 'Befehle', title: theme === 'dark' ? 'Helles Design' : 'Dunkles Design', icon: Moon, run: () => { setTheme(theme === 'dark' ? 'light' : 'dark'); close(); } },
      { key: 'ui:lang', group: 'Befehle', title: lang === 'de' ? 'Sprache: English' : 'Sprache: Deutsch', icon: Languages, run: () => { setLang(lang === 'de' ? 'en' : 'de'); close(); } },
    ];
    return c.filter(Boolean) as Item[];
  }, [studio, leads, writes, campaign?.id, world?.id, theme, lang, agentOpen, role]);

  const campaignItems: Item[] = campaigns.filter(c => !studio || c.myRole === 'dm').map(c => ({
    key: 'camp:' + c.id, group: 'Kampagnen', title: c.name, sub: `${c.world?.name ?? 'Ohne Welt'} · ${c.myRole === 'dm' ? 'Spielleitung' : 'Spieler'}${c.id === campaign?.id ? ' · aktiv' : ''}`, hue: c.hue,
    run: () => { setCampaignId(c.id); close(); },
  }));
  const sessionItems: Item[] = (sess?.sessions ?? []).map((s: any) => ({
    key: 'sess:' + s.id, group: 'Sessions', title: s.title, sub: s.date ? fmtDay(s.date, lang, { day: 'numeric', month: 'short' }) : s.status === 'polling' ? 'Terminumfrage' : 'ohne Termin', icon: CalendarDays,
    run: () => { nav(studio && role === 'dm' ? '/studio/plan?s=' + encodeURIComponent(s.id) : '/sessions'); close(); },
  }));
  const entityItems: Item[] = useMemo(() => index.map(i => ({
    key: i.id, group: GROUP_OF_KIND[i.kind] ?? 'Inhalte', title: nm(i.name, lang), sub: [lang === 'de' && i.name.en !== i.name.de ? i.name.en : '', nm(i.sub, lang).slice(0, 50)].filter(Boolean).join(' · '), kind: i.kind,
    run: (full?: boolean) => { full ? nav(entityPath(i.id, surface)) : setPeek(i.id); close(); },
  })), [index, lang]);

  const all = [...commands, ...campaignItems, ...sessionItems, ...entityItems];
  const prefix = q[0] in PREFIX ? q[0] : '';
  const query = (prefix ? q.slice(1) : q).trim();
  const results = useMemo(() => {
    if (!query && !prefix) {
      // empty: the next session, then recently picked
      const next = sessionItems.find(s => !/Gespielt/.test(s.sub ?? '') && (sess?.sessions ?? []).find((x: any) => 'sess:' + x.id === s.key)?.status !== 'played');
      const rec = recents().map(k => all.find(i => i.key === k)).filter(Boolean) as Item[];
      return [{ group: 'Zuletzt', items: [...(next ? [{ ...next, group: 'Zuletzt', sub: 'Nächste Session · ' + next.sub }] : []), ...rec.filter(r => r.key !== next?.key)].slice(0, 8) }];
    }
    const pool = prefix ? all.filter(i => i.group === PREFIX[prefix]) : all;
    const rec = recents();
    const scored = pool.map(i => {
      const m = fuzzy(query, i.title) ?? (query.length > 2 ? fuzzy(query, i.sub ?? '') && { score: 1, hits: [] } : null);
      if (!m) return null;
      const r = rec.indexOf(i.key);
      return { ...i, score: m.score + (r >= 0 ? 12 - r * 0.4 : 0), hits: m.hits };
    }).filter(Boolean) as Item[];
    const groups = new Map<string, Item[]>();
    for (const i of scored.sort((a, b) => b.score! - a.score!)) groups.set(i.group, [...(groups.get(i.group) ?? []), i]);
    return [...groups.entries()].map(([group, items]) => ({ group, items: prefix ? items.slice(0, 30) : items.slice(0, 5) }))
      .sort((a, b) => b.items[0].score! - a.items[0].score!);
  }, [q, all.length, sess]);
  const flat = results.flatMap(g => g.items);
  useEffect(() => setSel(0), [q]);
  const pick = (i: Item | undefined, full = false) => { if (!i) return; remember(i.key); i.run(full); };
  const submit = (t: string) => { if (mode && t && !busy) run(async () => { await mode.submit(t); }, 'Anlegen fehlgeschlagen'); };

  return (
    <div className="palette-bg" onMouseDown={close}>
      <div ref={box} className="palette cmd" role="dialog" aria-modal="true" aria-label="Befehlsleiste" onMouseDown={e => e.stopPropagation()} onMouseMove={() => setMouse(true)}>
        <div className="palette-input">
          {mode ? <>
            <button type="button" className="icon-btn sm" aria-label="Zurück zur Suche" onClick={() => setMode(null)}><ArrowLeft size={14} /></button>
            <span className="cmd-chip">{mode.chip}</span>
            <input ref={input} name="command-text" autoComplete="off" value={text} placeholder={mode.placeholder.endsWith('…') ? mode.placeholder : mode.placeholder + '…'} aria-label={mode.chip}
              readOnly={busy} aria-busy={busy} onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit(text.trim()); } }} />
          </> : <>
            <span className="cmd-glyph">⌘P</span>
            <input ref={input} type="search" name="command-search" autoComplete="off" spellCheck={false} value={q} role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={flat[sel] ? 'cmd-' + sel : undefined}
              placeholder="Suchen oder Befehl eingeben… ( > Befehle · # Kompendium · @ Inhalte · ! Sessions )" aria-label="Suchen oder Befehl"
              onChange={e => { setQ(e.target.value); setMouse(false); }}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(s + 1, flat.length - 1)); setMouse(false); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(s - 1, 0)); setMouse(false); }
                if (e.key === 'Enter') { e.preventDefault(); pick(flat[sel], e.metaKey); }
              }} />
            {prefix && <span className="cmd-chip">{PREFIX[prefix]}</span>}
          </>}
        </div>
        {!mode && (
          <>
            {!q && <div className="cmd-hints">{Object.entries(PREFIX).map(([p, l]) => <button type="button" key={p} onClick={() => { setQ(p); input.current?.focus(); }}><kbd>{p}</kbd> {l}</button>)}</div>}
            <ul id="cmd-list" role="listbox" aria-label="Ergebnisse">
              {results.map(g => g.items.length > 0 && (
                <li key={g.group} role="presentation">
                  <div className="cmd-group">{g.group}</div>
                  <ul role="presentation">
                    {g.items.map(i => {
                      const n = flat.indexOf(i);
                      const I = i.icon;
                      return (
                        <li key={i.key} id={'cmd-' + n} role="option" aria-selected={n === sel} className={n === sel ? 'sel' : ''}
                          onMouseMove={() => mouse && setSel(n)} onClick={e => pick(i, e.metaKey)}>
                          {i.kind ? <KindIcon kind={i.kind} /> : i.hue !== undefined ? <span className="cover-dot sm" style={cover(i.hue, i.image)} /> : I ? <span className="cmd-icon"><I size={14} /></span> : null}
                          <span className="cmd-title"><Highlight text={i.title} hits={i.hits} /></span>
                          {i.sub && <span className="muted xs ellipsis">{i.sub}</span>}
                          <span className="grow" />
                          {i.shortcut && <kbd>{i.shortcut}</kbd>}
                          {n === sel && <CornerDownLeft size={13} className="muted" />}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
              {flat.length === 0 && <li role="presentation" className="muted small pad">Nichts gefunden.</li>}
            </ul>
          </>
        )}
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{mode ? (busy ? 'Legt an…' : '') : q ? (flat.length ? plural(flat.length, lang, ['Treffer', 'Treffer']) : 'Nichts gefunden.') : ''}</div>
        <div className="palette-foot">
          {mode ? <><span><kbd>↵</kbd> {busy ? 'Legt an…' : 'anlegen'}</span><span><kbd>Esc</kbd> zurück</span></>
            : <><span><kbd>↑</kbd><kbd>↓</kbd> wählen</span><span><kbd>↵</kbd> öffnen</span><span><kbd>⌘</kbd><kbd>↵</kbd> ganze Seite</span><span><kbd>Esc</kbd> schliessen</span><span className="grow" /><span className="num">{plural(flat.length, lang, ['Treffer', 'Treffer'])}</span></>}
        </div>
      </div>
    </div>
  );
}
