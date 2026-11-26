import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { Bell, Check, CircleAlert, CircleCheck, Loader2, Monitor, Moon, Palette, Plug, Save, Sparkles, Sun, UserRound } from 'lucide-react';
import { api, useApi, useApp, useBusy, type Lang } from '../lib';
import { Avatar } from '../components/Profile';
import { Select } from '../components/Select';

type Agent = { id: string; label: string; binary: string; available: boolean; structured: boolean; models: string[] };
const AGENT_NOTES: Record<string, string> = {
  claude: 'Strukturierte Ausgabe: Werkzeugaufrufe sichtbar, Gespräche fortsetzbar. Nutzt deinen Claude-Login.',
  codex: 'Textmodus. Nutzt deinen OpenAI-Login. Im Prototyp ungetestet.',
  gemini: 'Textmodus. Bekommt den MCP-Server über .gemini/settings.json im Workspace, wie in Magpie. Im Prototyp ungetestet.',
};

/** settings: profile, appearance, agent (per machine), notifications, account. Same page in both surfaces. */
export function SettingsPage() {
  const { section = 'profile' } = useParams();
  const { surface } = useApp();
  const base = surface === 'studio' ? '/studio/settings' : '/settings';
  // the local agent only exists in the Studio (agent app); the web app's assistant is not configurable
  const sections: [string, string, any][] = [['profile', 'Profil', UserRound], ['appearance', 'Darstellung', Palette], ...(surface === 'studio' ? [['agent', 'Agent', Sparkles]] as any : []), ['notifications', 'Benachrichtigungen', Bell]];
  return (
    <div className="settings">
      <nav className="settings-nav">
        <h1 className="sr-only">Einstellungen</h1>
        <div className="nav-label" style={{ paddingTop: 0 }} aria-hidden="true">Einstellungen</div>
        {sections.map(([k, label, I]) => <NavLink key={k} to={`${base}/${k}`} className={() => (section === k ? 'active' : '')}><I size={15} /> {label}</NavLink>)}
      </nav>
      <div className="settings-body">
        {section === 'profile' && <ProfileSection />}
        {section === 'appearance' && <AppearanceSection />}
        {section === 'agent' && surface === 'studio' && <AgentSection />}
        {section === 'notifications' && <NotificationSection />}
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: any }) {
  return <div className="set-row"><div><div className="set-label">{label}</div>{hint && <div className="muted xs">{hint}</div>}</div><div className="set-control">{children}</div></div>;
}

function ProfileSection() {
  const ctx = useApp();
  const { user, userName } = ctx;
  const [name, setName] = useState(userName(user));
  const [busy, run] = useBusy();
  useEffect(() => setName(userName(user)), [user, userName(user)]);
  const canSave = !!name.trim() && name !== userName(user) && !busy;
  const save = () => { if (canSave) run(async () => { await api('/api/me', { method: 'PUT', json: { name } }); ctx.bump(); ctx.toast({ text: 'Profil gespeichert' }); }, 'Profil nicht gespeichert'); };
  return (
    <section>
      <h2>Profil</h2>
      <div className="set-card">
        <div className="row" style={{ gap: 14, marginBottom: 6 }}><Avatar name={name} size={52} /><div><b style={{ fontSize: 16 }}>{name}</b><div className="muted small">{user}@example.org · Login über Keycloak</div></div></div>
        <Row label="Anzeigename" hint="So sehen dich Spielleitung und Gruppe.">
          <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={e => { e.preventDefault(); save(); }}><input name="displayName" autoComplete="name" value={name} onChange={e => setName(e.target.value)} aria-label="Anzeigename" />
            <button type="submit" className="btn small primary" disabled={!canSave} aria-busy={busy}><Save size={13} aria-hidden="true" /> {busy ? 'Speichert…' : 'Speichern'}</button></form>
        </Row>
        <Row label="E-Mail" hint="Kommt aus dem Login, hier nicht änderbar."><span className="muted">{user}@example.org</span></Row>
      </div>
    </section>
  );
}

function AppearanceSection() {
  const { theme, setTheme, lang, setLang } = useApp();
  const themes: ['dark' | 'light', string, any][] = [['dark', 'Dunkel', Moon], ['light', 'Hell', Sun]];
  return (
    <section>
      <h2>Darstellung</h2>
      <div className="set-card">
        <Row label="Design">
          <div className="choice-grid two" style={{ margin: 0 }}>
            {themes.map(([k, label, I]) => <button type="button" key={k} aria-pressed={theme === k} className={'choice' + (theme === k ? ' on' : '')} onClick={() => setTheme(k)}><span className="choice-icon"><I size={16} /></span><b>{label}</b></button>)}
          </div>
        </Row>
        <Row label="Sprache" hint="Oberfläche und Kompendium. Fehlt eine Übersetzung, erscheint die andere Sprache.">
          <div className="seg" role="group" aria-label="Sprache">{(['de', 'en'] as Lang[]).map(l => <button type="button" key={l} aria-pressed={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l === 'de' ? 'Deutsch' : 'English'}</button>)}</div>
        </Row>
      </div>
    </section>
  );
}

function AgentSection() {
  const { settings, setSettings, user } = useApp();
  const [agents] = useApi<Agent[]>('/api/agents');
  const [test, setTest] = useState<{ state: 'idle' | 'run' | 'ok' | 'fail'; text?: string }>({ state: 'idle' });
  const current = agents?.find(a => a.id === settings.agent);
  async function runTest() {
    setTest({ state: 'run' });
    try {
    const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-user': user }, body: JSON.stringify({ prompt: 'Antworte nur mit: bereit', agent: settings.agent, model: settings.model }) });
    if (!r.ok) throw new Error(`Server antwortet mit ${r.status}`);
    const text = await r.text();
    const events = text.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
    const err = events.find(e => e.type === 'done' && e.error)?.error;
    const answer = events.filter(e => e.type === 'text').map(e => e.text).join('').trim();
    setTest(err ? { state: 'fail', text: err } : { state: 'ok', text: answer || 'Antwort erhalten' });
    } catch (e: any) {
      setTest({ state: 'fail', text: `Test fehlgeschlagen: ${e?.message ?? e}. Prüfe, ob der Server läuft, und versuche es nochmals.` });
    }
  }
  const list = agents ?? [];
  const pick = (a: Agent) => { setSettings({ agent: a.id, model: a.models[0] ?? '' }); setTest({ state: 'idle' }); };
  const checkedIdx = Math.max(0, list.findIndex(a => a.id === settings.agent));
  // radiogroup: arrow keys move and select, only the checked option is in the tab order
  const onRadioKey = (e: ReactKeyboardEvent, i: number) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || !list.length) return;
    e.preventDefault();
    const n = (i + d + list.length) % list.length;
    pick(list[n]);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <section>
      <h2>Agent</h2>
      <p className="muted small" style={{ marginTop: -4 }}>Gilt für diesen Rechner. Das Studio nutzt eine lokal installierte Agenten-CLI mit deinem eigenen Login, wie Magpie. Der Agent bekommt den MCP-Server des DM Tools und kann damit alles, was du in der Oberfläche auch kannst.</p>
      <div className="set-card">
        <div className="agent-options" role="radiogroup" aria-label="Agent">
          {list.map((a, i) => (
            <button type="button" key={a.id} role="radio" aria-checked={settings.agent === a.id} tabIndex={i === checkedIdx ? 0 : -1} onKeyDown={e => onRadioKey(e, i)} className={'agent-option' + (settings.agent === a.id ? ' on' : '')} onClick={() => pick(a)}>
              <span className="radio">{settings.agent === a.id && <Check size={12} />}</span>
              <span className="grow"><b>{a.label}</b><span className="muted xs" style={{ display: 'block' }}>{AGENT_NOTES[a.id]}</span></span>
              {a.available ? <span className="status-ok"><CircleCheck size={14} /> installiert</span> : <span className="status-miss"><CircleAlert size={14} /> nicht gefunden</span>}
            </button>
          ))}
        </div>
        {current && current.models.length > 0 && (
          <Row label="Modell" hint="Sonnet für den Alltag, Opus für längere Texte und Planung, Haiku für schnelle Fragen am Tisch.">
            <Select value={settings.model} onChange={e => setSettings({ model: e.target.value })} aria-label="Modell">{current.models.map(m => <option key={m} value={m}>{m}</option>)}</Select>
          </Row>
        )}
        {current && !current.available && <div className="note">Installiere <code>{current.binary}</code> und melde dich dort an. Das Studio findet die CLI über deinen PATH.</div>}
        <Row label="Verbindung testen" hint="Startet den Agenten einmal kurz mit dem MCP-Server.">
          <div className="row">
            <button className="btn small" disabled={test.state === 'run' || !current?.available} onClick={runTest} aria-busy={test.state === 'run'}>{test.state === 'run' ? <Loader2 size={13} className="spin" aria-hidden="true" /> : <Plug size={13} aria-hidden="true" />} {test.state === 'run' ? 'Teste…' : 'Testen'}</button>
            <span aria-live="polite">
              {test.state === 'ok' && <span className="status-ok"><CircleCheck size={14} aria-hidden="true" /> {test.text}</span>}
              {test.state === 'fail' && <span className="status-miss"><CircleAlert size={14} aria-hidden="true" /> {test.text}</span>}
            </span>
          </div>
        </Row>
        <Row label="Werkzeuge" hint="Was der Agent darf."><span className="muted small">MCP <code>dmtool</code> (lesen, anlegen, ändern, löschen), Dateien lesen. Keine Shell, kein Internet.</span></Row>
      </div>
    </section>
  );
}

function NotificationSection() {
  const { settings, setSettings } = useApp();
  return (
    <section>
      <h2>Benachrichtigungen</h2>
      <div className="set-card">
        <Row label="WhatsApp-Gruppe" hint="Terminumfragen, fixe Termine, neue Logs. Im Prototyp nur angezeigt."><Toggle label="WhatsApp-Gruppe" on={settings.notifyWhatsapp} onChange={v => setSettings({ notifyWhatsapp: v })} /></Row>
        <Row label="E-Mail" hint="Zusammenfassung vor jeder Session."><Toggle label="E-Mail-Zusammenfassung" on={settings.notifyEmail} onChange={v => setSettings({ notifyEmail: v })} /></Row>
      </div>
      <p className="muted xs"><Monitor size={12} /> Einstellungen werden im Prototyp nur in diesem Browser gespeichert.</p>
    </section>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)}><span /></button>;
}
