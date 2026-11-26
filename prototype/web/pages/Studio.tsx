// Agent app (Studio): the DM's and world authors' workbench, organised in modes like Magpie (Dashboard, Desk, Focus):
// Dashboard · Planung · Worldwriting · Session leiten. Everything can be done by hand (full CRUD); the agent sits beside it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, GripVertical, BookMarked, BookOpen, CalendarDays, Check, ChevronRight, Clapperboard, Undo2, CircleDot, Pencil, FileText, Globe, LayoutDashboard, ListChecks, Map as MapIcon, NotebookPen, PanelRight, Play, Plus, UserRound, Repeat, Save, Search, Sparkles, Swords, Trash2, Users, Vote, Wand2, X, ChevronDown, ChevronsDownUp, ChevronsUpDown, Minus } from 'lucide-react';
import { Shield as ShieldIcon } from 'lucide-react';
import { api, byOrder, catLabel, confirmAction, cover, entityPath, fmtDate, fmtDay, fmtNum, nm, plural, removeWithUndo, seriesText, systemLabel, useApi, useApp, useUnsavedGuard, useUrlState, withUndo, ARTICLE_STATUS, ARTICLE_STATUS_INFO, statusTip } from '../lib';
import { MetaEditor } from '../components/MetaEditor';
import { AgentChat } from '../components/Agent';
import { EntityView } from '../components/Entity';
import { ItemEditor, MdEditor } from '../components/Editor';
import { sessionScenes, startScene } from '../components/SceneGraph';
import { KindIcon } from '../components/Icon';
import { StatBlocks } from '../components/StatBlock';
import { Ref, Rich, md } from '../components/Rich';
import { CampaignSwitcher, Peek, WorldSwitcher } from '../components/Shell';
import { ProfileMenu } from '../components/Profile';
import { NotificationBell } from '../components/Notifications';
import { SettingsPage } from './Settings';
import { Campaign } from './Campaign';
import { Encounters } from './Encounters';
import { NewCampaign, NewWorld } from './Create';
import { Compendium } from './Compendium';
import { CampaignMembers, WorldMembers } from './Members';
import { PartyCharacters } from './Party';
import { Sessions } from './Sessions';
import { CharacterBuilder, CharacterList, CharacterSheet, NewCharacter } from './CharacterPages';
import { Select } from '../components/Select';
import { DateTimePicker } from '../components/DateTimePicker';

export function StudioShell() {
  const ctx = useApp();
  const { role, campaigns, worlds, setCampaignId, agentOpen, setAgentOpen, peek, campaign } = ctx;
  const loc = useLocation();
  const nav = useNavigate();
  const area = loc.pathname.split('/')[2] || 'dashboard';
  // three areas (review #12): Dashboard across everything, Kampagnen (plan or run one campaign), Worldbuilding (one world)
  // campaign modes: Planen, Leiten, Mitglieder for the DM; Charaktere and Kompendium (rule-system specific, review #55) for everyone in it
  const dmOnly = area === 'plan' || area === 'session' || area === 'members';
  // players open their campaigns here too: Sessions, Charaktere, Kompendium, with player rights (agent included)
  const inCampaign = dmOnly || area === 'party' || area === 'compendium' || area === 'sessions';
  const inWorld = area === 'write' || area === 'world-members';
  const [editing, setEditing] = useState<null | 'campaign' | 'world'>(null);
  // the studio works on campaigns I lead; switch to one if the active campaign is one I only play in
  // DM modes in a campaign I only play in: go to the player view of the same campaign
  useEffect(() => { if (dmOnly && campaign && campaign.myRole !== 'dm') nav('/studio/sessions', { replace: true }); else if (area === 'sessions' && campaign?.myRole === 'dm') nav('/studio/plan', { replace: true }); }, [campaign?.id, campaign?.myRole, area]);
  const leads = campaigns.some(c => c.myRole === 'dm');
  const member = campaigns.some(c => c.myRole === 'dm' || c.myRole === 'player');
  const myWorlds = worlds.filter(w => ['owner', 'contributor'].includes(w.myRole));
  const wid = new URLSearchParams(loc.search).get('world') ?? (ctx.world && myWorlds.some(w => w.id === ctx.world.id) ? ctx.world.id : myWorlds[0]?.id);
  const world = myWorlds.find(w => w.id === wid);
  const areas: [string, string, any, boolean][] = [
    ['/studio', 'Dashboard', LayoutDashboard, area === 'dashboard'],
    ...(member ? [[campaign?.myRole === 'dm' ? '/studio/plan' : '/studio/sessions', 'Kampagnen', Swords, inCampaign]] as any : []),
    ...(myWorlds.length ? [['/studio/write', 'Welten', Globe, inWorld]] as any : []),
    // my characters across systems (review #53); the compendium moved into the campaign, it depends on the rule system (review #55)
    ['/studio/characters', 'Meine Charaktere', Users, area === 'characters'],
  ];
  return (
    <div className={'studio' + (agentOpen ? ' with-dock' : '') + (peek ? ' with-peek' : '')}>
      <div className="studio-head">
        <header className="studio-top">
          <div className="brand"><span className="logo">DM</span><b>Studio</b></div>
          <nav className="studio-tabs">{areas.map(([to, label, I, on]) => <Link key={to} to={to} className={on ? 'active' : ''}><I size={15} /> {label}</Link>)}</nav>
          <span className="grow" />
          <button type="button" className="cmd-trigger wide" aria-keyshortcuts="Meta+P" onClick={() => ctx.openPalette()}><Search size={15} /><span className="grow">Suchen oder Befehl…</span><kbd>⌘P</kbd></button>
          <NotificationBell />
          <ProfileMenu compact settingsPath="/studio/settings" />
        </header>
        {/* context bar (review #13): the campaign or world is a sub-selection, set apart from the areas above */}
        {inCampaign && campaign && (
          <div className="context-bar">
            <span className="context-label">Kampagne</span>
            <div className="studio-switcher"><CampaignSwitcher base={loc.pathname} compact /></div>
            <div className="seg mode-seg">
              {campaign.myRole === 'dm' ? <>
                <ModeLink to={lastPlan(campaign.id)} on={area === 'plan'}><ListChecks size={14} /> Planen</ModeLink>
                <ModeLink to="/studio/session" on={area === 'session'}><Play size={14} /> Leiten</ModeLink>
              </> : <ModeLink to="/studio/sessions" on={area === 'sessions'}><CalendarDays size={14} /> Sessions</ModeLink>}
              <ModeLink to="/studio/party" on={area === 'party'}><UserRound size={14} /> Charaktere</ModeLink>
              <ModeLink to="/studio/compendium/spell" on={area === 'compendium'}><BookMarked size={14} /> Kompendium</ModeLink>
              {campaign.myRole === 'dm' && <ModeLink to="/studio/members" on={area === 'members'}><Users size={14} /> Mitglieder</ModeLink>}
            </div>
            <span className="grow" />
            <span className="muted xs">{systemLabel(campaign.ruleset)} · {campaign.kind === 'oneshot' ? 'One-Shot' : 'Kampagne'}{campaign.myRole !== 'dm' && ' · '}</span>
            {campaign.myRole !== 'dm' && <span className="role-pill player tip tip-left" data-tip="Du spielst hier mit. Du und der Assistent seht nur, was Spieler sehen dürfen.">Spieler</span>}
            {campaign.myRole === 'dm' && <button className="btn small ghost" onClick={() => setEditing('campaign')}><Pencil size={13} /> Kampagne bearbeiten</button>}
          </div>
        )}
        {inWorld && world && (
          <div className="context-bar">
            <span className="context-label">Welt</span>
            <div className="studio-switcher"><WorldSwitcher worldId={world.id} onSelect={id => nav('/studio/write?world=' + encodeURIComponent(id))} /></div>
            <div className="seg mode-seg">
              <ModeLink to={'/studio/write?world=' + encodeURIComponent(world.id)} on={area === 'write'}><BookOpen size={14} /> Wiki</ModeLink>
              <ModeLink to={'/studio/world-members?world=' + encodeURIComponent(world.id)} on={area === 'world-members'}><Users size={14} /> Mitglieder</ModeLink>
              <button type="button" disabled title="Später"><MapIcon size={14} /> Karten</button>
            </div>
            <span className="grow" />
            <span className="muted xs">{world.kind === 'published' ? `Offizielles Setting · ${(world.systems ?? []).map(systemLabel).join(', ')}` : 'Eigene Welt'} · {world.myRole === 'owner' ? 'Owner' : 'Contributor'}</span>
            <button className="btn small ghost" onClick={() => setEditing('world')}><Pencil size={13} /> Welt bearbeiten</button>
          </div>
        )}
      </div>
      <main className="studio-main">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="plan/*" element={<Plan />} />
          <Route path="write/*" element={<Write wid={world?.id} />} />
          <Route path="session/:sid?" element={<RunSession />} />
          <Route path="members" element={<CampaignMembers />} />
          <Route path="party" element={<PartyCharacters />} />
          <Route path="sessions" element={<Sessions />} />
          <Route path="world-members" element={<WorldMembers worldId={world?.id} />} />
          <Route path="characters" element={<CharacterList />} />
          <Route path="characters/new" element={<NewCharacter />} />
          <Route path="characters/:id" element={<CharacterSheet />} />
          <Route path="characters/:id/build" element={<CharacterBuilder />} />
          <Route path="new/campaign" element={<NewCampaign />} />
          <Route path="new/world" element={<NewWorld />} />
          <Route path="settings/:section?" element={<SettingsPage />} />
          <Route path="compendium/:kind?/*" element={<Compendium base="/studio/compendium" system={campaign?.ruleset} campaignName={campaign?.name} />} />
          <Route path="e/:id" element={<StudioEntityPage />} />
        </Routes>
      </main>
      {peek && <Peek />}
      {agentOpen && <AgentChat area={area} onClose={() => setAgentOpen(false)} />}
      {!agentOpen && <button className="agent-fab" onClick={() => setAgentOpen(true)}><Sparkles size={16} /> Assistent</button>}
      {editing === 'campaign' && campaign && <MetaEditor kind="campaign" item={campaign} onClose={() => setEditing(null)} />}
      {editing === 'world' && world && <MetaEditor kind="world" item={world} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** a mode in the context bar: a real link (Cmd-click, middle-click), highlighted by area rather than exact path */
function ModeLink({ to, on, children }: { to: string; on: boolean; children: ReactNode }) {
  return <NavLink to={to} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>{children}</NavLink>;
}

/** a full page for an entry inside the Studio, so links never lead into the web app */
function StudioEntityPage() {
  const { id } = useParams();
  return <div className="page"><EntityView id={decodeURIComponent(id!)} /></div>;
}

// ---------------- Dashboard ----------------
function Dashboard() {
  const { lang, userName, user, setCampaignId, askAgent } = useApp();
  const [o] = useApi<any>('/api/studio/overview');
  if (!o) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const upcoming = o.lead.flatMap((c: any) => c.sessions.filter((s: any) => s.status !== 'played').map((s: any) => ({ ...s, camp: c }))).sort((a: any, b: any) => (a.date ?? '9').localeCompare(b.date ?? '9'));
  const tasks = upcoming.flatMap((s: any) => s.openTasks.map((t: any) => ({ ...t, s })));
  return (
    <div className="page wide" style={{ maxWidth: 1240 }}>
      <div className="page-head"><div><div className="muted small">Studio</div><h1>Guten Tag, {userName(user)}</h1></div><span className="grow" />
        <Link className="btn" to="/studio/new/world"><Plus size={14} /> Neue Welt</Link>
        <Link className="btn primary" to="/studio/new/campaign"><Plus size={14} /> Neue Kampagne</Link>
      </div>
      <div className="dash-grid">
        <section>
          <div className="section-title">Ich leite</div>
          <div className="lead-grid">
            {o.lead.map((c: any) => {
              const next = c.sessions.find((s: any) => s.status !== 'played');
              const open = c.sessions.reduce((n: number, s: any) => n + s.openTasks.length, 0);
              return (
                <Link key={c.id} className="lead-card" to="/studio/plan" onClick={() => setCampaignId(c.id)}>
                  <span className="cover strip" style={cover(c.hue, c.image)}><b>{c.name}</b><span className="xs">{c.world?.name ?? 'Ohne Welt'} · {c.kind === 'oneshot' ? 'One-Shot' : c.status === 'planning' ? 'In Planung' : 'Aktiv'}</span></span>
                  <span className="lead-body">
                    <span className="small">{next ? <>{next.date ? <CalendarDays size={13} /> : <Vote size={13} />} {next.title}{next.date ? ` · ${fmtDate(next.date, lang)}` : ' · Umfrage'}</> : <span className="muted">Keine Session geplant</span>}</span>
                    <span className="muted xs">{plural(c.party.players.length, lang, ['Spieler', 'Spieler'])} · {plural(open, lang, ['offene Aufgabe', 'offene Aufgaben'])}</span>
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="section-title">Ich schreibe mit</div>
          <div className="lead-grid">
            {o.write.map((w: any) => (
              <Link key={w.id} className="lead-card" to={'/studio/write?world=' + encodeURIComponent(w.id)}>
                <span className="cover strip" style={cover(w.hue, w.image)}><b>{w.name}</b><span className="xs">{w.myRole === 'owner' ? 'Owner' : 'Contributor'} · {w.kind === 'own' ? 'Eigene Welt' : 'Setting'}</span></span>
                <span className="lead-body"><span className="small">{plural(w.articles, lang, ['Artikel', 'Artikel'])} · {fmtNum(w.drafts, lang)} nicht freigegeben</span><span className="muted xs">Owner {userName(w.owner)}{w.contributors.length ? ` · Contributors ${w.contributors.map(userName).join(', ')}` : ''}</span></span>
              </Link>
            ))}
          </div>
          {o.play.length > 0 && <>
            <div className="section-title">Ich spiele mit</div>
            {o.play.map((c: any) => (
              <Link key={c.id} className="campaign-row" to="/studio/sessions" onClick={() => setCampaignId(c.id)}>
                <span className="cover-dot" style={cover(c.hue, c.image)} />
                <span className="grow"><b>{c.name}</b><span className="muted xs" style={{ display: 'block' }}>{c.world?.name ?? 'Ohne Welt'} · Spielleitung {c.dms.map(userName).join(', ')} · als Spieler</span></span>
              </Link>
            ))}
          </>}
        </section>
        <aside>
          <section className="panel">
            <div className="panel-title"><CalendarDays size={15} /> Kommende Sessions</div>
            {upcoming.length === 0 && <div className="muted small">Keine</div>}
            {upcoming.map((s: any) => (
              <Link key={s.id} className="row-btn" to={'/studio/plan?s=' + encodeURIComponent(s.id)} onClick={() => setCampaignId(s.camp.id)}>
                <span className="cover-dot sm" style={cover(s.camp.hue, s.camp.image)} /> <span className="grow ellipsis">{s.title}</span><span className="muted">{s.date ? fmtDate(s.date, lang) : 'Umfrage'}</span>
              </Link>
            ))}
          </section>
          <section className="panel" style={{ marginTop: 14 }}>
            <div className="panel-title"><ListChecks size={15} /> Offene Vorbereitung</div>
            {tasks.length === 0 && <div className="muted small">Alles erledigt.</div>}
            {tasks.slice(0, 8).map((t: any) => (
              <div key={t.id} className="task-mini"><CircleDot size={13} /> <span className="grow">{t.text}<span className="muted xs" style={{ display: 'block' }}>{t.s.camp.name} · {t.s.title}</span></span>
                <button type="button" className="icon-btn sm" title="Dem Agenten geben" aria-label={`«${t.text}» dem Agenten geben`} onClick={() => { setCampaignId(t.s.camp.id); askAgent(`Übernimm diese Vorbereitungsaufgabe für «${t.s.title}»: ${t.text}. Zeig mir den Entwurf, bevor du etwas anlegst.`); }}><Wand2 size={13} /></button>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}

// ---------------- Planung ----------------
/** review #90: «Planen» returns to the page and entry that was open before «Leiten» */
const remember = (k: string, v: string | null) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch { /* */ } };
const recall = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const lastPlan = (campaignId: string) => recall('plan-last:' + campaignId) ?? '/studio/plan';

function Plan() {
  const loc = useLocation();
  const { campaignId } = useApp();
  useEffect(() => { remember('plan-last:' + campaignId, loc.pathname + loc.search); }, [loc.pathname, loc.search, campaignId]);
  const subs: [string, string, any][] = [['', 'Sessions', CalendarDays], ['plot', 'Plot & Graph', MapIcon], ['npcs', 'NSCs', Users], ['statblocks', 'Werteblöcke', ShieldIcon], ['docs', 'Plots, Szenen, Artikel', FileText], ['encounters', 'Begegnungen', Swords]];
  return (
    <div className="plan">
      <nav className="subnav">
        {subs.map(([to, label, I]) => <NavLink key={to} to={'/studio/plan' + (to ? '/' + to : '')} end={!to}><I size={15} /> {label}</NavLink>)}
      </nav>
      <div className="plan-body">
        <Routes>
          <Route index element={<SessionPlanner />} />
          <Route path="plot/:phase?" element={<Campaign base="/studio/plan/plot" encBase="/studio/plan/encounters" />} />
          <Route path="npcs" element={<CrudList kind="npc" title="NSCs" />} />
          <Route path="statblocks/:id?" element={<StatBlocks base="/studio/plan/statblocks" />} />
          <Route path="docs" element={<CrudList kind="doc" title="Plots, Szenen, Artikel" />} />
          <Route path="encounters/:id?" element={<Encounters base="/studio/plan/encounters" />} />
        </Routes>
      </div>
    </div>
  );
}

const PLACE_CATS = ['geography', 'settlement', 'building', 'country'];
const DOC_GROUPS: [string, string][] = [['plot', 'Plots'], ['scene', 'Szenen'], ['place', 'Orte'], ['article', 'Artikel'], ['note', 'Notizen'], ['log', 'Session-Logs']];

/** list + detail for NPCs or documents of the active campaign, or (review #94) the articles of a world, with full CRUD.
 *  Campaign and world articles are the same thing: a tree of categorised articles, sortable and collapsible. */
function CrudList({ kind, title, world, empty }: { kind: 'npc' | 'doc' | 'world'; title: string; world?: any; empty?: ReactNode }) {
  const { campaignId: cid, lang } = useApp();
  const campaignId = kind === 'world' ? world.id : cid;
  const [items, reload] = useApi<any[]>(kind === 'world' ? `/api/items?kind=world&worldId=${encodeURIComponent(world.id)}` : `/api/items?kind=${kind}&campaignId=${encodeURIComponent(campaignId)}`);
  const tree = kind !== 'npc';
  // review #109: what happened at the table (Leiten) shows in the list: scenes played in a session, and the current one
  const [sessData] = useApi<any>(kind === 'doc' ? '/api/sessions' : null);
  const playState = useMemo(() => {
    const m = new Map<string, { state: 'current' | 'played'; session: string }>();
    for (const x of sessData?.sessions ?? []) {
      for (const p of x.path ?? []) if (p.scene && !m.has(p.scene)) m.set(p.scene, { state: 'played', session: x.title });
      if (x.current && x.status !== 'played') m.set(x.current, { state: 'current', session: x.title });
    }
    return m;
  }, [sessData]);
  // the selection lives in the URL (?sel=…): links inside the Studio select an entry here instead of opening the web app,
  // and back/reload/sharing keep it. Selecting another entry drops ?edit=1, which belongs to the linked entry only.
  const [params, setParams] = useSearchParams();
  const sel = params.get('sel');
  const setSel = (v: string | null) => setParams(prev => { const n = new URLSearchParams(prev); if (v) n.set('sel', v); else n.delete('sel'); if (v !== prev.get('sel')) n.delete('edit'); return n; }, { replace: true });
  useEffect(() => { if (sel) setCreating(false); }, [sel]);
  const [orders, setOrders] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; after: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useUrlState('q');
  const [type, setType] = useUrlState('cat');
  // review #81: collapsed subtrees, remembered per campaign in this browser
  const ckey = 'collapsed:' + campaignId;
  const [collapsed, setCollapsedS] = useState<Set<string>>(() => { try { return new Set(JSON.parse(localStorage.getItem(ckey) ?? '[]')); } catch { return new Set(); } });
  const setCollapsed = (n: Set<string>) => { setCollapsedS(n); try { localStorage.setItem(ckey, JSON.stringify([...n])); } catch { /* */ } };
  const toggle = (id: string) => { const n = new Set(collapsed); n.has(id) ? n.delete(id) : n.add(id); setCollapsed(n); };
  const group = (c?: string) => (c === 'plot' ? 'plot' : c === 'scene' ? 'scene' : c === 'general' ? 'note' : c === 'log' ? 'log' : PLACE_CATS.includes(c ?? '') ? 'place' : 'article');
  // local orders show a move at once, before the server answers
  // world articles keep their category in meta and hang below the world's index page; both are normalised here
  const all = (items ?? []).map(i => ({ ...i, category: i.category ?? i.meta?.category, parent: i.parent === 'world:index' ? null : i.parent, status: i.status ?? i.meta?.status }))
    .map(i => (orders[i.id] !== undefined ? { ...i, order: orders[i.id] } : i));
  const filtered = all.filter(i => (!q || nm(i.name, lang).toLowerCase().includes(q.toLowerCase())) && (!type || group(i.category) === type));
  const groups = DOC_GROUPS.filter(([k]) => all.some(i => group(i.category) === k));
  // documents are articles with a parent: show them as a tree unless a filter is active (then flat)
  const flat = kind === 'npc' || !!q || !!type;
  const fallback = (a: any, b: any) => (kind === 'npc' ? (a.group ?? '').localeCompare(b.group ?? '') : DOC_GROUPS.findIndex(g => g[0] === group(a.category)) - DOC_GROUPS.findIndex(g => g[0] === group(b.category)))
    || (a.category === 'scene' && b.category === 'scene' ? 0 : nm(a.name, lang).localeCompare(nm(b.name, lang)));
  const order = tree ? byOrder(fallback) : fallback;
  const ids = new Set(all.map(i => i.id));
  const parentOf = (i: any) => (i.parent && ids.has(i.parent) ? i.parent : null);
  const siblings = (i: any) => all.filter(x => parentOf(x) === parentOf(i)).sort(order);
  const sortable = tree && !flat;
  /** move an article among its siblings: every sibling gets its position as order */
  const move = async (id: string, target: string, after: boolean) => {
    const it = all.find(x => x.id === id), tg = all.find(x => x.id === target);
    if (!it || !tg || id === target || parentOf(it) !== parentOf(tg)) return;
    const sib = siblings(it).filter(x => x.id !== id);
    sib.splice(sib.findIndex(x => x.id === target) + (after ? 1 : 0), 0, it);
    const changed = sib.map((x, idx) => [x, idx] as const).filter(([x, idx]) => x.order !== idx);
    setOrders(o => ({ ...o, ...Object.fromEntries(sib.map((x, idx) => [x.id, idx])) }));
    for (const [x, idx] of changed) await api('/api/items', { method: 'PUT', json: { id: x.id, order: idx } });
    reload();
  };
  const step = (id: string, dir: -1 | 1) => {
    const it = all.find(x => x.id === id); if (!it) return;
    const sib = siblings(it), k = sib.findIndex(x => x.id === id), t = sib[k + dir];
    if (t) move(id, t.id, dir === 1);
  };
  const rows: { i: any; depth: number; kids: number }[] = [];
  const parents = new Set<string>();
  if (flat) filtered.slice().sort(order).forEach(i => rows.push({ i, depth: 0, kids: 0 }));
  else {
    const kidsOf = (pid: string | null) => filtered.filter(i => (pid ? i.parent === pid : !i.parent || !ids.has(i.parent))).sort(order);
    const walk = (pid: string | null, depth: number) => kidsOf(pid).forEach(i => {
      const kids = depth < 6 ? kidsOf(i.id).length : 0;
      if (kids) parents.add(i.id);
      rows.push({ i, depth, kids });
      if (kids && !collapsed.has(i.id)) walk(i.id, depth + 1);
    });
    walk(null, 0);
  }
  const list = rows.map(r => r.i);
  return (
    <div className="crud">
      <div className="crud-list">
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input type="search" name="q" autoComplete="off" placeholder={`${title} filtern…`} aria-label={`${title} filtern`} value={q} onChange={e => setQ(e.target.value)} style={{ flex: 1, minWidth: 0 }} />
          <button type="button" className="btn primary small" onClick={() => { setCreating(true); setSel(null); }}><Plus size={14} /> Neu</button>
        </div>
        {tree && groups.length > 1 && <div className="chips filter-chips">{[['', 'Alle'], ...groups].map(([k, l]) => <button type="button" key={k} className={type === k ? 'on' : ''} aria-pressed={type === k} onClick={() => setType(k)}>{l}</button>)}</div>}
        {!flat && parents.size > 0 && (
          <div className="tree-tools">
            <button type="button" className="btn tiny ghost" onClick={() => setCollapsed(new Set())}><ChevronsUpDown size={12} /> Alle aufklappen</button>
            <button type="button" className="btn tiny ghost" onClick={() => setCollapsed(new Set(parents))}><ChevronsDownUp size={12} /> Alle zuklappen</button>
          </div>
        )}
        {rows.length === 0 && (q || type) && (
          <div className="muted small crud-empty">Keine Treffer{q ? ` für «${q}»` : ''}. <button type="button" className="link-btn" onClick={() => setParams(prev => { const n = new URLSearchParams(prev); n.delete('q'); n.delete('cat'); return n; }, { replace: true })}>Filter zurücksetzen</button></div>
        )}
        <ul>
          {rows.map(({ i, depth, kids }) => (
            <li key={i.id} draggable={sortable}
              className={'tree-row ' + (drag === i.id ? 'dragging' : '') + (drop?.id === i.id ? (drop?.after ? ' drop-after' : ' drop-before') : '')}
              onDragStart={e => { setDrag(i.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.id); }}
              onDragEnd={() => { setDrag(null); setDrop(null); }}
              onDragOver={e => {
                const d = drag && all.find(x => x.id === drag);
                if (!d || d.id === i.id || parentOf(d) !== parentOf(i)) { if (drop) setDrop(null); return; }
                e.preventDefault();
                const r = e.currentTarget.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
                if (drop?.id !== i.id || drop?.after !== after) setDrop({ id: i.id, after });
              }}
              onDrop={e => { e.preventDefault(); if (drag && drop) move(drag, drop.id, drop.after); setDrag(null); setDrop(null); }}>
              <button type="button" className={'tree-item' + (sel === i.id ? ' on' : '')} aria-current={sel === i.id ? 'true' : undefined} style={{ paddingLeft: 6 + depth * 14 }} onClick={() => { setSel(i.id); setCreating(false); }}
                onKeyDown={e => { if (sortable && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); step(i.id, e.key === 'ArrowUp' ? -1 : 1); } }}>
              {sortable && <GripVertical size={12} className="grip" aria-hidden />}
              {/* the chevron is its own button next to this one (below); this keeps its place in the row */}
              {!flat && <span className="tree-chev blank" aria-hidden />}
              <KindIcon kind={kind} size={12} category={tree ? i.category : undefined} />
              <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis">{nm(i.name, lang)}</span><span className="muted xs ellipsis">{kind === 'npc' ? i.role ?? '' : catLabel(i.category)}</span></span>
              {kind === 'world' && i.status && <span className={'dot tip tip-left s-' + i.status} data-tip={statusTip(i.status)} role="img" aria-label={`Status: ${ARTICLE_STATUS[i.status] ?? i.status}`} />}
              {playState.get(i.id) && <span className={'dot tip tip-left ' + (playState.get(i.id)!.state === 'current' ? 'play-current' : 'play-played')} data-tip={playState.get(i.id)!.state === 'current' ? `Läuft gerade in «${playState.get(i.id)!.session}»` : `Gespielt in «${playState.get(i.id)!.session}»`} role="img" aria-label={playState.get(i.id)!.state === 'current' ? `Läuft gerade in «${playState.get(i.id)!.session}»` : `Gespielt in «${playState.get(i.id)!.session}»`} />}
            </button>
              {!flat && kids > 0 && (
                <button type="button" className="tree-chev tree-chev-btn" style={{ left: 6 + depth * 14 + (sortable ? 14 : 0) }}
                  aria-expanded={!collapsed.has(i.id)} aria-label={`${nm(i.name, lang)}: ${collapsed.has(i.id) ? `${plural(kids, lang, ['Unterartikel', 'Unterartikel'])} aufklappen` : 'zuklappen'}`}
                  title={collapsed.has(i.id) ? `${kids} ausgeblendet · aufklappen` : 'Zuklappen'}
                  onClick={() => toggle(i.id)}>{collapsed.has(i.id) ? <ChevronRight size={13} /> : <ChevronDown size={13} />}</button>
              )}
            </li>
          ))}
        </ul>
        <div className="muted xs">{plural(list.length, lang, ['Eintrag', 'Einträge'])}{sortable ? ' · Ziehen oder Alt+↑/↓ ändert die Reihenfolge' : tree ? ' · Ohne Filter lässt sich die Reihenfolge ändern' : ''}</div>
      </div>
      <div className="crud-detail">
        {creating ? <ItemEditor draft={kind === 'world' ? { kind: 'world', worldId: world.id, status: 'draft', category: 'general', parent: sel ?? 'world:index' } : { kind, campaignId, ...(kind === 'doc' ? { category: type === 'plot' ? 'plot' : 'scene', parent: sel && (items ?? []).find(i => i.id === sel)?.category === 'plot' ? sel : null } : {}) }} onDone={id => { setCreating(false); setSel(id); }} onCancel={() => setCreating(false)} />
          : sel ? <EntityView key={sel + (params.get('edit') ?? '')} id={sel} startEditing={params.get('edit') === '1' && params.get('sel') === sel} /> : empty ?? <div className="empty"><KindIcon kind={kind} size={18} /><b>{title}</b><span className="small">Wähle links einen Eintrag oder leg einen neuen an. Bearbeiten geht direkt in der Ansicht, Löschen lässt sich rückgängig machen.</span></div>}
      </div>
    </div>
  );
}

/** session lifecycle with plain names and an explanation each (reviews #31, #33) */
const SESSION_STATUS: Record<string, [string, string]> = {
  idea: ['Entwurf', 'Noch ohne Termin. Der Inhalt wird schon geplant.'],
  polling: ['Terminumfrage', 'Die Gruppe stimmt über Terminvorschläge ab.'],
  scheduled: ['Geplant', 'Der Termin steht fest.'],
  played: ['Gespielt', 'Vorbei. Spielleitung und Spieler schreiben ihre Logs.'],
};

/** set up a date poll: how many proposals (default 3), prefilled from the play rhythm, each date editable (review #30) */
function PollSetup({ series, onStart, onCancel }: { series: string[]; onStart: (dates: string[]) => void; onCancel: () => void }) {
  const [count, setCount] = useState(3);
  const [dates, setDates] = useState<string[]>(series.slice(0, 3));
  const setN = (n: number) => { const k = Math.max(1, Math.min(10, n)); setCount(k); setDates(d => (k > d.length ? [...d, ...series.slice(d.length, k), ...Array(Math.max(0, k - Math.max(d.length, series.length))).fill('')] : d.slice(0, k))); };
  return (
    <div className="poll-setup">
      <div className="row"><b className="small">Terminumfrage einrichten</b><span className="grow" />
        <label className="row small" style={{ gap: 6 }}>Anzahl Vorschläge <input type="number" name="count" inputMode="numeric" autoComplete="off" className="num" min={1} max={10} value={count} onChange={e => setN(Number(e.target.value))} style={{ width: 64 }} /></label></div>
      {series.length > 0 && <div className="muted xs">Vorbefüllt aus dem Serientermin. Jedes Datum lässt sich ändern.</div>}
      {dates.map((d, i) => (
        <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          <span className="muted xs" style={{ width: 18 }}>{i + 1}.</span>
          <DateTimePicker value={d} aria-label={`Vorschlag ${i + 1}`} clearable={false} onChange={v => setDates(ds => ds.map((x, j) => (j === i ? v : x)))} />
          <button type="button" className="icon-btn sm" aria-label={`Vorschlag ${i + 1} entfernen`} disabled={dates.length === 1} onClick={() => { setDates(ds => ds.filter((_, j) => j !== i)); setCount(c => c - 1); }}><X size={13} /></button>
        </div>
      ))}
      <div className="row"><button type="button" className="btn small ghost" onClick={() => { setDates(ds => [...ds, '']); setCount(c => c + 1); }}><Plus size={13} /> Datum</button><span className="grow" />
        <button type="button" className="btn small ghost" onClick={onCancel}>Abbrechen</button>
        <button type="button" className="btn small primary" disabled={!dates.some(Boolean)} onClick={() => onStart(dates.filter(Boolean))}><Vote size={13} /> Umfrage starten</button></div>
    </div>
  );
}

/** a running poll: the proposed dates with the votes so far; dates can be added or removed, one becomes the date (review #43) */
function PollOptions({ s, players, put }: { s: any; players: string[]; put: (p: any) => Promise<void> }) {
  const ctx = useApp();
  const { lang, userName } = ctx;
  // removing a proposal drops its votes, cancelling drops all of them: both can be undone from the toast
  const removeOption = (o: any) => withUndo(ctx, `Vorschlag ${fmtDate(o.date, lang)} entfernt`, () => put({ options: s.options.filter((x: any) => x.date !== o.date) }), () => put({ options: s.options }));
  const cancelPoll = () => withUndo(ctx, 'Terminumfrage abgebrochen', () => put({ status: 'idea', options: [] }), () => put({ status: 'polling', options: s.options }));
  const [add, setAdd] = useState('');
  const count = (o: any, v: string) => Object.values(o.votes ?? {}).filter(x => x === v).length;
  return (
    <div className="poll-setup">
      <div className="row"><b className="small">Terminumfrage läuft · {plural(s.options.length, lang, ['Vorschlag', 'Vorschläge'])}</b><span className="grow" /><span className="muted xs">Die Gruppe stimmt in der Web-App ab</span></div>
      {s.options.map((o: any) => {
        const missing = players.filter(p => !o.votes?.[p]);
        return (
          <div key={o.date} className="poll-opt">
            <CalendarDays size={14} className="muted" /><b className="small">{fmtDate(o.date, lang)}</b>
            <span className="vote-count yes num">{count(o, 'yes')} ja</span><span className="vote-count maybe num">{count(o, 'maybe')} vielleicht</span><span className="vote-count no num">{count(o, 'no')} nein</span>
            {missing.length > 0 && <span className="muted xs">{missing.length} offen</span>}
            <span className="grow" />
            <button type="button" className="btn tiny" aria-label={`Festlegen: ${fmtDate(o.date, lang)}`} onClick={() => put({ date: o.date, status: 'scheduled' })}><Check size={12} /> Festlegen</button>
            <button type="button" className="icon-btn sm" aria-label={`Vorschlag ${fmtDate(o.date, lang)} entfernen`} disabled={s.options.length === 1} onClick={() => removeOption(o)}><X size={13} /></button>
            {/* review #108: who voted what, and who has not answered yet */}
            <div className="poll-voters">
              {players.map(p => { const v = o.votes?.[p]; return <span key={p} className={'voter v-' + (v ?? 'none')} title={`${userName(p)}: ${v === 'yes' ? 'ja' : v === 'maybe' ? 'vielleicht' : v === 'no' ? 'nein' : 'noch offen'}`}>{v === 'yes' ? <Check size={11} aria-hidden /> : v === 'maybe' ? <Minus size={11} aria-hidden /> : v === 'no' ? <X size={11} aria-hidden /> : <span className="voter-dot" aria-hidden />}{userName(p)}<span className="sr-only">: {v === 'yes' ? 'ja' : v === 'maybe' ? 'vielleicht' : v === 'no' ? 'nein' : 'noch offen'}</span></span>; })}
              {o.proposedBy && <span className="muted xs">Vorschlag von {userName(o.proposedBy)}</span>}
            </div>
          </div>
        );
      })}
      <form className="row" style={{ flexWrap: 'nowrap', gap: 6 }} onSubmit={e => { e.preventDefault(); if (add && !s.options.some((o: any) => o.date === add)) { put({ options: [...s.options, { date: add, votes: {} }] }); setAdd(''); } }}>
        <DateTimePicker value={add} aria-label="Weiteren Vorschlag" placeholder="Weiterer Vorschlag…" onChange={setAdd} />
        <button className="btn small" disabled={!add}><Plus size={13} /> Vorschlag</button>
        <span className="grow" /><button type="button" className="btn small ghost" onClick={cancelPoll}>Umfrage abbrechen</button>
      </form>
    </div>
  );
}

/** sessions of the active campaign: plan, prep tasks, scenes, encounters, poll. Full CRUD. */
function SessionPlanner() {
  const ctx = useApp();
  const { lang, campaign, campaignId } = ctx;
  const [data, reload] = useApi<any>('/api/sessions');
  const [docs] = useApi<any[]>(`/api/items?kind=doc&campaignId=${encodeURIComponent(campaignId)}`);
  const [encs] = useApi<any[]>('/api/encounters');
  // the selected session lives in the URL (?s=…), so notification links (review #113), back and reload keep it
  const [selU, setSelU] = useUrlState('s');
  const sel = selU || null;
  const setSel = (v: string | null) => setSelU(v ?? '');
  const [draft, setDraft] = useState<any>(null);
  // the plan is edited as a draft and saved explicitly; null = no unsaved changes
  const [planDraft, setPlanDraft] = useState<string | null>(null);
  const [newTask, setNewTask] = useState('');
  const [pollSetup, setPollSetup] = useState(false);
  const [meta, setMeta] = useState(false);
  const [orders, setOrders] = useState<Record<string, number>>({});
  const [dragS, setDragS] = useState<string | null>(null);
  const [dropS, setDropS] = useState<string | null>(null);
  const sessions: any[] = data?.sessions ?? [];
  const s = sessions.find(x => x.id === sel) ?? sessions.find(x => x.status !== 'played') ?? sessions[0];
  useEffect(() => { setDraft(s ? { ...s } : null); }, [s?.id, data]);
  useEffect(() => { setPlanDraft(null); }, [s?.id]);
  const planDirty = !!s && planDraft !== null && planDraft !== (s.plan ?? '');
  useUnsavedGuard(planDirty);
  /** switching sessions or creating one would drop an unsaved plan: ask first */
  const keepPlan = async () => !planDirty || await confirmAction({ title: 'Plan verwerfen?', text: `Der Plan von «${s.title}» ist nicht gespeichert.`, confirm: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true });
  const select = async (id: string | null) => { if (id === s?.id || !(await keepPlan())) return; setPlanDraft(null); setSel(id); };
  if (!data) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const put = async (patch: any) => { await api('/api/sessions', { method: 'PUT', json: { id: s.id, ...patch } }); reload(); ctx.bump(); };
  // review #44: the play rhythm proposes the dates; a date that already has a session is taken
  const taken = new Set(sessions.map(x => x.date?.slice(0, 10)).filter(Boolean));
  const free: string[] = (data.nextSeries ?? []).filter((d: string) => !taken.has(d.slice(0, 10)));
  const create = async (date?: string) => { if (!(await keepPlan())) return; setPlanDraft(null); const n = await api('/api/sessions', { json: { title: `Session ${sessions.length + 1}`, date } }); setSel(n.id); reload(); ctx.bump(); };
  const choose = (status: string) => { if (status === 'polling' && s.status !== 'polling') setPollSetup(true); else put({ status }); };
  const del = () => removeWithUndo(ctx, s.title, () => api(`/api/sessions?id=${encodeURIComponent(s.id)}`, { method: 'DELETE' }), r => api('/api/sessions/restore', { json: r })).then(() => { setPlanDraft(null); setSel(null); reload(); });
  /** removing a prep task can be undone: it goes back to its place */
  const delTask = (t: any) => { const before = s.tasks; return withUndo(ctx, `Aufgabe «${t.text}» gelöscht`, () => put({ tasks: before.filter((x: any) => x.id !== t.id) }), () => put({ tasks: before })); };
  const docName = (id: string) => nm(docs?.find(d => d.id === id)?.name, lang) || id.split('/').pop();
  // review #107: the order is yours: new sessions go to the bottom, drag or Alt+↑/↓ to sort; nothing reorders by itself
  const ordered = sessions.map((x, i) => ({ x, k: orders[x.id] ?? x.order ?? 1000 + i })).sort((a, b) => a.k - b.k).map(o => o.x);
  const reorder = async (id: string, to: number) => {
    const list = ordered.filter(x => x.id !== id);
    list.splice(Math.max(0, Math.min(list.length, to)), 0, ordered.find(x => x.id === id));
    setOrders(Object.fromEntries(list.map((x, i) => [x.id, i])));
    for (const [i, x] of list.entries()) if (x.order !== i) await api('/api/sessions', { method: 'PUT', json: { id: x.id, order: i } });
    reload();
  };
  return (
    <div className="crud">
      <div className="crud-list">
        <div className="rhythm-box">
          <div className="row xs"><Repeat size={13} /><b>Spielrhythmus</b><span className="grow" /><button type="button" className="link-btn" aria-label="Spielrhythmus ändern" onClick={() => setMeta(true)}>ändern</button></div>
          {meta && campaign && <MetaEditor kind="campaign" item={campaign} onClose={() => { setMeta(false); reload(); }} />}
          <div className="small">{data.series ? seriesText(data.series) : 'Nach Absprache, kein fester Rhythmus.'}</div>
          {free.length > 0 && <div className="rhythm-next">
            <span className="muted xs">Nächste freie Termine</span>
            {free.slice(0, 3).map(d => <button type="button" key={d} className="rhythm-slot" onClick={() => create(d)} title="Session für diesen Termin anlegen"><CalendarDays size={12} /> {fmtDate(d, lang)}<Plus size={12} /></button>)}
          </div>}
        </div>
        <button type="button" className="btn primary small full" onClick={() => create(free[0])}><Plus size={14} /> Neue Session{free[0] ? ` am ${fmtDay(free[0], lang, { day: 'numeric', month: 'short' })}` : ''}</button>
        <ul>{ordered.map((x, k) => (
          <li key={x.id} draggable className={(dragS === x.id ? 'dragging' : '') + (dropS === x.id && dragS && dragS !== x.id ? (ordered.findIndex(y => y.id === dragS) < k ? ' drop-after' : ' drop-before') : '')}
            onDragStart={e => { setDragS(x.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.id); }}
            onDragEnd={() => { setDragS(null); setDropS(null); }}
            onDragOver={e => { if (!dragS) return; e.preventDefault(); if (dropS !== x.id) setDropS(x.id); }}
            onDrop={e => { e.preventDefault(); if (dragS) reorder(dragS, k); setDragS(null); setDropS(null); }}>
            <button type="button" className={'tree-item' + (s?.id === x.id ? ' on' : '')} aria-current={s?.id === x.id ? 'true' : undefined} onClick={() => select(x.id)}
              onKeyDown={e => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); reorder(x.id, k + (e.key === 'ArrowUp' ? -1 : 1)); } }}>
            <GripVertical size={12} className="grip" aria-hidden />
            <span className={'dot tip st-' + x.status} data-tip={`${SESSION_STATUS[x.status]?.[0]}: ${SESSION_STATUS[x.status]?.[1]}`} role="img" aria-label={`Status: ${SESSION_STATUS[x.status]?.[0]}`} /><span className="grow" style={{ minWidth: 0 }}><span className="ellipsis">{x.title}</span><span className="muted xs">{x.date ? fmtDate(x.date, lang) : SESSION_STATUS[x.status]?.[0]}{x.tasks.some((t: any) => !t.done) ? ` · ${x.tasks.filter((t: any) => !t.done).length} offen` : ''}</span></span>
          </button></li>
        ))}</ul>
        {ordered.length > 1 && <div className="muted xs">Ziehen oder Alt+↑/↓ ändert die Reihenfolge. Neue Sessions kommen ans Ende.</div>}
      </div>
      <div className="crud-detail">
        {!s || !draft ? <div className="empty">Noch keine Session. Leg die erste an.</div> : (
          <div className="session-edit">
            <div className="row">
              <input className="title-input" name="title" autoComplete="off" value={draft.title} aria-label="Titel der Session" onChange={e => setDraft({ ...draft, title: e.target.value })} onBlur={() => draft.title !== s.title && put({ title: draft.title })} />
              <Link className="btn small" to={'/studio/session/' + encodeURIComponent(s.id)}><Play size={13} /> Leiten</Link>
              <button type="button" className="icon-btn" aria-label={`Session «${s.title}» löschen`} onClick={del}><Trash2 size={15} /></button>
            </div>
            <div className="row" style={{ margin: '6px 0 14px' }}>
              <span className={'dot tip st-' + s.status} data-tip={`${SESSION_STATUS[s.status]?.[0]}: ${SESSION_STATUS[s.status]?.[1]}`} aria-hidden />
              <Select value={pollSetup ? 'polling' : s.status} aria-label="Status" onChange={e => choose(e.target.value)}>{Object.entries(SESSION_STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</Select>
              <span className="muted small">{SESSION_STATUS[s.status]?.[1]}</span>
              <span className="grow" />
              {s.status !== 'polling' && !pollSetup && <DateTimePicker aria-label="Termin" placeholder="Termin festlegen…" value={s.date ?? ''} onChange={v => put({ date: v, status: v ? 'scheduled' : s.status })} />}
              {s.status !== 'polling' && !pollSetup && <button type="button" className="btn small" onClick={() => setPollSetup(true)}><Vote size={13} /> Terminumfrage…</button>}
            </div>
            {pollSetup && <PollSetup series={free} onCancel={() => setPollSetup(false)} onStart={async dates => { await put({ status: 'polling', date: null, options: dates.map(date => ({ date, votes: {} })) }); setPollSetup(false); ctx.toast({ text: `Terminumfrage mit ${plural(dates.length, lang, ['Vorschlag', 'Vorschlägen'])} an die Gruppe gesendet` }); }} />}
            {s.status === 'polling' && !pollSetup && <PollOptions s={s} players={data.party.players.map((p: any) => p.user)} put={put} />}

            <div className="plan-grid">
              <section>
                <div className="section-title">Plan</div>
                <MdEditor label="Plan" value={planDraft ?? s.plan ?? ''} rows={8} onChange={setPlanDraft} placeholder="Was soll in dieser Session passieren? z. B. Ankunft in Phandalin…" />
                {planDirty && <div className="row" style={{ marginTop: 6 }}><span className="muted xs">Nicht gespeichert</span><span className="grow" />
                  <button type="button" className="btn small ghost" onClick={async () => { if (await confirmAction({ title: 'Änderungen am Plan verwerfen?', confirm: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true })) setPlanDraft(null); }}>Verwerfen</button>
                  <button type="button" className="btn small primary" onClick={async () => { await put({ plan: planDraft }); setPlanDraft(null); }}><Save size={13} /> Plan speichern</button></div>}
                <div className="section-title">Szenen und Dokumente</div>
                {(s.scenes ?? []).map((d: string) => <div key={d} className="link-row"><FileText size={14} /> <Ref id={d}>{docName(d)}</Ref><span className="grow" /><button type="button" className="icon-btn sm" aria-label={`«${docName(d)}» entfernen`} onClick={() => put({ scenes: s.scenes.filter((x: string) => x !== d) })}><X size={13} /></button></div>)}
                <Select value="" aria-label="Dokument verknüpfen" onChange={e => e.target.value && put({ scenes: [...(s.scenes ?? []), e.target.value] })}><option value="">+ Dokument verknüpfen</option>{(docs ?? []).filter(d => !(s.scenes ?? []).includes(d.id)).map(d => <option key={d.id} value={d.id}>{nm(d.name, lang)}</option>)}</Select>
                <div className="section-title">Begegnungen</div>
                {(s.encounters ?? []).map((id: string) => <div key={id} className="link-row"><Swords size={14} /> <Link to={'/studio/plan/encounters/' + encodeURIComponent(id)}>{encs?.find(e => e.id === id)?.title ?? id}</Link><span className="grow" /><button type="button" className="icon-btn sm" aria-label={`«${encs?.find(e => e.id === id)?.title ?? id}» entfernen`} onClick={() => put({ encounters: s.encounters.filter((x: string) => x !== id) })}><X size={13} /></button></div>)}
                <Select value="" aria-label="Begegnung verknüpfen" onChange={e => e.target.value && put({ encounters: [...(s.encounters ?? []), e.target.value] })}><option value="">+ Begegnung verknüpfen</option>{(encs ?? []).filter(e => !(s.encounters ?? []).includes(e.id)).map(e => <option key={e.id} value={e.id}>{e.title}</option>)}</Select>
              </section>
              <section>
                <div className="section-title">Vorbereitung · <span className="num">{s.tasks.filter((t: any) => t.done).length}/{s.tasks.length}</span></div>
                <div className="tasks">
                  {s.tasks.map((t: any) => (
                    <div key={t.id} className={'task' + (t.done ? ' done' : '')}>
                      <button type="button" className="check" role="checkbox" aria-checked={!!t.done} aria-label={t.text} onClick={() => put({ tasks: s.tasks.map((x: any) => (x.id === t.id ? { ...x, done: !x.done } : x)) })}>{t.done && <Check size={12} />}</button>
                      <span className="grow">{t.text}</span>
                      <button type="button" className="icon-btn sm" title="Dem Agenten geben" aria-label={`«${t.text}» dem Agenten geben`} onClick={() => ctx.askAgent(`Übernimm diese Vorbereitungsaufgabe für «${s.title}» (${s.id}): ${t.text}. Zeig mir zuerst den Entwurf.`)}><Wand2 size={13} /></button>
                      <button type="button" className="icon-btn sm" aria-label={`Aufgabe «${t.text}» löschen`} onClick={() => delTask(t)}><X size={13} /></button>
                    </div>
                  ))}
                  <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={e => { e.preventDefault(); if (newTask.trim()) { put({ tasks: [...s.tasks, { id: 'task:' + Date.now().toString(36), text: newTask, done: false }] }); setNewTask(''); } }}>
                    <input style={{ flex: 1 }} name="task" autoComplete="off" value={newTask} onChange={e => setNewTask(e.target.value)} placeholder="Aufgabe hinzufügen, z. B. Karte der Mine zeichnen…" aria-label="Neue Aufgabe" />
                    <button className="btn small" aria-label="Aufgabe hinzufügen" disabled={!newTask.trim()}><Plus size={13} /></button>
                  </form>
                </div>
                <div className="section-title">Logs · {s.logs.length}</div>
                {s.logs.map((l: any) => <a key={l.id} className={'log-mini lk-' + l.kind} href={entityPath(l.id, 'studio')} data-ref={l.id} title="Als Artikel öffnen"><span className={'role-pill ' + (l.kind === 'dm' ? 'dm' : 'player')}>{ctx.userName(l.author)}</span><span className="small clamp" style={{ display: 'block', margin: '4px 0 0' }}>{l.text}</span></a>)}
                {s.logs.length === 0 && <div className="muted small">Nach der Session schreiben Spielleitung und Spieler hier ihre Logs.</div>}
              </section>
            </div>
            <p className="muted xs">{campaign?.name} · Spieler sehen nur Titel, Termin, Umfrage und Logs.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Worldwriting ----------------
function Write({ wid }: { wid?: string }) {
  const ctx = useApp();
  const { worlds, userName, user } = ctx;
  const mine = worlds.filter(w => ['owner', 'contributor'].includes(w.myRole));
  const w = mine.find(x => x.id === wid) ?? mine[0];
  if (!w) return <div className="page"><div className="empty">Du schreibst an keiner Welt mit. <Link to="/studio/new/world">Neue Welt anlegen</Link></div></div>;
  // review #94: world articles are articles like the campaign's, with the same list (icons, order, collapsible tree) and
  // the same side panel; only the metadata differs. #93: the status legend went away, every dot explains itself on hover.
  return (
    <div className="write">
      {w.kind === 'published' && <div className="note write-note">Offizielles Setting: keine eigene Weltbeschreibung. Eigene Ergänzungen als Artikel sind möglich.</div>}
      <CrudList key={w.id} kind="world" title={w.name} world={w} empty={
        <div className="empty"><Globe size={20} /><b>{w.name}</b><span className="small">{w.articles} Artikel. Wähle links einen Artikel oder leg einen neuen an. {w.myRole === 'contributor' ? `Du schreibst als Contributor mit, ${userName(w.owner)} ist Owner.` : `Angemeldet als ${userName(user)}, Owner.`} Kampagnen-Geheimnisse gehören nicht ins Wiki.</span>
          <button className="btn" onClick={() => ctx.askAgent(`Welche Artikel in ${w.name} sind noch Entwurf, haben keine englische Fassung oder sind verwaist? Gib mir eine Liste.`)}><Wand2 size={14} /> Agent: Was ist offen?</button>
        </div>} />
    </div>
  );
}

// ---------------- Session leiten ----------------
/** run a session scene by scene: the scenes form a graph, the way the table goes is recorded as a path */
function RunSession() {
  const ctx = useApp();
  const { lang, campaignId } = ctx;
  const { sid } = useParams();
  const nav = useNavigate();
  const [data, reload] = useApi<any>('/api/sessions');
  const [npcs] = useApi<any[]>(`/api/items?kind=npc&campaignId=${encodeURIComponent(campaignId)}`);
  const [docs] = useApi<any[]>(`/api/items?kind=doc&campaignId=${encodeURIComponent(campaignId)}`);
  const [encs] = useApi<any[]>('/api/encounters');
  // the tab lives in the URL (?tab=init), so reload and back keep it
  const [tabU, setTabU] = useUrlState('tab', 'scene');
  const tab: 'scene' | 'init' = tabU === 'init' ? 'init' : 'scene';
  const setTab = (v: 'scene' | 'init') => setTabU(v);
  // review #83: live notes are a side panel next to the scene, not a tab; open or closed is remembered
  const [notesOpen, setNotesOpenS] = useState(() => { try { return localStorage.getItem('run-notes') !== '0'; } catch { return true; } });
  const setNotesOpen = (b: boolean) => { setNotesOpenS(b); try { localStorage.setItem('run-notes', b ? '1' : '0'); } catch { /* */ } };
  const [path, setPath] = useState<any[]>([]);
  const [cur, setCur] = useState<string | null>(null);
  const [enc, setEnc] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [improv, setImprov] = useState<string | null>(null);
  const sessions: any[] = data?.sessions ?? [];
  // review #130: «Leiten» comes back to the session you were leading (and its scene, saved on the server);
  // only explicitly starting another session (a link with its id) switches
  const lastKey = 'run:' + campaignId;
  const last = (() => { try { return localStorage.getItem(lastKey); } catch { return null; } })();
  const s = sessions.find(x => x.id === (sid && decodeURIComponent(sid))) ?? sessions.find(x => x.id === last) ?? sessions.find(x => x.status === 'scheduled' || x.status === 'polling') ?? sessions[sessions.length - 1];
  useEffect(() => { if (s?.id) try { localStorage.setItem(lastKey, s.id); } catch { /* */ } }, [s?.id, lastKey]);
  useEffect(() => { setPath(s?.path ?? []); setCur(s?.current ?? null); setNotes(null); setImprov(null); }, [s?.id, !!data]);
  const all = docs ?? [];
  const byDoc = useMemo(() => new Map(all.map(d => [d.id, d])), [all]);
  const pool = useMemo(() => (s ? sessionScenes({ ...s, path }, all) : []), [s, path, all]);
  const current = cur && byDoc.has(cur) ? cur : startScene(pool);
  const curDoc = current ? byDoc.get(current) : null;
  const transitions: any[] = (curDoc?.next ?? []).filter((t: any) => byDoc.has(t.to));
  const options = transitions.map(t => t.to);
  const played = useMemo(() => new Set<string>(path.filter(p => p.scene).map(p => p.scene)), [path]);
  // where the table came from: the scene before the current one on the way, plus every scene that leads here
  const steps = path.filter(p => p.scene).map(p => p.scene);
  const at0 = current ? steps.lastIndexOf(current) : -1;
  const from: string | null = at0 > 0 ? steps[at0 - 1] : null;
  const incoming = useMemo(() => {
    const list = all.flatMap(d => (d.next ?? []).filter((t: any) => t.to === current).slice(0, 1).map((t: any) => ({ id: d.id as string, when: t.when as string | undefined })));
    if (from && !list.some(x => x.id === from)) list.unshift({ id: from, when: 'Gesprungen' });
    return list.sort((a, b) => Number(b.id === from) - Number(a.id === from));
  }, [all, current, from]);
  // improvised steps since entering the current scene
  const curIdx = (() => { for (let i = path.length - 1; i >= 0; i--) if (path[i].scene) return path[i].scene === current ? i : -1; return -1; })();
  const improvised = curIdx >= 0 ? path.slice(curIdx + 1).filter(p => p.note) : [];
  const sceneEncs = (encs ?? []).filter(e => e.doc && e.doc === current);
  const lastScene = (p: any[]) => [...p].reverse().find(x => x.scene)?.scene ?? null;

  const persist = (p: any[], c: string | null) => { setPath(p); setCur(c); api('/api/sessions', { method: 'PUT', json: { id: s.id, path: p, current: c } }).then(reload); };
  const at = () => new Date().toISOString();
  /** go to a scene: the current one counts as played, the new one becomes current */
  const go = (id: string) => {
    if (!id || id === current) return;
    const p = [...path];
    if (current && lastScene(p) !== current) p.push({ scene: current, at: at() });
    p.push({ scene: id, at: at() });
    persist(p, id); setTab('scene'); setImprov(null);
  };
  const undo = () => { if (!path.length) return; const p = path.slice(0, -1); persist(p, lastScene(p)); };
  const addImprov = () => { if (!improv?.trim()) return; const p = [...path]; if (current && lastScene(p) !== current) p.push({ scene: current, at: at() }); p.push({ note: improv.trim(), at: at() }); persist(p, current); setImprov(null); };
  // keyboard: 1–9 take a transition, Backspace undoes the last step (not while typing)
  const keys = useRef<{ options: string[]; go: typeof go; undo: typeof undo }>({ options, go, undo });
  keys.current = { options, go, undo };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (tab !== 'scene' || e.metaKey || e.ctrlKey || e.altKey || t.closest('input, textarea, select, [contenteditable="true"]')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 9 && keys.current.options[n - 1]) { e.preventDefault(); keys.current.go(keys.current.options[n - 1]); }
      if (e.key === 'Backspace') { e.preventDefault(); keys.current.undo(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [tab]);

  if (!data) return <div className="page muted" aria-busy="true">Lädt…</div>;
  if (!s) return <div className="page"><div className="empty">Keine Session. Leg in der Planung eine an.</div></div>;
  const phaseNpcs = (npcs ?? []).filter(n => !s.phase || n.phase === s.phase);
  const saveNotes = async () => { if (notes !== null) { await api('/api/sessions', { method: 'PUT', json: { id: s.id, notes } }); reload(); } };
  const name = (id: string) => nm(byDoc.get(id)?.name, lang) || id.split('/').pop();
  const wayText = path.map(p => (p.scene ? name(p.scene) : `(improvisiert: ${p.note})`)).join(' → ');
  const runEncs = [...new Set([...(s.encounters ?? []), ...(encs ?? []).filter(e => e.doc && pool.some(x => x.id === e.doc)).map(e => e.id)])];
  return (
    <div className="run">
      <div className="run-head">
        <Select value={s.id} aria-label="Session" onChange={e => nav('/studio/session/' + encodeURIComponent(e.target.value))}>{sessions.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</Select>
        {s.date && <span className="muted small"><CalendarDays size={13} /> {fmtDate(s.date, lang)}</span>}
        <span className="grow" />
        <div className="tabs small" role="tablist" aria-label="Ansicht" onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const n = tab === 'scene' ? 'init' : 'scene'; setTab(n); document.getElementById('run-tab-' + n)?.focus(); } }}>
          <button type="button" role="tab" id="run-tab-scene" aria-selected={tab === 'scene'} aria-controls="run-panel" tabIndex={tab === 'scene' ? 0 : -1} className={tab === 'scene' ? 'on' : ''} onClick={() => setTab('scene')}><FileText size={14} /> Szene</button>
          <button type="button" role="tab" id="run-tab-init" aria-selected={tab === 'init'} aria-controls="run-panel" tabIndex={tab === 'init' ? 0 : -1} className={tab === 'init' ? 'on' : ''} onClick={() => setTab('init')}><Swords size={14} /> Initiative</button>
        </div>
        <button type="button" className={'btn small' + (notesOpen ? ' on' : ' ghost')} aria-pressed={notesOpen} onClick={() => setNotesOpen(!notesOpen)}><NotebookPen size={14} /> Live-Notizen</button>
      </div>
      <div className={'run-grid' + (notesOpen ? ' with-notes' : '')}>
        <aside className="run-side">
          <div className="section-title">Szenen · {played.size} von {pool.length} besucht</div>
          {pool.length === 0 && <div className="muted xs">In der Planung Szenen oder einen Plot verknüpfen.</div>}
          <div className="section-title">Plan</div>
          <div className="small muted">{s.plan || '–'}</div>
          <div className="section-title">NSCs{s.phase ? ' dieser Phase' : ''}</div>
          {phaseNpcs.map(n => <a key={n.id} className="row-btn" href={entityPath(n.id, 'studio')} data-ref={n.id}><KindIcon kind="npc" size={12} /> {nm(n.name, lang)} <span className="muted">{n.location?.split(/[,.]/)[0]}</span></a>)}
        </aside>
        <section className="run-main" role="tabpanel" id="run-panel" aria-labelledby={'run-tab-' + tab}>
          {tab === 'scene' && <>
            {path.length > 0 && (
              <div className="way-trail" aria-label="Bisheriger Weg">
                <span className="muted xs">Weg</span>
                {path.map((p, i) => <span key={i} className={'way-step' + (p.note ? ' improv' : '') + (i === path.length - 1 ? ' last' : '')}>{i > 0 && <ChevronRight size={12} className="muted" />}{p.scene ? <a href={entityPath(p.scene, 'studio')} data-ref={p.scene}>{name(p.scene)}</a> : <i title={p.note}>{p.note}</i>}</span>)}
              </div>
            )}
            {curDoc ? <EntityView id={curDoc.id} run /> : <div className="empty"><Clapperboard size={18} /><b>Keine Szene</b><span className="small">Verknüpfe in der Planung einen Plot oder Szenen mit dieser Session.</span></div>}
            {sceneEncs.length > 0 && (
              <div className="scene-encs">{sceneEncs.map(e => <button type="button" key={e.id} className="btn small" onClick={() => { setEnc(e.id); setTab('init'); }}><Swords size={13} /> {e.title} starten</button>)}</div>
            )}
            {curDoc && (
              <div className="next-bar">
                <div className="next-head"><b>Wie geht es weiter?</b><span className="grow" />{options.length > 0 && <span className="muted xs"><kbd>1</kbd>–<kbd>{Math.min(9, options.length)}</kbd> wählen · <kbd>⌫</kbd> Schritt zurück</span>}</div>
                <div className="flow">
                  <div className="flow-col" aria-label="Vorherige">
                    <div className="flow-label">Vorherige</div>
                    {incoming.length === 0 && <div className="flow-item start"><span className="muted small">{from ? '' : 'Start'}</span></div>}
                    {incoming.map(x => {
                      const taken = x.id === from;
                      return (
                        <div key={x.id} className={'flow-item ' + (taken ? 'taken' : 'other')} title={taken ? 'Von hier gekommen' : 'Nicht genommen'}>
                          {taken ? <Check size={13} aria-hidden /> : <span className="flow-dot" aria-hidden />}
                          <span className="flow-text"><span className="next-when">{x.when || 'Danach'}</span><span className="flow-name">{name(x.id)}</span><span className="sr-only">{taken ? ' (von hier gekommen)' : ' (nicht genommen)'}</span></span>
                        </div>
                      );
                    })}
                  </div>
                  <ArrowRight size={16} className="flow-arrow" aria-hidden />
                  <div className="flow-col" aria-label="Jetzt">
                    <div className="flow-label">Jetzt</div>
                    <div className="flow-item now">
                      <Play size={13} aria-hidden />
                      <span className="flow-text"><span className="flow-name">{name(curDoc.id)}</span><span className="next-when">{catLabel(curDoc.category)}{sceneEncs.length > 0 && ` · ${sceneEncs.length} ${sceneEncs.length === 1 ? 'Begegnung' : 'Begegnungen'}`}</span></span>
                    </div>
                    {improvised.map((p, i) => <div key={i} className="flow-improv"><Sparkles size={12} aria-hidden /> <span className="ellipsis" title={p.note}>{p.note}</span></div>)}
                  </div>
                  <ArrowRight size={16} className="flow-arrow" aria-hidden />
                  <div className="flow-col" aria-label="Nächste">
                    <div className="flow-label">Nächste</div>
                    {transitions.length > 0
                      ? transitions.map((t, i) => (
                          <button type="button" key={i} className="next-opt" aria-keyshortcuts={i < 9 ? String(i + 1) : undefined} onClick={() => go(t.to)}>
                            <span className="snode-num">{i + 1}</span>
                            <span className="flow-text"><span className="next-when">{t.when || 'Danach'}</span><span className="flow-name">{name(t.to)}{played.has(t.to) && <span className="muted xs"> · schon gespielt</span>}</span></span>
                          </button>
                        ))
                      : <div className="flow-item start"><span className="muted small">Keine Folgeszenen hinterlegt. Wähle unten «Andere Szene».</span></div>}
                  </div>
                </div>
                <div className="row next-tools">
                  <button type="button" className="btn small ghost" disabled={!path.length} onClick={undo} title="Letzten Schritt rückgängig machen"><Undo2 size={13} /> Schritt zurück</button>
                  <Select value="" aria-label="Zu einer anderen Szene springen" onChange={e => go(e.target.value)}>
                    <option value="">Andere Szene…</option>
                    {[['Diese Session', pool], ['Weitere Szenen der Kampagne', all.filter(d => d.category === 'scene' && !pool.some(x => x.id === d.id))]].map(([l, list]: any) => list.length > 0 && <optgroup key={l} label={l}>{list.filter((d: any) => d.id !== current).map((d: any) => <option key={d.id} value={d.id}>{nm(d.name, lang)}{played.has(d.id) ? ' ✓' : ''}</option>)}</optgroup>)}
                  </Select>
                  {improv === null
                    ? <button type="button" className="btn small ghost" onClick={() => setImprov('')}><Sparkles size={13} /> Improvisiert…</button>
                    : <form className="row grow" style={{ flexWrap: 'nowrap', gap: 6 }} onSubmit={e => { e.preventDefault(); addImprov(); }}>
                        <input autoFocus className="grow" name="improv" autoComplete="off" value={improv} placeholder="Was ist passiert? z. B. Abstecher zum Schmied…" aria-label="Improvisierter Teil" onChange={e => setImprov(e.target.value)} onKeyDown={e => e.key === 'Escape' && setImprov(null)} />
                        <button className="btn small primary" disabled={!improv.trim()}>Festhalten</button>
                      </form>}
                </div>
              </div>
            )}
          </>}
          {tab === 'init' && <Encounters key={enc ?? ''} base={'/studio/session/' + encodeURIComponent(s.id)} only={runEncs} initial={enc ?? undefined} startInTracker />}
        </section>
        {notesOpen && (
          <aside className="run-notes form" aria-label="Live-Notizen">
              <div className="row"><b className="small"><NotebookPen size={14} /> Live-Notizen</b><span className="grow" /><button type="button" className="icon-btn sm" aria-label="Live-Notizen schliessen" onClick={() => setNotesOpen(false)}><X size={14} /></button></div>
              <p className="muted xs" style={{ margin: 0 }}>Stichworte während des Spiels. Danach als Log übernehmen oder vom Agenten zu einem Log formulieren lassen. Der gespielte Weg fliesst mit ein.</p>
              <MdEditor rows={14} label="Live-Notizen" value={notes ?? s.notes ?? ''} onChange={setNotes} onBlur={saveNotes} placeholder={'- Vex hat das Horn behalten\n- Renna erwähnt den Burgfelsen\n- Brannoc auf 0 TP'} />
              <div className="row">
                <button className="btn" onClick={async () => { await saveNotes(); ctx.askAgent(`Formuliere aus dem gespielten Weg und den Live-Notizen der Session «${s.title}» (${s.id}) einen DM-Log. Weg: ${wayText || 'noch keiner'}. Zeig ihn mir, bevor du ihn speicherst.`); }}><Wand2 size={14} /> Agent: Log formulieren</button>
                <span className="grow" />
                <button className="btn primary" disabled={!(notes ?? s.notes) && !path.length} onClick={async () => { await saveNotes(); const text = [wayText && `**Weg:** ${wayText}`, notes ?? s.notes].filter(Boolean).join('\n\n'); await api('/api/sessions/log', { json: { sessionId: s.id, text } }); ctx.bump(); reload(); ctx.toast({ text: 'Als DM-Log gespeichert' }); }}><Save size={14} /> Als Log übernehmen</button>
              </div>
              {s.logs.length > 0 && <><div className="section-title">Logs</div>{s.logs.map((l: any) => <div key={l.id} className="log-mini"><span className={'role-pill ' + (l.kind === 'dm' ? 'dm' : 'player')}>{ctx.userName(l.author)}</span><Rich html={md(l.text)} /></div>)}</>}
          </aside>
        )}
      </div>
    </div>
  );
}
