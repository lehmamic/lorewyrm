// Review mode for the prototype itself: click any element, leave a comment. Each comment records where it belongs
// (route, CSS selector, visible text, React components and source file) so an agent can implement it.
// Stored by the API in reviews/reviews.json and reviews/REVIEWS.md.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Crosshair, MessageSquarePlus, RotateCcw, Trash2, X } from 'lucide-react';
import { api, removeWithUndo, useApp, useBusy, useDialog } from '../lib';

export type Review = { id: string; n: number; status: 'open' | 'done' | 'wontfix'; type: string; text: string; author: string; at: string; route: string; surface: string; selector: string; tag: string; label: string; snippet: string; components: string[]; source?: string; resolution?: string };
const TYPES: [string, string][] = [['change', 'Änderung'], ['bug', 'Fehler'], ['idea', 'Idee'], ['question', 'Frage']];
const TYPE_LABEL = Object.fromEntries(TYPES);
const UNSTABLE = new Set(['sel', 'on', 'active', 'open', 'done', 'with-peek', 'with-dock', 'with-agent', 'review-hover']);
const esc = (v: string) => v.replace(/"/g, '\\"');

/** a reasonably stable CSS path: ids, data attributes and labels first, classes and nth-of-type as fallback */
function selectorOf(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur !== document.body && parts.length < 7) {
    if (cur.id) { parts.unshift('#' + CSS.escape(cur.id)); break; }
    let p = cur.tagName.toLowerCase();
    const attr = ['data-id', 'data-ref', 'aria-label', 'name', 'placeholder', 'role'].find(a => cur!.getAttribute(a));
    if (attr) p += `[${attr}="${esc(cur.getAttribute(attr)!.slice(0, 60))}"]`;
    else {
      const cls = [...cur.classList].filter(c => !UNSTABLE.has(c) && !/^(s|k|b|st|r|lk|g)-/.test(c)).slice(0, 2);
      if (cls.length) p += '.' + cls.map(c => CSS.escape(c)).join('.');
    }
    const parent: Element | null = cur.parentElement;
    if (parent && !attr) {
      const same = [...parent.children].filter(c => c.tagName === cur!.tagName);
      if (same.length > 1) p += `:nth-of-type(${same.indexOf(cur) + 1})`;
    }
    parts.unshift(p);
    if (attr === 'data-id' || attr === 'data-ref') break;
    cur = parent;
  }
  return parts.join(' > ');
}

const SKIP = new Set(['Routes', 'Route', 'RenderedRoute', 'Router', 'BrowserRouter', 'Outlet', 'Provider', 'Root', 'NavLink', 'Link', 'LinkWithRef', 'NavLinkWithRef']);
/** React component chain and source location of an element (dev build only) */
function reactInfo(el: Element): { components: string[]; source?: string } {
  const key = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
  let f: any = key ? (el as any)[key] : null;
  const components: string[] = [];
  let source: string | undefined;
  while (f && components.length < 4) {
    if (!source && f._debugSource) source = `${String(f._debugSource.fileName).replace(/^.*\/prototype\//, '')}:${f._debugSource.lineNumber}`;
    const t = f.type;
    const name = typeof t === 'function' ? t.displayName || t.name : null;
    if (name && !SKIP.has(name) && !components.includes(name) && /^[A-Z]/.test(name)) components.push(name);
    f = f.return;
  }
  return { components: components.reverse(), source };
}

function describe(el: Element) {
  const heading = el.closest('section, article, .panel, .tile, .session, .set-card, aside, main')?.querySelector('h1, h2, h3, .section-title, .panel-title')?.textContent?.trim();
  const label = el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('placeholder') || heading || '';
  const snippet = ((el as HTMLElement).innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  return { selector: selectorOf(el), tag: el.tagName.toLowerCase(), label: label.slice(0, 80), snippet, ...reactInfo(el) };
}

const isReviewUi = (t: EventTarget | null) => t instanceof Element && !!t.closest('.review-ui');
const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
type Pin = { r: Review; left: number; top: number };
type Rect = { left: number; top: number; width: number; height: number };
/** where to open the edit box for a button: next to it, also when it was activated by keyboard (clientX/Y = 0) */
const anchorOf = (e: React.MouseEvent<HTMLElement>) => {
  if (e.detail > 0 && (e.clientX || e.clientY)) return { x: e.clientX, y: e.clientY };
  const b = e.currentTarget.getBoundingClientRect();
  return { x: b.left, y: b.bottom };
};

export function ReviewLayer({ active, setActive, panel, setPanel }: { active: boolean; setActive: (b: boolean) => void; panel: boolean; setPanel: (b: boolean) => void }) {
  const ctx = useApp();
  const loc = useLocation();
  const nav = useNavigate();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [hover, setHover] = useState<{ el: Element; rect: Rect } | null>(null);
  const [draft, setDraft] = useState<{ x: number; y: number; target?: ReturnType<typeof describe>; edit?: Review } | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [busy, run] = useBusy();
  const load = () => api<Review[]>('/api/reviews').then(setReviews).catch(() => ctx.toast({ text: 'Review-Kommentare konnten nicht geladen werden. Läuft der Server? Seite neu laden.' }));
  useEffect(() => { load(); }, []);
  // ⌥⇧R toggles the mode from the keyboard, so an open menu stays open and can be commented on
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.altKey && e.shiftKey && e.code === 'KeyR') { e.preventDefault(); setActive(!active); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [active]);

  // capture hover and clicks on the whole page while the mode is on
  useEffect(() => {
    if (!active) { setHover(null); return; }
    // holding ⌥ passes clicks through, e.g. to open a menu and then comment on its items
    // the outline's rect is measured here, in the event, not during render
    const move = (e: MouseEvent) => {
      if (draft) return;
      if (isReviewUi(e.target) || e.altKey) { setHover(null); return; }
      const el = e.target as Element, b = el.getBoundingClientRect();
      setHover(h => (h?.el === el ? h : { el, rect: { left: b.left, top: b.top, width: b.width, height: b.height } }));
    };
    const block = (e: Event) => { if (!isReviewUi(e.target) && !(e as MouseEvent).altKey) { e.preventDefault(); e.stopPropagation(); } };
    const click = (e: MouseEvent) => {
      if (isReviewUi(e.target) || e.altKey) return;
      e.preventDefault(); e.stopPropagation();
      setDraft({ x: e.clientX, y: e.clientY, target: describe(e.target as Element) });
      setHover(null);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (draft) setDraft(null); else setActive(false); } };
    document.addEventListener('mousemove', move, true);
    document.addEventListener('mousedown', block, true);
    document.addEventListener('pointerdown', block, true);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key, true);
    document.body.classList.add('reviewing');
    return () => {
      document.removeEventListener('mousemove', move, true);
      document.removeEventListener('mousedown', block, true);
      document.removeEventListener('pointerdown', block, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key, true);
      document.body.classList.remove('reviewing');
    };
  }, [active, draft]);

  // pins follow their elements: measured outside render (interval, scroll, resize), batched in one animation frame
  const showPins = active || panel;
  const here = reviews.filter(r => r.route === loc.pathname + loc.search || r.route === loc.pathname);
  const openHere = here.filter(r => r.status === 'open');
  const openRef = useRef(openHere); openRef.current = openHere;
  const pinKey = openHere.map(r => r.id + r.selector).join('|');
  useEffect(() => {
    if (!showPins) { setPins([]); return; }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const W = window.innerWidth;
      setPins(openRef.current.map(r => {
        let el: Element | null = null;
        try { el = document.querySelector(r.selector); } catch { /* invalid selector */ }
        const rect = el?.getBoundingClientRect();
        return rect && rect.width > 0 ? { r, left: Math.min(rect.right - 10, W - 26), top: Math.max(rect.top - 10, 4) } : null;
      }).filter(Boolean) as Pin[]);
    };
    const h = () => { if (!frame) frame = requestAnimationFrame(measure); };
    h();
    const t = setInterval(h, 700);
    window.addEventListener('scroll', h, true); window.addEventListener('resize', h);
    return () => { clearInterval(t); cancelAnimationFrame(frame); window.removeEventListener('scroll', h, true); window.removeEventListener('resize', h); };
  }, [showPins, pinKey, loc.pathname, loc.search]);

  const hoverRect = hover?.rect;
  const hoverInfo = useMemo(() => (hover ? reactInfo(hover.el).components.slice(-1)[0] : ''), [hover?.el]);

  const save = (text: string, type: string) => run(async () => {
    if (draft?.edit) await api('/api/reviews', { method: 'PUT', json: { id: draft.edit.id, text, type } });
    else if (draft?.target) {
      await api('/api/reviews', { json: { ...draft.target, text, type, route: loc.pathname + loc.search, surface: ctx.surface, viewport: `${window.innerWidth}×${window.innerHeight}`, theme: ctx.theme } });
      ctx.toast({ text: 'Review-Kommentar gespeichert' });
    }
    setDraft(null); load();
  }, 'Kommentar nicht gespeichert');
  const setStatus = (r: Review, status: Review['status']) => run(async () => { await api('/api/reviews', { method: 'PUT', json: { id: r.id, status } }); load(); }, 'Status nicht geändert');
  const remove = (r: Review) => removeWithUndo({ ...ctx, bump: load }, `Kommentar #${r.n}`, () => api(`/api/reviews?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' }), x => api('/api/reviews/restore', { json: x }));
  const goTo = (r: Review) => {
    nav(r.route);
    setTimeout(() => { try { const el = document.querySelector(r.selector); el?.scrollIntoView({ block: 'center', behavior: smooth() }); el?.classList.add('review-flash'); setTimeout(() => el?.classList.remove('review-flash'), 1600); } catch { /* */ } }, 400);
  };

  return (
    <div className="review-ui">
      {active && hoverRect && (
        <div className="review-hover" style={{ left: hoverRect.left - 2, top: hoverRect.top - 2, width: hoverRect.width + 4, height: hoverRect.height + 4 }}>
          <span>{hover!.el.tagName.toLowerCase()}{hoverInfo ? ` · ${hoverInfo}` : ''}</span>
        </div>
      )}
      {active && <div className="review-banner" role="status"><Crosshair size={14} aria-hidden /> Review-Modus: Element anklicken, um zu kommentieren · <kbd>⌥</kbd>-Klick bedient die Seite normal · <kbd>Esc</kbd> oder <kbd>⌥⇧R</kbd> beendet</div>}
      {pins.map(({ r, left, top }) => (
        <button type="button" key={r.id} className={'review-pin t-' + r.type} style={{ left, top }} title={r.text}
          aria-label={`Review-Kommentar #${r.n} (${TYPE_LABEL[r.type] ?? r.type}) bearbeiten: ${r.text.slice(0, 80)}`}
          onClick={e => { e.stopPropagation(); setDraft({ ...anchorOf(e), edit: r }); }}>{r.n}</button>
      ))}
      {draft && <CommentBox draft={draft} busy={busy} onCancel={() => setDraft(null)} onSave={save}
        onDone={draft.edit ? async () => { await setStatus(draft.edit!, 'done'); setDraft(null); } : undefined}
        onDelete={draft.edit ? async () => { const r = draft.edit!; setDraft(null); await remove(r); } : undefined} />}
      {panel && <ReviewPanel reviews={reviews} here={here} onClose={() => setPanel(false)} active={active} setActive={setActive} goTo={goTo} setStatus={setStatus} remove={remove}
        edit={(r, x, y) => setDraft({ x, y, edit: r })} />}
    </div>
  );
}

function CommentBox({ draft, busy, onSave, onCancel, onDone, onDelete }: { draft: { x: number; y: number; target?: any; edit?: Review }; busy?: boolean; onSave: (t: string, type: string) => void; onCancel: () => void; onDone?: () => void; onDelete?: () => void }) {
  const [text, setText] = useState(draft.edit?.text ?? '');
  const [type, setType] = useState(draft.edit?.type ?? 'change');
  const ref = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, onCancel, { trap: false, initialFocus: false });
  useEffect(() => ref.current?.focus(), []);
  const t = draft.edit ?? draft.target;
  // position from the box's real size, measured after mount (not window size in render); always fully on screen
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const b = box.current?.getBoundingClientRect();
    const w = b?.width ?? 360, h = b?.height ?? 280, W = window.innerWidth, H = window.innerHeight;
    setPos({ left: Math.max(8, Math.min(draft.x + 12, W - w - 8)), top: Math.max(8, Math.min(draft.y + 12, H - h - 8)) });
  }, [draft.x, draft.y]);
  const title = draft.edit ? `Kommentar #${draft.edit.n}` : 'Neuer Kommentar';
  return (
    <div ref={box} className="review-box" style={pos ?? { left: 8, top: 8, visibility: 'hidden' }} role="dialog" aria-label={title}>
      <div className="row xs muted" style={{ gap: 6 }}>
        <MessageSquarePlus size={13} aria-hidden /> {title}
        <span className="grow" /><button type="button" className="icon-btn sm" aria-label="Kommentar schliessen" onClick={onCancel}><X size={13} /></button>
      </div>
      <div className="review-target">
        <code>{t.tag}</code>{t.components?.length > 0 && <span> · {t.components.slice(-2).join(' › ')}</span>}
        {(t.label || t.snippet) && <div className="muted ellipsis">«{t.label || t.snippet}»</div>}
      </div>
      <div className="chips filter-chips" role="group" aria-label="Art des Kommentars">{TYPES.map(([k, l]) => <button type="button" key={k} className={type === k ? 'on' : ''} aria-pressed={type === k} onClick={() => setType(k)}>{l}</button>)}</div>
      <textarea ref={ref} name="review-comment" autoComplete="off" rows={4} value={text} placeholder="Was soll sich ändern? z. B. «Knopf rechts ausrichten»…" aria-label="Kommentar" onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim() && !busy) onSave(text.trim(), type); }} />
      <div className="row">
        {onDelete && <button type="button" className="icon-btn sm" aria-label={`${title} löschen`} onClick={onDelete} disabled={busy}><Trash2 size={13} aria-hidden /></button>}
        {onDone && <button type="button" className="btn small ghost" onClick={onDone} disabled={busy}><Check size={13} aria-hidden /> Erledigt</button>}
        <span className="grow" /><span className="muted xs" aria-hidden>⌘↵</span>
        <button type="button" className="btn small primary" disabled={!text.trim() || busy} aria-busy={busy} aria-keyshortcuts="Meta+Enter Control+Enter" onClick={() => onSave(text.trim(), type)}>{busy ? 'Speichert…' : 'Speichern'}</button>
      </div>
    </div>
  );
}

function ReviewPanel({ reviews, here, onClose, active, setActive, goTo, setStatus, remove, edit }: {
  reviews: Review[]; here: Review[]; onClose: () => void; active: boolean; setActive: (b: boolean) => void;
  goTo: (r: Review) => void; setStatus: (r: Review, s: Review['status']) => void; remove: (r: Review) => void; edit: (r: Review, x: number, y: number) => void;
}) {
  const { userName } = useApp();
  const [scope, setScope] = useState<'here' | 'all'>('all');
  const [status, setStatusF] = useState<'open' | 'done'>('open');
  const list = (scope === 'here' ? here : reviews).filter(r => (status === 'open' ? r.status === 'open' : r.status !== 'open')).sort((a, b) => b.n - a.n);
  const open = reviews.filter(r => r.status === 'open').length;
  return (
    <aside className="review-panel" aria-label="Review">
      <header>
        <b>Review</b><span className="badge num">{open} offen</span><span className="grow" />
        <button type="button" className="icon-btn sm" aria-label="Review-Panel schliessen" onClick={onClose}><X size={14} /></button>
      </header>
      <button type="button" className={'btn full ' + (active ? '' : 'primary')} aria-pressed={active} onClick={() => setActive(!active)}><Crosshair size={14} aria-hidden /> {active ? 'Review-Modus beenden' : 'Element kommentieren'}</button>
      <div className="row" style={{ gap: 6 }}>
        <div className="seg" role="group" aria-label="Bereich">{([['all', 'Alle'], ['here', 'Diese Seite']] as const).map(([k, l]) => <button type="button" key={k} className={scope === k ? 'on' : ''} aria-pressed={scope === k} onClick={() => setScope(k)}>{l}</button>)}</div>
        <div className="seg" role="group" aria-label="Status">{([['open', 'Offen'], ['done', 'Erledigt']] as const).map(([k, l]) => <button type="button" key={k} className={status === k ? 'on' : ''} aria-pressed={status === k} onClick={() => setStatusF(k)}>{l}</button>)}</div>
      </div>
      <div className="review-list">
        {list.length === 0 && <div className="muted small pad">{status === 'open' ? 'Keine offenen Kommentare' : 'Keine erledigten Kommentare'}{scope === 'here' ? ' auf dieser Seite.' : '.'}</div>}
        {list.map(r => (
          <div key={r.id} className={'review-item t-' + r.type}>
            <div className="row xs" style={{ gap: 6 }}>
              <span className={'review-num num t-' + r.type}>{r.n}</span><b>{TYPE_LABEL[r.type] ?? r.type}</b>
              <span className="muted ellipsis" style={{ maxWidth: 150 }}>{r.route}</span><span className="grow" />
              <span className="muted">{userName(r.author)}</span>
            </div>
            <p className="small" style={{ margin: '6px 0' }}>{r.text}</p>
            {r.resolution && <p className="xs muted" style={{ margin: '0 0 6px' }}>Umgesetzt: {r.resolution}</p>}
            <div className="muted xs ellipsis"><code>{r.components.slice(-2).join(' › ') || r.tag}</code> {r.label || r.snippet}</div>
            <div className="row" style={{ gap: 4, marginTop: 6 }}>
              <button type="button" className="btn tiny ghost" aria-label={`Kommentar #${r.n} auf der Seite zeigen`} onClick={() => goTo(r)}><Crosshair size={12} aria-hidden /> Zeigen</button>
              {/* the box opens left of the panel, next to the button, also on keyboard activation */}
              <button type="button" className="btn tiny ghost" aria-label={`Kommentar #${r.n} bearbeiten`} onClick={e => { const a = anchorOf(e); edit(r, a.x - 380, a.y); }}>Bearbeiten</button>
              <span className="grow" />
              {r.status === 'open'
                ? <button type="button" className="btn tiny ghost" aria-label={`Kommentar #${r.n} als erledigt markieren`} onClick={() => setStatus(r, 'done')}><Check size={12} aria-hidden /> Erledigt</button>
                : <button type="button" className="btn tiny ghost" aria-label={`Kommentar #${r.n} wieder öffnen`} onClick={() => setStatus(r, 'open')}><RotateCcw size={12} aria-hidden /> Öffnen</button>}
              <button type="button" className="icon-btn sm" aria-label={`Kommentar #${r.n} löschen`} onClick={() => remove(r)}><Trash2 size={12} aria-hidden /></button>
            </div>
          </div>
        ))}
      </div>
      <p className="muted xs" style={{ margin: 0 }}>Liegt in <code>prototype/reviews/REVIEWS.md</code>. Sag mir «setz die Reviews um», dann arbeite ich die offenen ab und markiere sie als erledigt.</p>
    </aside>
  );
}
