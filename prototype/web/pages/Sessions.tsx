// Sessions for everyone in a campaign (web app and Studio). Reviews #91, #101–#103: a list (next session first, the past
// ones below, newest first) and a detail view per session with the date poll and the logs. Logs are articles; the
// session's logs sit in a side panel, the selected one is read (or written) in full width.
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronRight, History, Minus, NotebookPen, Pencil, Plus, Repeat, Save, Trash2, Vote as VoteIcon, X } from 'lucide-react';
import { api, confirmAction, fmtDate, localNow, plural, removeWithUndo, seriesText, useApi, useApp, useBusy, useT, useUnsavedGuard, useUrlState } from '../lib';
import { Rich, md } from '../components/Rich';
import { MdEditor } from '../components/Editor';
import { DateTimePicker } from '../components/DateTimePicker';

const VOTE = { yes: Check, maybe: Minus, no: X } as const;
const STATUS: Record<string, string> = { idea: 'Idee', polling: 'Terminumfrage', scheduled: 'Fix', played: 'Gespielt' };

/** the date a session is sorted by: its date, or the earliest proposal of a running poll */
const whenOf = (x: any): string | null => x.date ?? (x.options?.length ? [...x.options].map((o: any) => o.date).sort()[0] : null);
const VOTE_LABEL = { yes: 'Ja', maybe: 'Vielleicht', no: 'Nein' } as const;
const discardOk = () => confirmAction({ title: 'Log verwerfen?', text: 'Deine Änderungen am Log gehen verloren.', confirm: 'Verwerfen', danger: true });
const isPast = (x: any, now: string) => x.status === 'played' || (!!x.date && x.date < now);

export function Sessions() {
  const t = useT();
  const ctx = useApp();
  const { lang, role, user, userName } = ctx;
  const [data, reload] = useApi<any>('/api/sessions');
  // review #113: a notification link (?s=) selects its session; the selection is written back to the URL (deep link)
  const [sel, setSelUrl] = useUrlState('s', '');
  // the open session reports an unsaved log draft, so switching sessions can ask first
  const dirty = useRef(false);
  const setSel = async (id: string) => { if (id === sel) return; if (dirty.current && !(await discardOk())) return; dirty.current = false; setSelUrl(id); };
  if (!data) return <div className="page muted" aria-busy="true">Lädt…</div>;
  // local time, like the session dates (DateTimePicker values); toISOString would be UTC
  const now = localNow();
  const all: any[] = data.sessions;
  // review #101: next session first, the furthest in the future last; sessions without any date after them
  const upcoming = all.filter(x => !isPast(x, now)).sort((a, b) => (whenOf(a) ?? '9999').localeCompare(whenOf(b) ?? '9999'));
  // review #102: past sessions stay visible, newest first, so logs can still be written for them
  const past = all.filter(x => isPast(x, now)).sort((a, b) => (whenOf(b) ?? '').localeCompare(whenOf(a) ?? ''));
  const cur = all.find(x => x.id === sel) ?? upcoming[0] ?? past[0];
  const item = (x: any) => {
    const mineVoted = x.status === 'polling' && x.options.some((o: any) => o.votes[user]);
    return (
      <li key={x.id}><button type="button" aria-current={cur?.id === x.id ? 'true' : undefined} className={'tree-item session-item' + (cur?.id === x.id ? ' on' : '')} onClick={() => setSel(x.id)}>
        <span className={'dot st-' + x.status} aria-hidden /><span className="sr-only">{STATUS[x.status]}: </span>
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="ellipsis">{x.title}</span>
          <span className="muted xs ellipsis">{x.date ? fmtDate(x.date, lang) : x.status === 'polling' ? `Umfrage · ${plural(x.options.length, lang, ['Termin', 'Termine'])}${role === 'player' && !mineVoted ? ' · noch nicht abgestimmt' : ''}` : STATUS[x.status]}{x.logs.length ? ` · ${x.logs.length} ${x.logs.length === 1 ? 'Log' : 'Logs'}` : ''}</span>
        </span>
        {x.status === 'polling' && role === 'player' && !mineVoted && <span className="badge tiny b-polling">Abstimmen</span>}
      </button></li>
    );
  };
  return (
    <div className="sessions-split">
      <nav className="side sessions-list" aria-label="Sessions">
        <div className="muted small">{ctx.campaign?.name}</div>
        <h1 className="sessions-title">{t('sessions')}</h1>
        <div className="section-title">Kommend · {upcoming.length}</div>
        {upcoming.length === 0 && <div className="muted xs">Keine geplant.</div>}
        <ul>{upcoming.map(item)}</ul>
        {past.length > 0 && <>
          <div className="section-title"><History size={12} /> Vergangen · {past.length}</div>
          <ul>{past.map(item)}</ul>
        </>}
        {data.series && <div className="series-box"><Repeat size={13} /> <span>{seriesText(data.series)}</span></div>}
        {role === 'dm' && <p className="muted xs">Sessions planen, vorbereiten und leiten: in der Agenten-App (Studio) unter Planen.</p>}
      </nav>
      {cur ? <SessionDetail key={cur.id} x={cur} players={data.party.players.map((p: any) => p.user)} reload={reload} onDirty={d => { dirty.current = d; }} /> : <main className="page"><div className="empty">Noch keine Sessions.</div></main>}
    </div>
  );
}

/** one session: date or poll on top, then the logs; the log articles are listed in the side panel */
function SessionDetail({ x, players, reload, onDirty }: { x: any; players: string[]; reload: () => void; onDirty: (dirty: boolean) => void }) {
  const t = useT();
  const ctx = useApp();
  const { lang, role, user, userName } = ctx;
  const mine = x.logs.find((l: any) => l.author === user);
  const [open, setOpen] = useState<string | null>(null); // a log id, 'new', or null for the overview
  const [draft, setDraft] = useState<string | null>(null);
  const [proposal, setProposal] = useState('');
  useEffect(() => { setOpen(null); setDraft(null); }, [x.id]);
  const vote = async (date: string, v: string) => { await api('/api/sessions/vote', { json: { id: x.id, date, vote: v } }); reload(); };
  const log = x.logs.find((l: any) => l.id === open);
  const [busy, run] = useBusy();
  const dirty = draft !== null && draft !== (open === 'new' ? '' : log?.text ?? '');
  useUnsavedGuard(dirty);
  useEffect(() => { onDirty(dirty); }, [dirty]);
  useEffect(() => () => onDirty(false), []);
  /** leave the editor (or switch logs): asks first when the draft has changes */
  const leave = async (next: () => void) => { if (dirty && !(await discardOk())) return; next(); };
  const saveNew = () => run(async () => { if (!draft?.trim()) return; const e = await api('/api/sessions/log', { json: { sessionId: x.id, text: draft } }); setDraft(null); ctx.bump(); reload(); setOpen(e.id); ctx.toast({ text: 'Log gespeichert' }); }, 'Log nicht gespeichert');
  const saveEdit = () => run(async () => { if (draft === null || !log) return; await api('/api/sessions/log', { method: 'PUT', json: { id: log.id, text: draft } }); setDraft(null); ctx.bump(); reload(); ctx.toast({ text: 'Log gespeichert' }); }, 'Log nicht gespeichert');
  const del = async (l: any) => { await removeWithUndo(ctx, 'Log', () => api(`/api/sessions/log?sessionId=${encodeURIComponent(x.id)}&id=${encodeURIComponent(l.id)}`, { method: 'DELETE' }), r => api('/api/sessions/log/restore', { json: { sessionId: x.id, snapshot: r.snapshot } })); setOpen(null); reload(); };
  const excerpt = (s: string) => s.replace(/[#*_>`[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);

  return (
    <div className="session-detail">
      <main className="session-main">
        <div className="row session-head">
          <div className="grow"><h2>{x.title}</h2>
            <div className="muted small">{x.date ? <><CalendarDays size={13} /> {fmtDate(x.date, lang)}</> : x.status === 'polling' ? 'Termin wird gerade abgestimmt' : 'Noch ohne Termin'}</div></div>
          <span className={'badge b-' + x.status}>{STATUS[x.status]}</span>
        </div>

        {open === 'new' || (log && draft !== null) ? (
          <section className="log-full form">
            <div className="row"><b>{open === 'new' ? 'Eigener Log' : 'Log bearbeiten'}</b><span className="grow" /><span className="muted xs">{role === 'dm' ? 'Was ist tatsächlich passiert?' : 'Tagebuch deines Charakters, Zusammenfassung, Notizen'}</span></div>
            <MdEditor autoFocus rows={22} label="Log" value={draft ?? ''} onChange={setDraft} placeholder={role === 'dm' ? 'Was ist tatsächlich passiert? Markdown geht, z. B. **Kampf am Fluss**…' : 'Tagebuch deines Charakters, Zusammenfassung, Notizen; Markdown geht…'} />
            <div className="row"><span className="grow" /><button type="button" className="btn ghost" disabled={busy} onClick={() => leave(() => { setDraft(null); if (open === 'new') setOpen(null); })}>Abbrechen</button>
              <button type="button" className="btn primary" disabled={!draft?.trim() || busy} aria-busy={busy} onClick={open === 'new' ? saveNew : saveEdit}><Save size={14} aria-hidden="true" /> {busy ? 'Speichert…' : 'Speichern'}</button></div>
          </section>
        ) : log ? (
          <article className="log-full">
            <div className="row log-full-head">
              <button type="button" className="btn tiny ghost" onClick={() => setOpen(null)}>← Zur Session</button>
              <span className="grow" />
              {log.author === user && <>
                 <button type="button" className="btn small" onClick={() => setDraft(log.text)}><Pencil size={13} aria-hidden="true" /> Bearbeiten</button>
                <button type="button" className="icon-btn" aria-label={`Log von ${userName(log.author)} löschen`} onClick={() => del(log)}><Trash2 size={14} /></button>
              </>}
            </div>
            <div className="row" style={{ gap: 8 }}><span className={'role-pill ' + (log.kind === 'dm' ? 'dm' : 'player')}>{log.kind === 'dm' ? 'Spielleitung' : 'Spieler'}</span><b>{userName(log.author)}</b><span className="muted small">{fmtDate(log.at, lang)}</span></div>
            <Rich html={md(log.text)} className="log-text" />
          </article>
        ) : (
          <>
            {x.status === 'polling' && (
              <section className="panel">
                <div className="panel-title"><VoteIcon size={15} /> Wann passt es dir?</div>
                <table className="poll">
                  <thead><tr><th>Termin</th>{players.map(p => <th key={p}>{userName(p)}</th>)}<th /></tr></thead>
                  <tbody>
                    {x.options.map((o: any) => {
                      const yes = Object.values(o.votes).filter(v => v === 'yes').length;
                      const best = Math.max(...x.options.map((oo: any) => Object.values(oo.votes).filter(v => v === 'yes').length));
                      // only highlight a date somebody said yes to (best = 0 would highlight every row)
                      const isBest = best > 0 && yes === best;
                      const when = fmtDate(o.date, lang);
                      return (
                        <tr key={o.date} className={isBest ? 'best' : ''}>
                          <td><b>{when}</b>{isBest && <span className="sr-only"> (meiste Zusagen)</span>}<div className="muted xs">{plural(yes, lang, ['Zusage', 'Zusagen'])}{o.proposedBy && ` · Vorschlag von ${userName(o.proposedBy)}`}</div></td>
                          {players.map(p => {
                            const v = o.votes[p] as keyof typeof VOTE | undefined;
                            const I = v && VOTE[v];
                            return <td key={p} className={'v v-' + (v ?? 'none')}>
                              {p === user
                                ? <span className="vote-btns" role="group" aria-label={`Deine Antwort für ${when}`}>{(['yes', 'maybe', 'no'] as const).map(k => { const B = VOTE[k]; return <button type="button" key={k} aria-pressed={v === k} aria-label={`${VOTE_LABEL[k]} für ${when}`} title={VOTE_LABEL[k]} className={v === k ? 'on' : ''} onClick={() => vote(o.date, k)}><B size={13} aria-hidden="true" /></button>; })}</span>
                                : I ? <><I size={15} aria-hidden="true" /><span className="sr-only">{VOTE_LABEL[v!]}</span></> : <><span className="muted" aria-hidden="true">·</span><span className="sr-only">keine Antwort</span></>}
                            </td>;
                          })}
                          <td className="right">{role === 'dm' && <button type="button" className="btn small" onClick={async () => { await api('/api/sessions/schedule', { json: { id: x.id, date: o.date } }); reload(); }}>{t('schedule')}</button>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {role === 'player' && (
                  <form className="row" onSubmit={e => { e.preventDefault(); if (proposal) { vote(proposal, 'propose'); setProposal(''); } }}>
                    <span className="muted small">Passt keiner?</span><DateTimePicker value={proposal} aria-label="Gegenvorschlag" placeholder="Eigenen Termin wählen" onChange={setProposal} /><button className="btn small" disabled={!proposal}>{t('propose')}</button>
                  </form>
                )}
              </section>
            )}
            <section className="session-logs-overview">
              {/* review #127: everyone in the campaign writes a log, right from the overview */}
              <div className="section-title row">Logs · {x.logs.length}<span className="grow" />
                {role !== 'none' && (mine
                  ? <button type="button" className="btn tiny" onClick={() => setOpen(mine.id)}><NotebookPen size={12} aria-hidden="true" /> Meinen Log öffnen</button>
                  : <button type="button" className="btn tiny primary" onClick={() => { setOpen('new'); setDraft(''); }}><Plus size={12} /> {role === 'dm' ? 'Log schreiben' : 'Eigenen Log schreiben'}</button>)}
              </div>
              {x.logs.length === 0 && <div className="empty-state"><NotebookPen size={20} /><b>Noch keine Logs</b><span className="muted small">{x.status === 'played' ? 'Wie war die Session? Schreib deinen Log.' : 'Logs können schon vorher entstehen, etwa Erwartungen oder Vorbereitung deines Charakters.'}</span></div>}
              <div className="log-cards">
                {x.logs.map((l: any) => (
                  <button type="button" key={l.id} className="log-card" onClick={() => setOpen(l.id)}>
                    <span className="row" style={{ gap: 6 }}><span className={'role-pill ' + (l.kind === 'dm' ? 'dm' : 'player')}>{userName(l.author)}</span><span className="muted xs">{fmtDate(l.at, lang)}</span></span>
                    <span className="log-card-excerpt">{excerpt(l.text)}{l.text.length > 90 ? '…' : ''}</span>
                    <span className="muted xs">Ganzen Log lesen <ChevronRight size={11} aria-hidden="true" /></span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      <aside className="session-side" aria-label="Logs dieser Session">
        <div className="section-title" style={{ marginTop: 0 }}>Logs dieser Session</div>
        {x.logs.map((l: any) => (
          <button type="button" key={l.id} aria-current={open === l.id ? 'true' : undefined} className={'log-row' + (open === l.id ? ' on' : '')} onClick={() => { if (open !== l.id) leave(() => { setOpen(l.id); setDraft(null); }); }}>
            <NotebookPen size={13} aria-hidden="true" />
            <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis" style={{ display: 'block' }}>{userName(l.author)}{l.kind === 'dm' ? ' (Spielleitung)' : ''}</b><span className="muted xs ellipsis" style={{ display: 'block' }}>{excerpt(l.text) || '–'}</span></span>
          </button>
        ))}
        {x.logs.length === 0 && <div className="muted xs">Noch keine.</div>}
        {!mine && role !== 'none' && <button type="button" className="btn small primary full" onClick={() => leave(() => { setOpen('new'); setDraft(''); })}><Plus size={13} /> {role === 'dm' ? 'Log schreiben' : 'Eigenen Log schreiben'}</button>}
        {mine && open !== mine.id && <button type="button" className="btn small full" onClick={() => leave(() => { setOpen(mine.id); setDraft(null); })}>Meinen Log öffnen</button>}
      </aside>
    </div>
  );
}
