import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookMarked, CalendarDays, Command, Crosshair, Globe, Home as HomeIcon, MessageSquareText, Users, X, type LucideIcon } from 'lucide-react';
import { api, AppCtx, useApp, clearEntityCache, DEFAULT_SYSTEM, inSystem, setApiCampaign, setApiUser, T, DEFAULT_SETTINGS, type IndexItem, type Lang, type Settings, type Toast } from './lib';
import { EntityView } from './components/Entity';
import { WebAssistant } from './components/Agent';
import { CommandBar } from './components/CommandBar';
import { LoginScreen, ProfileMenu } from './components/Profile';
import { Compendium } from './pages/Compendium';
import { WorldWiki } from './pages/World';
import { Sessions } from './pages/Sessions';
import { WebHome, Characters } from './pages/Home';
import { Worlds, WorldOverview } from './pages/Worlds';
import { SettingsPage } from './pages/Settings';
import { Categories } from './pages/Categories';
import { StudioShell } from './pages/Studio';
import { CampaignSwitcher, Peek } from './components/Shell';
import { RefLayer } from './components/Rich';
import { NotificationBell } from './components/Notifications';
import { ReviewLayer } from './components/Review';
import { ConfirmHost } from './components/Confirm';
import './styles.css';
import './css/components-1.css';
import './css/components-2.css';
import './css/studio.css';
import './css/characters.css';
import './css/pages.css';

function EntityPage() {
  const { id } = useParams();
  return <div className="page"><EntityView id={decodeURIComponent(id!)} /></div>;
}

/** prototype-only strip: switch between the two surfaces. Login lives in the profile menu. */
function ProtoBar({ review, setReview, panel, setPanel }: { review: boolean; setReview: (b: boolean) => void; panel: boolean; setPanel: (b: boolean) => void }) {
  const ctx = useApp();
  const loc = useLocation();
  const nav = useNavigate();
  const studio = loc.pathname.startsWith('/studio');
  const canStudio = true; // players use the app too (characters, compendium)
  return (
    <div className="proto-bar">
      <span className="proto-tag">Prototyp</span>
      <div className="seg">
        <button className={!studio ? 'on' : ''} aria-pressed={!studio} onClick={() => nav('/')}>Web-App · Gruppe</button>
        <button className={studio ? 'on' : ''} aria-pressed={studio} disabled={!canStudio} title={canStudio ? '' : 'Nur für Spielleitung und Welt-Contributors'} onClick={() => nav('/studio')}>Agenten-App · Studio</button>
      </div>
      <span className="grow" />
      <span className="muted xs">⌘P Befehlsleiste · ⌘⇧P Befehle</span>
      <div className="seg review-ui">
        <button className={review ? 'on review-on' : ''} aria-pressed={review} onClick={() => setReview(!review)} title="Element anklicken und kommentieren (⌥⇧R)"><Crosshair size={12} /> Kommentieren</button>
        <button className={panel ? 'on' : ''} aria-pressed={panel} onClick={() => setPanel(!panel)}><MessageSquareText size={12} /> Reviews</button>
      </div>
    </div>
  );
}

function WebShell() {
  const ctx = useApp();
  const t = (k: any) => (T as any)[ctx.lang][k];
  const loc = useLocation();
  const worldPath = ctx.world ? '/worlds/' + ctx.world.id.slice(2) : '/worlds';
  const links: [string, string, LucideIcon][] = [['/', 'Start', HomeIcon], ['/sessions', t('sessions'), CalendarDays], ['/characters', ctx.role === 'dm' ? 'Gruppe' : 'Mein Charakter', Users]];
  const lib: [string, string, LucideIcon][] = [[worldPath, ctx.world?.name ?? 'Welt', Globe], ['/compendium/spell', t('compendium'), BookMarked]];
  const active = (to: string, a: boolean) => a || (to.startsWith('/compendium') && loc.pathname.startsWith('/compendium')) || (to.startsWith('/worlds/') && loc.pathname.startsWith(to));
  return (
    <div className={'app' + (ctx.peek ? ' with-peek' : '')}>
      <aside className="sidebar">
        <div className="brand"><span className="logo">DM</span><b>DM Tool</b><span className="grow" /><NotificationBell placement="right" /></div>
        <CampaignSwitcher base="/" />
        <button className="search-btn" onClick={() => ctx.openPalette()}><Command size={14} /><span>{ctx.lang === 'de' ? 'Suchen' : 'Search'}</span><kbd>⌘P</kbd></button>
        <nav>
          <div className="nav-label">Kampagne</div>
          {links.map(([to, label, I]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (active(to, isActive) ? 'active' : '')}><I size={16} /> {label}</NavLink>)}
          <div className="nav-label">Bibliothek</div>
          {lib.map(([to, label, I]) => <NavLink key={label} to={to} className={({ isActive }) => (active(to, isActive) ? 'active' : '')}><I size={16} /> {label}</NavLink>)}
          <NavLink to="/worlds" end><Globe size={16} /> Alle Welten</NavLink>
        </nav>
        <span className="grow" />
        <ProfileMenu placement="up" settingsPath="/settings" />
      </aside>
      <main className="body">
        <Routes>
          <Route path="/" element={<WebHome />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/characters" element={<Characters />} />
          <Route path="/compendium/:kind?/*" element={<Compendium system={ctx.system} campaignName={ctx.campaign?.name} />} />
          <Route path="/worlds" element={<Worlds />} />
          <Route path="/worlds/:wid" element={<WorldOverview />} />
          <Route path="/worlds/:wid/wiki/*" element={<WorldWiki />} />
          <Route path="/settings/:section?" element={<SettingsPage />} />
          <Route path="/demo/categories" element={<Categories />} />
          <Route path="/e/:id" element={<EntityPage />} />
        </Routes>
      </main>
      {ctx.peek && <Peek />}
      <WebAssistant />
    </div>
  );
}

function ToastHost({ toast, onClose }: { toast: Toast | null; onClose: () => void }) {
  useEffect(() => { if (toast) { const t = setTimeout(onClose, toast.undo ? 12000 : 2500); return () => clearTimeout(t); } }, [toast]);
  // the live region stays mounted so screen readers announce the text when it changes
  return (
    <div role="status" aria-live="polite">
      {toast && (
        <div className="toast">
          <span>{toast.text}</span>
          {toast.undo && <button className="btn small" onClick={async () => { await toast.undo!(); onClose(); }}>Rückgängig</button>}
          <button className="icon-btn sm" aria-label="Meldung schliessen" onClick={onClose}><X size={13} /></button>
        </div>
      )}
    </div>
  );
}

function Root() {
  const ctx = useAppState();
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    document.documentElement.dataset.theme = ctx.theme; localStorage.setItem('theme', ctx.theme);
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', ctx.theme === 'light' ? '#f8fafc' : '#0b1020');
  }, [ctx.theme]);
  useEffect(() => { ctx.setContext(null); }, [loc.pathname]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      // ⌘P opens the command bar, ⌘⇧P with ">" (commands only); ⌘K stays as an alias
      if (mod && (e.key === 'p' || e.key === 'P' || e.key === 'k')) { e.preventDefault(); ctx.openPalette(e.shiftKey && e.key.toLowerCase() === 'p' ? '>' : ''); }
      if (mod && e.key === ',') { e.preventDefault(); nav((location.pathname.startsWith('/studio') ? '/studio' : '') + '/settings'); }
      if (e.key === 'Escape') ctx.setPeek(null);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  const surface = loc.pathname.startsWith('/studio') ? 'studio' : 'web';
  const [review, setReview] = useState(false);
  const [reviewPanel, setReviewPanel] = useState(false);
  if (!ctx.user) return <AppCtx.Provider value={{ ...ctx, surface }}><LoginScreen users={ctx.users} onLogin={ctx.setUser} /></AppCtx.Provider>;
  return (
    <AppCtx.Provider value={{ ...ctx, surface }}>
      <div className={'root surface-' + surface}>
        <ProtoBar review={review} setReview={setReview} panel={reviewPanel} setPanel={setReviewPanel} />
        <Routes>
          <Route path="/studio/*" element={<StudioShell />} />
          <Route path="/*" element={<WebShell />} />
        </Routes>
      </div>
      {ctx.palette !== null && <CommandBar initial={ctx.palette} onClose={ctx.closePalette} />}
      <RefLayer />
      <ReviewLayer active={review} setActive={setReview} panel={reviewPanel} setPanel={setReviewPanel} />
      <div className="review-ui"><ToastHost toast={ctx.currentToast} onClose={ctx.closeToast} /></div>
      <ConfirmHost />
    </AppCtx.Provider>
  );
}

function useAppState() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) ?? 'de');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('theme') as 'dark' | 'light') ?? 'dark');
  const [settings, setSettingsS] = useState<Settings>(() => { try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('settings') ?? '{}') }; } catch { return DEFAULT_SETTINGS; } });
  const [user, setUserS] = useState<string>(() => localStorage.getItem('user') ?? '');
  const [campaignId, setCampaignIdS] = useState<string>(() => localStorage.getItem('campaign') ?? 'camp:wiederkehr');
  setApiUser(user);
  const [me, setMe] = useState<any>({ users: [], campaigns: [], worlds: [] });
  const [index, setIndex] = useState<IndexItem[]>([]);
  const [rev, setRev] = useState(0);
  const [peek, setPeek] = useState<string | null>(null);
  const [palette, setPalette] = useState<string | null>(null);
  const [agentPrompt, setAgentPrompt] = useState<string | null>(null);
  const [agentOpen, setAgentOpen] = useState(true);
  const [context, setContext] = useState<string | null>(null);
  const [currentToast, setToast] = useState<Toast | null>(null);
  const campaigns: any[] = me.campaigns;
  const campaign = campaigns.find(c => c.id === campaignId) ?? campaigns[0];
  setApiCampaign(campaign?.id ?? campaignId);
  useEffect(() => { api('/api/me').then(setMe); }, [user, rev]);
  useEffect(() => { api<IndexItem[]>('/api/index').then(setIndex); }, [user, campaign?.id, rev]);
  useEffect(() => { localStorage.setItem('lang', lang); document.documentElement.lang = lang; }, [lang]);
  // refs resolve over everything; search and pickers only see the compendium of the campaign's rule system
  const byId = useMemo(() => new Map(index.map(i => [i.id, i])), [index]);
  const system: string = campaign?.ruleset ?? DEFAULT_SYSTEM;
  const sysIndex = useMemo(() => index.filter(i => inSystem(i, system)), [index, system]);
  const users: { id: string; name: string }[] = me.users;
  return {
    lang, setLang, theme, setTheme,
    settings, setSettings: (p: Partial<Settings>) => setSettingsS(s => { const n = { ...s, ...p }; localStorage.setItem('settings', JSON.stringify(n)); return n; }),
    logout: () => { localStorage.setItem('user', ''); clearEntityCache(); setUserS(''); setPeek(null); },
    user, me: me.user, setUser: (u: string) => { localStorage.setItem('user', u); setApiUser(u); clearEntityCache(); setUserS(u); setPeek(null); },
    users, userName: (id: string) => users.find(u => u.id === id)?.name ?? id,
    role: (campaign?.myRole ?? 'none') as 'dm' | 'player' | 'none',
    campaignId: campaign?.id ?? campaignId, campaigns, worlds: me.worlds as any[], campaign, world: (me.worlds as any[]).find(w => w.id === campaign?.worldId),
    setCampaignId: (id: string) => { localStorage.setItem('campaign', id); setApiCampaign(id); clearEntityCache(); setCampaignIdS(id); setPeek(null); },
    reloadMeta: () => setRev(r => r + 1),
    rev, bump: () => { clearEntityCache(); setRev(r => r + 1); },
    toast: (t: Toast) => setToast(t), currentToast, closeToast: () => setToast(null),
    index: sysIndex, byId, system, peek, setPeek, palette, openPalette: (q = '') => setPalette(q), closePalette: () => setPalette(null),
    agentOpen, setAgentOpen, askAgent: (p: string) => { setAgentOpen(true); setAgentPrompt(p); }, agentPrompt, clearAgentPrompt: () => setAgentPrompt(null),
    context: peek ? `${context ?? ''}${context ? ' und im Seitenpanel ' : ''}${peek}` : context, setContext,
  };
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><Root /></BrowserRouter>);
