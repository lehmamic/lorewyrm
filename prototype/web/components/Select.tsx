// Review #89: one dropdown for the whole app instead of the browser's native select.
// Drop-in for <select>: takes the same <option>/<optgroup> children and calls onChange with { target: { value } },
// so `onChange={e => set(e.target.value)}` keeps working. The list opens in a layer above everything (no clipping in
// scrolling sidebars), with keyboard support and a filter field for long lists.
import { Children, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

type Opt = { value: string; label: ReactNode; text: string; group?: string; disabled?: boolean };
type Props = {
  value?: string | number | null; onChange?: (e: { target: { value: string } }) => void; children?: ReactNode;
  className?: string; style?: React.CSSProperties; disabled?: boolean; title?: string; autoFocus?: boolean; id?: string;
  'aria-label'?: string; placeholder?: string; name?: string;
};

const textOf = (n: ReactNode): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join('') : isValidElement(n) ? textOf((n.props as any).children) : '');

/** flattens <option>, <optgroup>, fragments, arrays and conditionals into a list */
function collect(children: ReactNode, group?: string, out: Opt[] = []) {
  Children.forEach(children, c => {
    if (!isValidElement(c)) return;
    const p: any = c.props;
    if (c.type === Fragment) collect(p.children, group, out);
    else if (c.type === 'optgroup') collect(p.children, p.label, out);
    else if (c.type === 'option') out.push({ value: String(p.value ?? textOf(p.children)), label: p.children, text: textOf(p.children), group, disabled: p.disabled });
  });
  return out;
}

export function Select({ value, onChange, children, className, style, disabled, title, autoFocus, id, placeholder, ...rest }: Props) {
  const opts = useMemo(() => collect(children), [children]);
  const v = value === null || value === undefined ? '' : String(value);
  const cur = opts.find(o => o.value === v) ?? (v === '' ? undefined : undefined);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; maxH: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const filterable = opts.length > 9;
  const uid = useId();
  const listId = uid + '-list';
  const optId = (i: number) => `${uid}-opt-${i}`;

  const shown = useMemo(() => (q ? opts.filter(o => o.text.toLowerCase().includes(q.toLowerCase())) : opts), [opts, q]);
  // the highlighted option, for aria-activedescendant on whichever element has focus (field button or filter input)
  const activeId = open && hi >= 0 && hi < shown.length ? optId(hi) : undefined;

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom, above = r.top;
    const down = below > 260 || below >= above;
    setPos({ left: Math.min(r.left, window.innerWidth - Math.max(r.width, 220) - 8), width: Math.max(r.width, 220), maxH: Math.max(160, Math.min(380, (down ? below : above) - 16)), ...(down ? { top: r.bottom + 4 } : { bottom: window.innerHeight - r.top + 4 }) });
  };
  useLayoutEffect(() => { if (open) { place(); setQ(''); setHi(Math.max(0, opts.findIndex(o => o.value === v))); } }, [open]);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const scroll = (e: Event) => { if (!pop.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off); window.addEventListener('scroll', scroll, true); window.addEventListener('resize', place);
    return () => { document.removeEventListener('mousedown', off); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', place); };
  }, [open]);
  useEffect(() => { pop.current?.querySelector('.sel-opt.hi')?.scrollIntoView({ block: 'nearest' }); }, [hi, open]);

  const pick = (o?: Opt) => { if (!o || o.disabled) return; setOpen(false); btn.current?.focus(); if (o.value !== v) onChange?.({ target: { value: o.value } }); };
  const key = (e: React.KeyboardEvent) => {
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true); } return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(shown.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(shown[hi]); }
    else if (e.key === 'Tab') setOpen(false);
  };

  let lastGroup: string | undefined;
  return (
    <>
      <button ref={btn} type="button" id={id} className={'sel' + (open ? ' open' : '') + (className ? ' ' + className : '')} style={style} disabled={disabled} title={title} autoFocus={autoFocus}
        role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-activedescendant={filterable ? undefined : activeId} aria-label={rest['aria-label']} onClick={() => setOpen(o => !o)} onKeyDown={key}>
        <span className={'sel-value' + (!cur || cur.value === '' ? ' muted' : '')}>{cur ? cur.label : placeholder ?? opts[0]?.label ?? ''}</span>
        <ChevronDown size={14} className="sel-chev" aria-hidden />
      </button>
      {open && pos && createPortal(
        <div ref={pop} className="sel-pop" onKeyDown={key}
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, minWidth: pos.width, maxHeight: pos.maxH }}>
          {filterable && <div className="sel-filter"><Search size={13} aria-hidden /><input autoFocus type="search" name="select-filter" autoComplete="off" spellCheck={false} value={q} placeholder="Filtern, z. B. Anfangsbuchstaben…" aria-label={rest['aria-label'] ? `${rest['aria-label']} filtern` : 'Filtern'}
            role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={activeId} onChange={e => { setQ(e.target.value); setHi(0); }} /></div>}
          <div className="sel-list" id={listId} role="listbox" aria-label={rest['aria-label']}>
            {shown.length === 0 && <div className="sel-empty" role="presentation">Nichts gefunden</div>}
            {shown.map((o, i) => {
              const head = o.group !== lastGroup && o.group ? <div key={'g' + i} className="sel-group" role="presentation">{o.group}</div> : null;
              lastGroup = o.group;
              return [head, (
                <div key={o.value + i} id={optId(i)} role="option" aria-selected={o.value === v} aria-disabled={o.disabled}
                  className={'sel-opt' + (i === hi ? ' hi' : '') + (o.value === v ? ' on' : '') + (o.disabled ? ' disabled' : '') + (o.value === '' ? ' none' : '')}
                  onMouseEnter={() => setHi(i)} onMouseDown={e => e.preventDefault()} onClick={() => pick(o)}>
                  <span className="sel-opt-label">{o.label}</span>{o.value === v && <Check size={13} className="sel-check" aria-hidden />}
                </div>
              )];
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
