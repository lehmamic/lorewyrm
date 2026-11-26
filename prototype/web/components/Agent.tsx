import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Bot, Crosshair, PanelRightClose, Plus, Sparkles, Wrench, X } from 'lucide-react';
import { api, entityPath, fmtNum, locale, nm, useApi, useApp, useBusy } from '../lib';
import { Rich, md } from './Rich';
import { KindIcon } from './Icon';

type Msg = { who: 'me' | 'agent'; text: string; tools: string[]; cost?: number; error?: string; refs?: any[] };

const smooth = (): ScrollBehavior => (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
const fmtCost = (n: number, lang: 'de' | 'en') => new Intl.NumberFormat(locale(lang), { style: 'currency', currency: 'USD', minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(n);
/** errors with a next step instead of a raw exception text */
const agentError = (e: any) => `Der Agent hat nicht geantwortet (${e?.message ?? e}). Prüf, ob der Server läuft und die CLI angemeldet ist, dann nochmals senden.`;

const SUGGESTIONS: Record<string, string[]> = {
  dashboard: ['Was ist diese Woche in meinen Kampagnen offen?', 'Fass mir zusammen, was in Session 1 passiert ist, auch aus Sicht der Spieler-Logs.'],
  plan: ['Welche Vorbereitungsaufgaben für die nächste Session kannst du übernehmen?', 'Bau mir eine Begegnung für Einauge mit vier Goblin-Kriegern und berechne die Schwierigkeit.', 'Welche NSCs in Phase 1 wissen, was Veyrick verbirgt?'],
  write: ['Prüf den offenen Artikel gegen die Stilregeln und zeig mir, was nach Sprachmodell klingt.', 'Welche Artikel sind noch Entwurf und haben keine englische Fassung?'],
  // a campaign I only play in: what a player does with an assistant
  player: ['Fass mir zusammen, was bisher in der Kampagne passiert ist.', 'Wann ist die nächste Session, und habe ich bei der Terminumfrage schon abgestimmt?', 'Hilf mir, einen Log-Eintrag aus Sicht meines Charakters zur letzten Session zu schreiben.', 'Wie funktioniert Haltegriff (Grappled) nach den 2024er Regeln?'],
  session: ['Wie funktioniert Haltegriff (Grappled) nach den 2024er Regeln?', 'Gib mir spontan drei Namen für eine Wirtin in Greyford, passend zum Namensregister.', 'Mach aus meinen Live-Notizen einen Session-Log-Entwurf.'],
};

/** Studio agent: Claude Code with the dmtool MCP server, docked on the right. It can do everything the UI can. */
export function AgentChat({ area = 'plan', onClose }: { area?: string; onClose?: () => void }) {
  const { agentPrompt, clearAgentPrompt, context, lang, campaignId, campaign, user, bump, settings } = useApp();
  // the server runs the agent with my role in the active campaign
  const asPlayer = !!campaign && campaign.myRole !== 'dm';
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [sid, setSid] = useState<string | undefined>();
  const [agents] = useApi<{ id: string; label: string; available: boolean; structured: boolean }[]>('/api/agents');
  const agent = settings.agent;
  const current = agents?.find(a => a.id === agent);
  // a new conversation per agent and per campaign: a player's agent must not resume a DM conversation
  useEffect(() => { setMsgs([]); setSid(undefined); }, [agent, campaignId]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: smooth() }); }, [msgs]);
  // screen readers: announce the finished reply once (not every streamed chunk)
  const [announce, setAnnounce] = useState('');
  useEffect(() => { if (agentPrompt && !busy) { send(agentPrompt); clearAgentPrompt(); } }, [agentPrompt]);

  async function send(prompt: string) {
    if (!prompt.trim() || busy) return;
    setInput('');
    setBusy(true);
    setAnnounce('Der Agent antwortet…');
    setMsgs(m => [...m, { who: 'me', text: prompt, tools: [] }, { who: 'agent', text: '', tools: [] }]);
    const patch = (f: (m: Msg) => Msg) => setMsgs(ms => [...ms.slice(0, -1), f(ms[ms.length - 1])]);
    let wrote = false;
    let reply = '', failed = '';
    try {
      const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-campaign': campaignId, 'x-user': user }, body: JSON.stringify({ prompt, sessionId: sid, context, lang, agent, model: settings.model }) });
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const ev = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
          if (ev.type === 'session') setSid(ev.id);
          if (ev.type === 'text') { reply += ev.text; patch(m => ({ ...m, text: m.text + ev.text })); }
          if (ev.type === 'tool') {
            if (/^(create|update|delete|add|propose)_/.test(ev.name)) wrote = true;
            patch(m => ({ ...m, tools: [...m.tools, ev.name + (ev.input?.query ? ` «${ev.input.query}»` : ev.input?.id ? ` ${ev.input.id}` : ev.input?.name ? ` «${ev.input.name}»` : '')] }));
          }
          if (ev.type === 'done') { if (ev.error) failed = String(ev.error); patch(m => ({ ...m, cost: ev.cost, error: ev.error })); }
        }
      }
    } catch (e: any) {
      failed = agentError(e);
      patch(m => ({ ...m, error: failed }));
    }
    if (wrote) bump(); // the agent changed data: refresh what the UI shows
    setBusy(false);
    setAnnounce(failed ? 'Fehler: ' + failed : reply ? 'Antwort des Agenten: ' + reply : 'Der Agent ist fertig.');
  }

  return (
    <aside className="agent-dock" aria-label="Agent">
      <header>
        <span className="agent-avatar"><Sparkles size={15} /></span>
        <div className="grow">
          <b>{current?.label ?? 'Agent'}</b>{settings.model && agent === 'claude' && <span className="muted xs"> · {settings.model}</span>}
          <div className="muted xs">Lokale CLI · eigener Login · <Link to="/studio/settings/agent">ändern</Link></div>
        </div>
        <button type="button" className="icon-btn" title="Neuer Chat" aria-label="Neuer Chat" onClick={() => { setMsgs([]); setSid(undefined); }}><Plus size={16} /></button>
        {onClose && <button type="button" className="icon-btn" aria-label="Agent ausblenden" onClick={onClose}><PanelRightClose size={16} /></button>}
      </header>
      <div className="agent-body" aria-busy={busy}>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announce}</div>
        {msgs.length === 0 && (
          <div className="suggest">
            {asPlayer
              ? <p className="muted small">Du spielst in dieser Kampagne mit. Der Assistent sieht nur, was Spieler sehen (Gruppe, Sessions, Logs, Welt, Kompendium), und kann Logs schreiben und abstimmen, erst nach deiner Zustimmung. Keine Dateizugriffe.</p>
              : <p className="muted small">Kann alles, was du hier auch von Hand kannst: lesen, anlegen, ändern, löschen. Änderungen macht er erst nach deiner Zustimmung.</p>}
            {current && !current.available && <div className="note">{current.label} ist auf diesem Rechner nicht installiert. Wie in Magpie nutzt das Studio die lokal installierten Agenten mit deinem eigenen Login.</div>}
            {current?.available && !current.structured && <div className="note">{current.label} läuft im Textmodus: keine Anzeige der Werkzeugaufrufe, nicht fortsetzbar. Ungetestet.</div>}
            {(asPlayer ? SUGGESTIONS.player : SUGGESTIONS[area] ?? SUGGESTIONS.plan).map(s => <button type="button" key={s} className="chip-btn" disabled={busy} onClick={() => send(s)}><Sparkles size={14} />{s}</button>)}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={'msg ' + (m.who === 'me' ? 'me' : 'bot')}>
            {m.tools.length > 0 && <div className="tools">{m.tools.map((x, j) => <span key={j}><Wrench size={11} />{x}</span>)}</div>}
            {m.who === 'agent'
              ? (m.text ? <Rich html={md(m.text)} /> : busy && i === msgs.length - 1 && <span className="typing" role="img" aria-label="Der Agent schreibt…"><i /><i /><i /></span>)
              : <p>{m.text}</p>}
            {m.error && <div className="error" role="alert">{m.error}</div>}
            {m.cost !== undefined && <div className="muted xs num">{fmtCost(m.cost, lang)}</div>}
          </div>
        ))}
        <div ref={end} />
      </div>
      {context && <div className="agent-ctx muted xs"><Crosshair size={12} /> {context}</div>}
      <form onSubmit={e => { e.preventDefault(); send(input); }}>
        <textarea name="agent-message" autoComplete="off" value={input} onChange={e => setInput(e.target.value)} placeholder="Frag oder beauftrage den Agenten, z. B. «Bau mir eine Begegnung»…" rows={2} aria-label="Nachricht an den Agenten"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }} />
        <button type="submit" className="btn primary" disabled={busy || !input.trim()} aria-label={busy ? 'Der Agent antwortet…' : 'Senden'} aria-busy={busy}><ArrowUp size={16} /></button>
      </form>
    </aside>
  );
}

/** Web app assistant: a limited model (e.g. Gemini). Read-only, answers only from content this user may see. Mocked by a search here. */
export function WebAssistant() {
  const { lang, surface } = useApp();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, run] = useBusy();
  const [announce, setAnnounce] = useState('');
  async function send(q: string) {
    if (!q.trim() || busy) return;
    setMsgs(m => [...m, { who: 'me', text: q, tools: [] }]);
    setAnnounce('Der Assistent antwortet…');
    const r = await run(() => api('/api/assistant', { json: { q } }), 'Der Assistent hat nicht geantwortet');
    if (!r) { setInput(q); setAnnounce('Der Assistent hat nicht geantwortet. Bitte nochmals senden.'); return; }
    setInput('');
    setMsgs(m => [...m, { who: 'agent', text: r.answer, tools: [], refs: r.refs }]);
    setAnnounce('Antwort des Assistenten: ' + r.answer);
  }
  if (!open) return <button type="button" className="agent-fab" onClick={() => setOpen(true)}><Bot size={16} /> Fragen</button>;
  return (
    <aside className="agent web-assistant open" aria-label="Assistent">
      <header>
        <span className="agent-avatar alt"><Bot size={15} /></span>
        <div><b>Assistent</b><div className="muted xs">Eingeschränkt · z. B. Gemini · nur lesen (Mock)</div></div>
        <span className="grow" />
        <button type="button" className="icon-btn" aria-label="Assistent schliessen" onClick={() => setOpen(false)}><X size={16} /></button>
      </header>
      <div className="agent-body" aria-busy={busy}>
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announce}</div>
        {msgs.length === 0 && <div className="suggest">
          <p className="muted small">Beantwortet Regel- und Weltfragen aus den Inhalten, die du sehen darfst. Ändert nichts und kennt keine Geheimnisse der Spielleitung.</p>
          {['Was macht der Zustand Gepackt?', 'Wer ist Elowen Serathis?', 'Wie funktioniert Feuerball?'].map(s => <button type="button" key={s} className="chip-btn" disabled={busy} onClick={() => send(s)}><Bot size={14} />{s}</button>)}
        </div>}
        {msgs.map((m, i) => (
          <div key={i} className={'msg ' + (m.who === 'me' ? 'me' : 'bot')}>
            <p>{m.text}</p>
            {m.refs?.map(r => <a key={r.id} className="row-btn" data-ref={r.id} href={entityPath(r.id, surface)}><KindIcon kind={r.kind} /> {nm(r.name, lang)}</a>)}
          </div>
        ))}
        {busy && <div className="msg bot"><span className="typing" role="img" aria-label="Der Assistent schreibt…"><i /><i /><i /></span></div>}
      </div>
      <form onSubmit={e => { e.preventDefault(); send(input); }}>
        <textarea name="assistant-question" autoComplete="off" value={input} onChange={e => setInput(e.target.value)} placeholder="Frag etwas zu Regeln oder Welt, z. B. «Wie funktioniert Feuerball?»…" rows={2} aria-label="Frage"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }} />
        <button type="submit" className="btn primary" disabled={busy || !input.trim()} aria-label={busy ? 'Der Assistent antwortet…' : 'Senden'} aria-busy={busy}><ArrowUp size={16} /></button>
      </form>
    </aside>
  );
}
