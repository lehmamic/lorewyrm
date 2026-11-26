// Review #133: one date and time picker for the whole app instead of the browser's datetime-local field.
// Value and onChange use the same string as the native field ("YYYY-MM-DDTHH:MM", empty for none), so it drops in.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { locale, useApp, type Lang } from '../lib';

/** weekday headers, Monday first, from Intl (5 Jan 2026 is a Monday) */
const dows = (lang: Lang) => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(lang), { weekday: 'short' }).format(new Date(2026, 0, 5 + i)).replace(/\.$/, ''));
const TIMES = ['14:00', '17:00', '18:00', '19:00', '19:30', '20:00'];
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (v?: string | null) => { const m = v?.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/); return m ? { date: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] ? `${m[4]}:${m[5]}` : '' } : null; };

/** «Sa., 16. Jan. 2027, 14:00» via Intl in the UI language */
export function fmtDateTime(v?: string | null, lang: Lang = 'de') {
  const p = parse(v);
  if (!p) return '';
  const date = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const;
  if (!p.time) return new Intl.DateTimeFormat(locale(lang), date).format(new Date(p.date + 'T12:00'));
  return new Intl.DateTimeFormat(locale(lang), { ...date, hour: '2-digit', minute: '2-digit' }).format(new Date(`${p.date}T${p.time}`));
}

type Props = { value?: string | null; onChange: (v: string) => void; 'aria-label'?: string; placeholder?: string; clearable?: boolean; className?: string; defaultTime?: string };

export function DateTimePicker({ value, onChange, placeholder = 'Datum wählen', clearable = true, className, defaultTime = '19:00', ...rest }: Props) {
  const { lang } = useApp();
  const cur = parse(value);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => { const d = cur ? new Date(cur.date + 'T12:00') : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [time, setTime] = useState(cur?.time || defaultTime);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const today = ymd(new Date());

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const W = 300, H = 400;
    const down = window.innerHeight - r.bottom > H || window.innerHeight - r.bottom >= r.top;
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - W - 8)), ...(down ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }) });
  };
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const p = parse(value);
    if (p) { const d = new Date(p.date + 'T12:00'); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setTime(p.time || defaultTime); }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus(); } };
    const scroll = (e: Event) => { if (!pop.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc, true); window.addEventListener('scroll', scroll, true); window.addEventListener('resize', place);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc, true); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', place); };
  }, [open]);

  const emit = (date: string, t = time) => onChange(`${date}T${t || defaultTime}`);
  const pickDay = (date: string) => emit(date);
  const pickTime = (t: string) => { setTime(t); if (cur) emit(cur.date, t); };

  // the month grid, Monday first, with the days of the neighbouring months to fill the weeks
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  const weeks = cells[35].getMonth() !== month.getMonth() ? 5 : 6;
  const move = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1));

  const dayKey = (e: React.KeyboardEvent, d: Date) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = new Date(d); n.setDate(n.getDate() + step);
    if (n.getMonth() !== month.getMonth()) setMonth(new Date(n.getFullYear(), n.getMonth(), 1));
    setTimeout(() => (pop.current?.querySelector(`[data-day="${ymd(n)}"]`) as HTMLElement | null)?.focus());
  };

  const monthLabel = new Intl.DateTimeFormat(locale(lang), { month: 'long' }).format(month);
  const canClear = clearable && !!cur;

  return (
    <span className="dtp-wrap">
      <button ref={btn} type="button" className={'dtp' + (open ? ' open' : '') + (cur ? '' : ' empty') + (canClear ? ' has-clear' : '') + (className ? ' ' + className : '')} aria-haspopup="dialog" aria-expanded={open} aria-label={rest['aria-label'] ? `${rest['aria-label']}: ${cur ? fmtDateTime(value, lang) : placeholder}` : undefined} onClick={() => setOpen(o => !o)}>
        <CalendarDays size={14} aria-hidden />
        <span className="dtp-value">{cur ? fmtDateTime(value, lang) : placeholder}</span>
      </button>
      {/* sibling of the field button, not inside it (no interactive element nested in a button) */}
      {canClear && <button type="button" className="dtp-clear" aria-label={rest['aria-label'] ? `${rest['aria-label']} entfernen` : 'Datum entfernen'} onClick={() => { onChange(''); btn.current?.focus(); }}><X size={12} aria-hidden /></button>}
      {open && pos && createPortal(
        <div ref={pop} className="dtp-pop" role="dialog" aria-label={rest['aria-label'] ?? 'Datum wählen'} style={{ left: pos.left, top: pos.top, bottom: pos.bottom }}>
          <div className="dtp-head">
            <button type="button" className="icon-btn sm" aria-label="Voriger Monat" onClick={() => move(-1)}><ChevronLeft size={16} /></button>
            <b className="grow" aria-live="polite">{monthLabel} <span className="muted">{month.getFullYear()}</span></b>
            <button type="button" className="icon-btn sm" aria-label="Nächster Monat" onClick={() => move(1)}><ChevronRight size={16} /></button>
          </div>
          {/* a plain group of day buttons (each names its full date); not role=grid, which would need rows and gridcells */}
          <div className="dtp-grid" role="group" aria-label={`${monthLabel} ${month.getFullYear()}`}>
            {dows(lang).map(d => <span key={d} className="dtp-dow" aria-hidden>{d}</span>)}
            {cells.slice(0, weeks * 7).map(d => {
              const k = ymd(d);
              const out = d.getMonth() !== month.getMonth();
              return (
                <button key={k} type="button" data-day={k} tabIndex={k === (cur?.date ?? today) ? 0 : -1}
                  className={'dtp-day' + (out ? ' out' : '') + (k === today ? ' today' : '') + (k === cur?.date ? ' on' : '') + (d.getDay() === 0 || d.getDay() === 6 ? ' we' : '')}
                  aria-pressed={k === cur?.date} aria-label={d.toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  onClick={() => pickDay(k)} onKeyDown={e => dayKey(e, d)}>{d.getDate()}</button>
              );
            })}
          </div>
          <div className="dtp-time">
            <Clock size={13} className="muted" aria-hidden />
            <div className="dtp-chips">
              {TIMES.map(t => <button key={t} type="button" className={'num' + (t === time ? ' on' : '')} aria-pressed={t === time} onClick={() => pickTime(t)}>{t}</button>)}
            </div>
            <input className="dtp-time-input num" name="time" autoComplete="off" inputMode="numeric" spellCheck={false} aria-label="Uhrzeit (hh:mm)" value={time} maxLength={5} placeholder="19:30…"
              onChange={e => { let v = e.target.value.replace(/[^\d:]/g, ''); if (/^\d{4}$/.test(v)) v = `${v.slice(0, 2)}:${v.slice(2)}`; setTime(v); if (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) && cur) emit(cur.date, v); }} />
          </div>
          <div className="dtp-foot">
            <button type="button" className="btn tiny ghost" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); pickDay(today); }}>Heute</button>
            {clearable && cur && <button type="button" className="btn tiny ghost" onClick={() => { onChange(''); setOpen(false); }}>Entfernen</button>}
            <span className="grow" />
            <button type="button" className="btn tiny primary" onClick={() => { setOpen(false); btn.current?.focus(); }}>Fertig</button>
          </div>
        </div>,
        document.body,
      )}
    </span>
  );
}
