import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Clapperboard, Eye, GripVertical, Link2, MapPin, Pencil, Plus, Save, Sparkles, Swords, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { marked } from 'marked';
import { api, ARTICLE_CATEGORIES, catLabel, confirmAction, DOC_CATEGORIES, entityPath, FACTION_CATEGORIES, PLACE_CATEGORIES, KIND_LABEL, nm, plural, removeWithUndo, useApi, useApp, useBusy, useListNav, useUnsavedGuard, withUndo, ARTICLE_STATUS, statusTip } from '../lib';
import { scenesOf } from './SceneGraph';
import { CATEGORY_ICONS, docIcon, KindIcon } from './Icon';
import { Rich, md, toggleTask } from './Rich';
import { StatBlockPicker } from './StatBlock';
import { NpcSheetLink } from '../pages/CharacterPages';
import { Select } from './Select';

/**
 * Combobox wiring for an input with a suggestion list (useListNav): ↑/↓ move, Enter picks, Escape closes.
 * Spread `input` on the <input>, `list` on the <ul>, `option(i)` on each <li> (keep onMouseDown for the mouse).
 */
export function useCombo<T>(items: T[], open: boolean, onPick: (item: T) => void, opts: { onEnter?: () => void; onEscape?: () => void } = {}) {
  const nav = useListNav(open ? items : [], onPick, opts);
  const listId = useId();
  const optId = (i: number) => `${listId}-o${i}`;
  return {
    ...nav,
    input: {
      role: 'combobox' as const, 'aria-autocomplete': 'list' as const, 'aria-expanded': open, 'aria-controls': listId,
      'aria-activedescendant': open && nav.active >= 0 ? optId(nav.active) : undefined, autoComplete: 'off', onKeyDown: nav.onKeyDown,
    },
    list: { id: listId, role: 'listbox' as const },
    option: (i: number, className = '') => ({
      id: optId(i), role: 'option' as const, 'aria-selected': i === nav.active,
      className: (className + (i === nav.active ? ' hi' : '')).trim() || undefined, onMouseEnter: () => nav.setActive(i),
    }),
  };
}

/** markdown with write/preview toggle; the preview is auto-linked like everywhere else */
export function MdEditor({ value, onChange, rows = 14, placeholder, compact, label, onBlur, autoFocus }: { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; compact?: boolean; label?: string; onBlur?: () => void; autoFocus?: boolean }) {
  const [preview, setPreview] = useState(false);
  if (compact) return (
    <div className={'md-editor compact' + (preview ? ' previewing' : '')}>
      <button type="button" className="md-toggle" aria-label={preview ? `${label ?? 'Text'} bearbeiten` : `Vorschau von ${label ?? 'Text'}`} title={preview ? 'Bearbeiten' : 'Vorschau (Markdown)'} onClick={() => setPreview(p => !p)}>{preview ? <Pencil size={11} /> : <Eye size={11} />}<span>MD</span></button>
      {preview
        ? <div className="md-preview" onDoubleClick={() => setPreview(false)}><Rich html={md(value || '_Leer_')} onTask={(n, c) => onChange(toggleTask(value, n, c))} /></div>
        : <textarea className="md-input resizable" aria-label={label} rows={rows} value={value} placeholder={placeholder} autoFocus={autoFocus} onBlur={onBlur} onChange={e => onChange(e.target.value)} />}
    </div>
  );
  return (
    <div className="md-editor">
      <div className="md-bar">
        <div className="seg" role="group" aria-label={label ? `${label}: Ansicht` : 'Ansicht'}>
          <button type="button" className={!preview ? 'on' : ''} aria-pressed={!preview} onClick={() => setPreview(false)}><Pencil size={12} aria-hidden /> Schreiben</button>
          <button type="button" className={preview ? 'on' : ''} aria-pressed={preview} onClick={() => setPreview(true)}><Eye size={12} aria-hidden /> Vorschau</button>
        </div>
      </div>
      {preview
        ? <div className="md-preview"><Rich html={md(value || '_Leer_')} onTask={(n, c) => onChange(toggleTask(value, n, c))} /></div>
        : <textarea className="md-input" aria-label={label} rows={rows} value={value} placeholder={placeholder} autoFocus={autoFocus} onBlur={onBlur} onChange={e => onChange(e.target.value)} />}
    </div>
  );
}

type FieldKind = 'faction' | 'text' | 'long' | 'places' | 'items';
// review #45: NPCs have a main text like every article; these fields come on top (multi-line ones are markdown)
export const NPC_FIELDS: [string, string, FieldKind, string?][] = [
  ['role', 'Rolle (Zeile unter dem Namen)', 'text'],
  // review #36: this is the faction or affiliation, not the player group
  ['group', 'Fraktion / Gruppierung', 'faction', 'Ein Artikel der Kampagne oder der Welt. Ordnet den NSC im Beziehungsgraphen ein.'],
  ['location', 'Ort', 'places', 'Ein Ort aus der Kampagne oder der Welt.'],
  ['appearance', 'Aussehen', 'long'], ['background', 'Hintergrund', 'long'], ['motivation', 'Motivation', 'long'], ['relations', 'Beziehungen', 'long'],
  ['secret', 'Verbirgt (nur DM)', 'long'], ['rumors', 'Gerüchte', 'long'],
  ['loot', 'Beute', 'items', 'Gegenstände aus dem Kompendium oder frei. Mit der Maus über einen Eintrag fahren zeigt die Daten.'],
];

/** loot used to be a comma separated string; now a list of compendium ids or free names */
export const lootList = (v: any): string[] => (Array.isArray(v) ? v : String(v ?? '').split(',').map(x => x.trim()).filter(Boolean));

/** several items as chips, each with the usual hover preview (review #46) */
function LootInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { index, lang, byId, surface } = useApp();
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const term = q.trim().toLowerCase();
  const hits = index.filter(i => i.kind === 'item' && (!term || [i.name.de, i.name.en].some(n => n?.toLowerCase().includes(term)))).slice(0, 8);
  const add = (v: string) => { if (v && !value.includes(v)) onChange([...value, v]); setQ(''); };
  const label = (v: string) => { const it = byId.get(v); return it ? nm(it.name, lang) : v; };
  const open = focus && (hits.length > 0 || !!term);
  const rows: string[] = [...hits.map(h => h.id), ...(term ? ['__free'] : [])];
  const combo = useCombo(rows, open, r => add(r === '__free' ? q.trim() : r), {
    onEnter: () => { const exact = hits.find(h => [h.name.de, h.name.en].some(n => n?.toLowerCase() === term)); add(exact?.id ?? q.trim()); },
    onEscape: () => setFocus(false),
  });
  return (
    <div className="loot-input">
      {value.map(v => (
        <span key={v} className={'chip-sel' + (byId.get(v) ? ' ref' : '')}>
          {byId.get(v) ? <><KindIcon kind="item" size={11} /><a data-ref={v} href={entityPath(v, surface)}>{label(v)}</a></> : label(v)}
          <button type="button" className="icon-btn sm" aria-label={`${label(v)} entfernen`} onClick={() => onChange(value.filter(x => x !== v))}><X size={11} /></button>
        </span>
      ))}
      <div className="suggest-input">
        <input {...combo.input} name="loot" value={q} aria-label="Beute hinzufügen" placeholder={value.length ? 'Weiterer Gegenstand…' : 'z. B. Heiltrank, Langschwert, 30\u00a0GM…'}
          onChange={e => { setQ(e.target.value); setFocus(true); }} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} />
        {open && (
          <ul className="dropdown" {...combo.list} aria-label="Vorschläge">
            {hits.map((h, i) => <li key={h.id} {...combo.option(i)} onMouseDown={e => { e.preventDefault(); add(h.id); }}><KindIcon kind="item" size={12} /> <b>{nm(h.name, lang)}</b><span className="muted xs">{lang === 'de' ? h.name.en : h.name.de}</span><span className="grow" /><span className="badge tiny">Kompendium</span></li>)}
            {term && <li {...combo.option(hits.length)} onMouseDown={e => { e.preventDefault(); add(q.trim()); }}><Plus size={12} aria-hidden /> «{q.trim()}» als freien Eintrag</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * Lookup on articles (review #63, #64): campaign articles and places plus world articles.
 * Stores the display name in `field` and the article id in `field + 'Ref'`, so the graph can drill down.
 * A name without a match can be created as a new campaign article right away.
 */
function RefInput({ name, refId, onChange, prefer, label }: { name: string; refId?: string | null; onChange: (name: string, ref: string | null) => void; prefer: string[]; label: string }) {
  const { index, lang, campaignId, surface } = useApp();
  const [docs, reload] = useApi<any[]>(`/api/items?kind=doc&campaignId=${encodeURIComponent(campaignId)}`);
  const [focus, setFocus] = useState(false);
  const [busy, run] = useBusy();
  const term = (name ?? '').trim().toLowerCase();
  const pool = useMemo(() => [
    ...(docs ?? []).filter(d => !['scene', 'plot'].includes(d.category)).map(d => ({ id: d.id, kind: 'doc', name: nm(d.name, lang).replace(/^Phase \d+, Ort:\s*/, ''), cat: d.category ?? 'general', from: 'Kampagne' })),
    ...index.filter(i => i.kind === 'world').map(i => ({ id: i.id, kind: 'world', name: nm(i.name, lang), cat: (i as any).meta?.category ?? 'general', from: 'Welt' })),
  ], [index, docs, lang]);
  const hits = pool.filter(p => !term || p.name.toLowerCase().includes(term))
    .sort((a, b) => Number(prefer.includes(b.cat)) - Number(prefer.includes(a.cat)) || Number(b.name.toLowerCase().startsWith(term)) - Number(a.name.toLowerCase().startsWith(term)))
    .slice(0, 8);
  const exact = pool.some(p => p.name.toLowerCase() === term);
  const create = () => run(async () => {
    const r = await api('/api/items', { json: { kind: 'doc', category: prefer[0], name: name.trim(), campaignId } });
    reload();
    if (r?.id) onChange(name.trim(), r.id);
  }, 'Artikel nicht angelegt');
  const open = focus && (hits.length > 0 || (!!term && !exact));
  const rows = [...hits.map(h => h.id), ...(term && !exact ? ['__new'] : [])];
  const combo = useCombo(rows, open, r => { if (r === '__new') create(); else { const h = hits.find(x => x.id === r)!; onChange(h.name, h.id); } }, {
    onEnter: () => { const ex = pool.find(p => p.name.toLowerCase() === term); if (ex) onChange(ex.name, ex.id); else if (term) create(); },
    onEscape: () => setFocus(false),
  });
  if (refId) {
    const hit = pool.find(p => p.id === refId);
    return (
      <div className="ref-chip">
        <KindIcon kind={hit?.kind ?? 'doc'} size={13} />
        <a data-ref={refId} href={entityPath(refId, surface)} title="Artikel öffnen">{hit?.name ?? name}</a>
        <span className="badge tiny">{ARTICLE_CATEGORIES[hit?.cat ?? ''] ?? hit?.from ?? 'Artikel'}</span>
        <span className="grow" />
        <button type="button" className="icon-btn" aria-label={`Verknüpfung mit «${hit?.name ?? name}» lösen`} onClick={() => onChange(name, null)}><X size={13} /></button>
      </div>
    );
  }
  return (
    <div className="suggest-input">
      <input {...combo.input} name={label} value={name ?? ''} aria-label={label} aria-busy={busy} onChange={e => { onChange(e.target.value, null); setFocus(true); }} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
        placeholder="Artikel suchen oder neu anlegen…" />
      {open && (
        <ul className="dropdown" {...combo.list} aria-label="Vorschläge">
          {hits.map((h, i) => (
            <li key={h.id} {...combo.option(i)} onMouseDown={e => { e.preventDefault(); onChange(h.name, h.id); }}>
              <KindIcon kind={h.kind} size={12} /> <b>{h.name}</b><span className="muted xs">{ARTICLE_CATEGORIES[h.cat] ?? h.cat}</span><span className="grow" /><span className="badge tiny">{h.from}</span>
            </li>
          ))}
          {term && !exact && <li {...combo.option(hits.length, 'create')} onMouseDown={e => { e.preventDefault(); create(); }}><Plus size={12} aria-hidden /> {busy ? 'Legt an…' : <>«{name.trim()}» als Artikel ({ARTICLE_CATEGORIES[prefer[0]]}) anlegen</>}</li>}
        </ul>
      )}
      {name && !focus && <span className="field-hint"><Link2 size={11} /> Noch nicht verknüpft, nur Text.</span>}
    </div>
  );
}

const RATING: Record<string, string> = { none: '–', trivial: 'Trivial', low: 'Niedrig', moderate: 'Mittel', high: 'Hoch', over: 'Tödlich', deadly: 'Tödlich' };
/**
 * Review #70: encounters belong to a plot or scene document (enc.doc). The document shows its encounters,
 * a plot also the ones of its scenes; new ones are created right here, existing ones linked or unlinked.
 */
export function DocEncounters({ docId, isPlot }: { docId: string; isPlot: boolean }) {
  const nav = useNavigate();
  const ctx = useApp();
  const { campaignId, lang } = ctx;
  const [busy, run] = useBusy();
  const [all, reload] = useApi<any[]>('/api/encounters');
  const [docs] = useApi<any[]>(`/api/items?kind=doc&campaignId=${encodeURIComponent(campaignId)}`);
  const sceneIds = isPlot ? scenesOf(docId, docs ?? []).map(d => d.id) : [];
  const sceneName = (d: string) => nm((docs ?? []).find(x => x.id === d)?.name, lang) || d.split('/').pop()!;
  const [pick, setPick] = useState(false);
  const own = (all ?? []).filter(e => e.doc === docId);
  const fromScenes = (all ?? []).filter(e => e.doc && sceneIds.includes(e.doc));
  const linkable = (all ?? []).filter(e => e.doc !== docId && !sceneIds.includes(e.doc));
  const open = (id: string) => nav('/studio/plan/encounters/' + encodeURIComponent(id));
  const putDoc = async (enc: any, doc: string | null | undefined) => { const { difficulty, ...body } = enc; await api('/api/encounters', { method: 'PUT', json: { ...body, doc: doc ?? undefined } }); reload(); };
  const setDoc = (enc: any, doc: string | null) => run(() => putDoc(enc, doc), 'Begegnung nicht verknüpft');
  // unlinking can be undone from the toast
  const unlink = (enc: any) => run(() => withUndo(ctx, `«${enc.title}» vom Dokument gelöst`, () => putDoc(enc, null), () => putDoc(enc, enc.doc)), 'Begegnung nicht gelöst');
  const create = () => run(async () => { const e = await api('/api/encounters', { json: { title: 'Neue Begegnung', doc: docId } }); open(e.id); }, 'Begegnung nicht angelegt');
  const row = (e: any, extra?: string) => (
    <div key={e.id} className="link-row">
      <Swords size={13} />
      <button type="button" className="link grow ellipsis" onClick={() => open(e.id)} title="Im Begegnungs-Planer öffnen">{e.title}</button>
      <span className="muted xs">{extra ?? [plural(e.combatants.length, lang, ['Gegner', 'Gegner']), RATING[e.difficulty?.rating]].filter(Boolean).join(' · ')}</span>
      {!extra && <button type="button" className="icon-btn sm" aria-label={`${e.title} vom Dokument lösen`} title="Vom Dokument lösen (die Begegnung bleibt erhalten)" disabled={busy} onClick={() => unlink(e)}><X size={12} /></button>}
    </div>
  );
  return (
    <div className="doc-encounters">
      <div className="meta-sep">Begegnungen</div>
      {own.length === 0 && fromScenes.length === 0 && <span className="field-hint">Noch keine. Begegnungen gehören zu einem Plot oder einer Szene und erscheinen dann hier und beim Leiten der Session.</span>}
      {own.map(e => row(e))}
      {fromScenes.map(e => row(e, 'aus ' + sceneName(e.doc)))}
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn tiny" disabled={busy} aria-busy={busy} onClick={create}><Plus size={12} aria-hidden /> {busy ? 'Speichert…' : 'Neue Begegnung'}</button>
        <button type="button" className="btn tiny ghost" aria-pressed={pick} onClick={() => setPick(p => !p)}><Link2 size={12} /> Bestehenden verknüpfen</button>
      </div>
      {pick && (
        <Select autoFocus aria-label="Begegnung verknüpfen" value="" onChange={x => { const e = linkable.find(y => y.id === x.target.value); if (e) setDoc(e, docId); setPick(false); }}>
          <option value="">Begegnung wählen…</option>
          {linkable.map(e => <option key={e.id} value={e.id}>{e.title}{e.doc ? ` (jetzt bei ${sceneName(e.doc)})` : ''}</option>)}
        </Select>
      )}
    </div>
  );
}

/**
 * Reviews #117, #118: the NPCs that appear in a plot or a scene. Assigned right in the side panel; a plot also shows the
 * NPCs of its scenes. The NPC lists the plots and scenes it appears in.
 */
export function DocNpcs({ doc, isPlot, canEdit, onChange }: { doc: any; isPlot: boolean; canEdit: boolean; onChange: () => void }) {
  const ctx = useApp();
  const { campaignId, lang, surface } = ctx;
  const [, run] = useBusy();
  const [npcs] = useApi<any[]>(`/api/items?kind=npc&campaignId=${encodeURIComponent(campaignId)}`);
  const [docs] = useApi<any[]>(isPlot ? `/api/items?kind=doc&campaignId=${encodeURIComponent(campaignId)}` : null);
  const mine: string[] = doc.npcs ?? [];
  const fromScenes = new Map<string, string>();
  if (isPlot) for (const sc of scenesOf(doc.id, docs ?? [])) for (const n of sc.npcs ?? []) if (!mine.includes(n) && !fromScenes.has(n)) fromScenes.set(n, nm(sc.name, lang));
  const name = (id: string) => nm((npcs ?? []).find(n => n.id === id)?.name, lang) || id.split(':').pop()!;
  const put = async (list: string[]) => { await api('/api/items', { method: 'PUT', json: { id: doc.id, npcs: list } }); onChange(); };
  const set = (list: string[]) => run(() => put(list), 'NSCs nicht gespeichert');
  const unassign = (id: string) => run(() => withUndo(ctx, `«${name(id)}» entfernt`, () => put(mine.filter(x => x !== id)), () => put(mine)), 'NSC nicht entfernt');
  if (!canEdit && mine.length === 0 && fromScenes.size === 0) return null;
  return (
    <div className="doc-npcs">
      <div className="meta-sep">NSCs</div>
      {mine.length === 0 && fromScenes.size === 0 && <span className="field-hint">Noch keine. Wer in {isPlot ? 'diesem Plot' : 'dieser Szene'} auftritt, steht hier und beim Leiten der Session.</span>}
      <div className="npc-chips">
        {mine.map(id => <span key={id} className="chip-sel"><a data-ref={id} href={entityPath(id, surface)}>{name(id)}</a>{canEdit && <button type="button" className="chip-x" aria-label={`${name(id)} entfernen`} onClick={() => unassign(id)}><X size={10} /></button>}</span>)}
      </div>
      {fromScenes.size > 0 && <div className="npc-chips">{[...fromScenes].map(([id, sc]) => <span key={id} className="chip-sel muted" title={'aus ' + sc}><a data-ref={id} href={entityPath(id, surface)}>{name(id)}</a></span>)}<span className="muted xs">aus den Szenen</span></div>}
      {canEdit && (
        <Select aria-label="NSC zuweisen" value="" onChange={x => x.target.value && set([...mine, x.target.value])}>
          <option value="">+ NSC zuweisen</option>
          {(npcs ?? []).filter(n => !mine.includes(n.id)).sort((a, b) => nm(a.name, lang).localeCompare(nm(b.name, lang))).map(n => <option key={n.id} value={n.id}>{nm(n.name, lang)}{n.role ? ` · ${n.role}` : ''}</option>)}
        </Select>
      )}
    </div>
  );
}

/** quick choices for the category of a campaign article; «Ort» and «Artikel» open the matching sub-list */
const OTHER_CATEGORIES = Object.keys(ARTICLE_CATEGORIES).filter(k => !PLACE_CATEGORIES.includes(k) && !['plot', 'general'].includes(k));
const DOC_TILES: [string, string, string, any, string[]][] = [
  ['plot', 'Plot', 'Handlungsstrang oder Quest, besteht aus Szenen', CATEGORY_ICONS.plot, ['plot']],
  ['scene', 'Szene', 'Was am Tisch passiert, mit möglichen Folgeszenen', CATEGORY_ICONS.scene, ['scene']],
  ['settlement', 'Ort', 'Geografie, Siedlung, Gebäude, Land', MapPin, PLACE_CATEGORIES],
  ['organisation', 'Artikel', 'Fraktion, Person, Gegenstand … wie im Wiki', BookOpen, OTHER_CATEGORIES],
  ['general', 'Notiz', 'Alles andere, frei', CATEGORY_ICONS.general, ['general']],
];
// ---------- reviews #74, #77: open points of a document, a planning todo list next to the text (not part of it) ----------
export type OpenItem = { text: string; done: boolean };
export function OpenTodos({ items, onChange }: { items: OpenItem[]; onChange: (v: OpenItem[]) => void }) {
  const ctx = useApp();
  const [q, setQ] = useState('');
  const open = items.filter(i => !i.done).length;
  return (
    <div className="open-todos">
      <div className="meta-sep">Offen{items.length ? ` · ${open} von ${items.length}` : ''}</div>
      {items.length === 0 && <span className="field-hint">Was für die Planung noch zu klären ist. Nur für dich, steht nicht im Text.</span>}
      {items.map((i, k) => (
        <div key={k} className={'open-todo' + (i.done ? ' done' : '')}>
          {/* checkbox and text share one label, so the text is a hit target too (links inside keep working) */}
          <label className="open-todo-label">
            <input type="checkbox" name={`open-${k}`} checked={i.done} onChange={x => onChange(items.map((y, j) => (j === k ? { ...y, done: x.target.checked } : y)))} />
            <Rich className="grow" html={marked.parseInline(i.text, { async: false }) as string} />
          </label>
          <button type="button" className="icon-btn sm" aria-label={`«${i.text}» entfernen`} onClick={() => withUndo(ctx, `«${i.text}» entfernt`, () => onChange(items.filter((_, j) => j !== k)), () => onChange(items))}><X size={11} /></button>
        </div>
      ))}
      <input name="open-new" autoComplete="off" value={q} aria-label="Offenen Punkt hinzufügen" placeholder="z. B. Name des Wirts klären…" onChange={x => setQ(x.target.value)}
        onKeyDown={x => { if (x.key === 'Enter' && q.trim()) { x.preventDefault(); onChange([...items, { text: q.trim(), done: false }]); setQ(''); } }} />
    </div>
  );
}

/** review #75: the category as a dropdown, the options look like the cards they used to be */
function CategoryPicker({ tile, cat, onPick, world }: { tile?: (typeof DOC_TILES)[number]; cat: string; onPick: (k: string) => void; world?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc, true); };
  }, [open]);
  const card = (t: (typeof DOC_TILES)[number], on: boolean) => { const I = t[3]; return <><span className="type-icon"><I size={15} /></span><span className="grow"><b>{t[1]}</b><span className="muted xs">{t[2]}</span></span>{on && <Check size={14} className="type-check" />}</>; };
  return (
    <div className="cat-picker" ref={ref}>
      <button type="button" className={'type-row on cat-current' + (open ? ' open' : '')} aria-haspopup="listbox" aria-expanded={open} aria-label="Kategorie des Artikels" onClick={() => setOpen(o => !o)}>
        {tile ? card(tile, false) : <span className="grow muted">Kategorie wählen</span>}<ChevronDown size={14} className="cat-chev" />
      </button>
      {open && (
        <div className="cat-menu" role="listbox" aria-label="Kategorien">
          {DOC_TILES.filter(t => !world || t[0] !== 'scene').map(t => (
            <button key={t[0]} type="button" role="option" aria-selected={tile?.[0] === t[0]} className={'type-row' + (tile?.[0] === t[0] ? ' on' : '')}
              onClick={() => { if (!t[4].includes(cat)) onPick(t[0]); setOpen(false); }}>{card(t, tile?.[0] === t[0])}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** review #80: the category of an article as a card, the same look as in the category picker */
export function DocCategoryCard({ category }: { category?: string }) {
  const t = DOC_TILES.find(x => x[4].includes(category ?? 'scene'));
  if (!t) { const I = docIcon(category); return <div className="type-row on cat-card"><span className="type-icon"><I size={15} /></span><span className="grow"><b>{catLabel(category)}</b>{category === 'log' && <span className="muted xs">Gehört zu einer Session, die Autorin oder der Autor schreibt ihn</span>}</span></div>; }
  const I = t[3];
  const sub = t[4].length > 1 ? catLabel(category) : t[2];
  return <div className="type-row on cat-card"><span className="type-icon"><I size={15} /></span><span className="grow"><b>{t[1]}</b><span className="muted xs">{sub}</span></span></div>;
}
/** category of a campaign article (the server maps older types); a new document starts as a scene */
export const docCat = (e?: any) => e?.category ?? 'scene';

/** possible next scenes of a scene, each with the condition under which the table goes there */
/** review #88: pick a scene by typing; a name that does not exist yet is marked «neue Szene» and created with Enter */
function SceneCombo({ value, scenes, onPick, onCreate, label, autoFocus }: { value: string; scenes: any[]; onPick: (id: string) => void; onCreate: (title: string) => Promise<void>; label: string; autoFocus?: boolean }) {
  const { lang } = useApp();
  const name = (id: string) => nm(scenes.find(s => s.id === id)?.name, lang) || (id ? id.split(/[:/]/).pop()! : '');
  const [text, setText] = useState<string | null>(null);
  const [hi, setHi] = useState(0);
  const [busy, run] = useBusy();
  const listId = useId();
  const shown = text ?? name(value);
  const term = (text ?? '').trim().toLowerCase();
  const hits = text === null ? [] : scenes.filter(s => !term || nm(s.name, lang).toLowerCase().includes(term)).slice(0, 8);
  const exact = scenes.find(s => nm(s.name, lang).toLowerCase() === term);
  const isNew = !!term && !exact;
  const rows = [...hits.map(h => ({ id: h.id })), ...(isNew ? [{ id: '__new' }] : [])];
  const choose = async (r?: { id: string }) => {
    if (!r) return;
    if (r.id === '__new') await run(() => onCreate(text!.trim()), 'Szene nicht angelegt');
    else onPick(r.id);
    setText(null);
  };
  return (
    <div className="scene-combo">
      <input value={shown} name={label} autoComplete="off" aria-label={label} autoFocus={autoFocus} placeholder="Szene suchen oder neue benennen…" disabled={busy} aria-busy={busy}
        role="combobox" aria-autocomplete="list" aria-expanded={text !== null && rows.length > 0} aria-controls={listId}
        aria-activedescendant={text !== null && rows[hi] ? `${listId}-o${hi}` : undefined}
        onFocus={e => { setText(name(value)); setHi(0); e.currentTarget.select(); }}
        onBlur={() => setTimeout(() => setText(null), 150)}
        onChange={e => { setText(e.target.value); setHi(0); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(rows.length - 1, h + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
          else if (e.key === 'Enter') { e.preventDefault(); choose(exact && !hits.length ? { id: exact.id } : rows[hi] ?? (isNew ? { id: '__new' } : undefined)); (e.currentTarget as HTMLInputElement).blur(); }
          else if (e.key === 'Escape') { e.preventDefault(); setText(null); (e.currentTarget as HTMLInputElement).blur(); }
        }} />
      {isNew && <span className="combo-ghost" aria-hidden><span className="combo-measure">{text}</span>neue Szene</span>}
      {text !== null && rows.length > 0 && (
        <ul className="dropdown combo-list" role="listbox" id={listId} aria-label="Szenen">
          {hits.map((h, i) => <li key={h.id} id={`${listId}-o${i}`} role="option" aria-selected={i === hi} className={(i === hi ? 'hi' : '') + (h.id === value ? ' on' : '')} onMouseEnter={() => setHi(i)} onMouseDown={e => { e.preventDefault(); choose({ id: h.id }); }}><Clapperboard size={12} /> {nm(h.name, lang)}</li>)}
          {isNew && <li id={`${listId}-o${hits.length}`} role="option" aria-selected={hi === hits.length} className={'combo-new' + (hi === hits.length ? ' hi' : '')} onMouseEnter={() => setHi(hits.length)} onMouseDown={e => { e.preventDefault(); choose({ id: '__new' }); }}><Plus size={12} /> «{text!.trim()}» <span className="muted xs">neue leere Szene anlegen · Enter</span></li>}
        </ul>
      )}
    </div>
  );
}

/** possible next scenes; reviews #78, #79, #88: type a scene (new ones are created), rows can be reordered */
function TransitionsInput({ value, onChange, scenes, parent, campaignId, onCreated }: { value: { to: string; when?: string }[]; onChange: (v: { to: string; when?: string }[]) => void; scenes: any[]; parent?: string | null; campaignId: string; onCreated: () => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const set = (i: number, p: any) => onChange(value.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const moveTo = (from: number, to: number) => { if (from === to) return; const v = [...value]; const [x] = v.splice(from, 1); v.splice(to, 0, x); onChange(v); };
  const create = async (i: number, title: string) => {
    const sc = await api('/api/items', { json: { kind: 'doc', category: 'scene', parent: parent ?? null, campaignId, name: title, body: '' } });
    onCreated();
    set(i, { to: sc.id });
  };
  return (
    <div className="transitions">
      {value.map((t, i) => (
        <div key={i} className={'transition-row' + (drag === i ? ' dragging' : '') + (over === i && drag !== null && drag !== i ? (drag < i ? ' drop-after' : ' drop-before') : '')}
          draggable={value.length > 1}
          onDragStart={x => { if ((x.target as HTMLElement).closest('input')) return x.preventDefault(); setDrag(i); x.dataTransfer.effectAllowed = 'move'; x.dataTransfer.setData('text/plain', String(i)); }}
          onDragEnd={() => { setDrag(null); setOver(null); }}
          onDragOver={x => { if (drag === null) return; x.preventDefault(); if (over !== i) setOver(i); }}
          onDrop={x => { x.preventDefault(); if (drag !== null) moveTo(drag, i); setDrag(null); setOver(null); }}>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            {value.length > 1 && <span className="grip-handle" title="Ziehen zum Sortieren · Alt+↑/↓" aria-hidden><GripVertical size={12} /></span>}
            <input name={`when-${i}`} autoComplete="off" value={t.when ?? ''} placeholder="Wann? z. B. wenn sie dem Boten folgen…" aria-label={`Bedingung ${i + 1}`} style={{ flex: 1, minWidth: 0 }} onChange={x => set(i, { when: x.target.value })}
              onKeyDown={x => { if (x.altKey && (x.key === 'ArrowUp' || x.key === 'ArrowDown')) { x.preventDefault(); const j = i + (x.key === 'ArrowUp' ? -1 : 1); if (j >= 0 && j < value.length) moveTo(i, j); } }} />
          </div>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <span className="muted xs">→</span>
            <SceneCombo value={t.to} scenes={scenes} label={`Folgeszene ${i + 1}`} autoFocus={fresh === i} onPick={id => set(i, { to: id })} onCreate={title => create(i, title)} />
            <button type="button" className="icon-btn sm" aria-label={`Übergang ${i + 1} entfernen`} onClick={() => onChange(value.filter((_, j) => j !== i))}><X size={12} /></button>
          </div>
        </div>
      ))}
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn tiny" onClick={() => { setFresh(value.length); onChange([...value, { to: '', when: '' }]); }}><Plus size={12} /> Folgeszene</button>
        <span className="muted xs">Szene tippen; ein neuer Name legt mit Enter eine leere Szene an.</span>
      </div>
    </div>
  );
}

/**
 * Create or edit an NPC, a campaign document or a world article. Works the same for imported and own entries:
 * edits to imported ones are stored as overrides, deletions can be undone.
 */
export function ItemEditor({ id, draft, onDone, onCancel }: { id?: string; draft?: { kind: 'npc' | 'doc' | 'world'; [k: string]: any }; onDone?: (id: string | null) => void; onCancel?: () => void }) {
  const ctx = useApp();
  const { askAgent, setContext } = ctx;
  const [e, setE] = useState<any>(id ? null : { name: { de: '' }, md: { de: '' }, ...draft });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [loadErr, setLoadErr] = useState('');
  // unsaved changes: compare with the state as loaded (or the empty draft)
  const initial = useRef<string | null>(id ? null : JSON.stringify(e));
  useEffect(() => { if (id) api(`/api/entity?id=${encodeURIComponent(id)}`).then(x => { initial.current = JSON.stringify(x); setE(x); }, x => setLoadErr(x?.message ?? String(x))); }, [id]);
  const dirty = !!e && initial.current !== null && JSON.stringify(e) !== initial.current;
  useUnsavedGuard(dirty && !saving);
  useEffect(() => { if (e?.name?.de) setContext(`${KIND_LABEL[e.kind]} «${e.name.de}» im Editor${id ? ` (${id})` : ' (neu)'}`); }, [e?.name?.de]);
  const [worldArts] = useApi<any[]>(e?.kind === 'world' && e?.worldId ? `/api/items?kind=world&worldId=${encodeURIComponent(e.worldId)}` : null);
  const [plots, reloadPlots] = useApi<any[]>(e?.kind === 'doc' && e?.campaignId ? `/api/items?kind=doc&campaignId=${encodeURIComponent(e.campaignId)}` : null);
  if (!e) return loadErr
    ? <div className="pad" role="alert">Der Eintrag konnte nicht geladen werden ({loadErr}). Lade die Seite neu oder versuch es später nochmals.</div>
    : <div className="muted pad" aria-busy="true">Lädt…</div>;
  const kind = e.kind as 'npc' | 'doc' | 'world';
  const set = (k: string, v: any) => setE((x: any) => ({ ...x, [k]: v }));
  const name = e.name?.de ?? '';
  const body = e.md?.de ?? '';

  async function save() {
    setSaving(true); setErr('');
    const fields: any = {};
    if (kind === 'npc') { fields.open = e.open ?? []; for (const [k] of NPC_FIELDS) fields[k] = e[k] ?? ''; fields.loot = lootList(e.loot); fields.groupRef = e.groupRef ?? null; fields.locationRef = e.locationRef ?? null; fields.statblock = e.statblock ?? null; fields.phase = e.phase; }
    if (kind === 'doc') { fields.open = e.open ?? []; fields.category = docCat(e); fields.parent = e.parent ?? null; fields.plot = null; fields.phase = e.phase; if (docCat(e) === 'scene') fields.next = (e.next ?? []).filter((t: any) => t.to); }
    if (kind === 'world') { fields.open = e.open ?? []; fields.category = e.category ?? e.meta?.category ?? 'general'; fields.status = e.status ?? 'draft'; fields.description = { de: e.description?.de ?? '' }; fields.parent = e.parent ?? 'world:index'; fields.worldId = e.worldId; }
    try {
      const r = id
        ? await api('/api/items', { method: 'PUT', json: { id, name, body, ...fields } })
        : await api('/api/items', { json: { kind, name, body, campaignId: e.campaignId, ...fields } });
      ctx.bump();
      initial.current = JSON.stringify(e);
      ctx.toast({ text: id ? `«${name}» gespeichert` : `«${name}» angelegt` });
      setSaving(false);
      onDone?.(r.id);
      return;
    } catch (x: any) { setErr(x?.message ?? String(x)); }
    setSaving(false);
  }
  async function cancel() {
    if (dirty && !(await confirmAction({ title: 'Änderungen verwerfen?', text: 'Was du hier geändert hast, ist noch nicht gespeichert und geht verloren.', confirm: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true }))) return;
    onCancel?.();
  }
  async function del() {
    await removeWithUndo(ctx, name, () => api(`/api/items?id=${encodeURIComponent(id!)}`, { method: 'DELETE' }), r => api('/api/items/restore', { json: r }));
    onDone?.(null);
  }

  return (
    <div className="item-editor">
      <div className="row">
        <span className="badge">{KIND_LABEL[kind]}{e.edited?.by && ` · bearbeitet von ${ctx.userName(e.edited.by)}`}</span>
        <span className="grow" />
        <button type="button" className="btn small ghost" onClick={() => askAgent(id ? `Schau dir «${name}» (${id}) an und schlag Verbesserungen vor. Ändere nichts, bevor ich zustimme.` : `Hilf mir, ${kind === 'npc' ? 'einen NSC' : kind === 'world' ? 'einen Welt-Artikel' : 'einen Kampagnen-Artikel'} «${name || '…'}» auszuarbeiten. Frag mich zuerst, was feststeht.`)}><Sparkles size={13} /> Assistent fragen</button>
      </div>
      {/* two columns for every document: the content on the left, its metadata on the right */}
      <input className="title-input doc-title" name="title" autoComplete="off" value={name} autoFocus={!id} placeholder={kind === 'npc' ? 'Name des NSC, z. B. Mira Dornfeld…' : 'Titel des Artikels, z. B. Die Silberne Hand…'} aria-label={kind === 'npc' ? 'Name' : 'Titel'} onChange={x => set('name', { de: x.target.value, en: x.target.value })} />
      <div className="doc-editor">
        <div className="doc-main">
          <MdEditor value={body} rows={26} onChange={v => set('md', { de: v })}
            label="Text" placeholder={kind === 'npc' ? 'Wer ist diese Figur, wie tritt sie auf, was will sie von der Gruppe…' : kind === 'world' ? 'Der Artikel in Markdown…' : docCat(e) === 'plot' ? 'Worum geht es in diesem Plot? Auftraggeber, Ziel, Verlauf, Belohnung…' : docCat(e) === 'scene' ? 'Was passiert am Tisch? Vorlesetext als Zitat (> …), Ablauf, wer auftritt, was die Gruppe erfahren kann…' : 'Inhalt in Markdown…'} />
        </div>
        <aside className="doc-meta form">
          {kind === 'npc' && (() => {
            // review #104, #105: composite widgets (pickers with buttons) must not sit inside a <label>: a click on a list
            // entry would also «click» the first button in the label (e.g. remove) and undo the choice. Plain inputs keep it.
            const field = ([k, label, type, hint]: (typeof NPC_FIELDS)[number]) => { const W = type === 'text' ? 'label' : 'div'; return (
              <W key={k} className={(type === 'text' ? '' : 'field-group') + (k === 'secret' ? ' secret-field' : '')}>{type === 'text' ? label : <span className="field-label">{label}</span>}
                {type === 'long' ? <MdEditor compact rows={3} label={label} value={e[k] ?? ''} onChange={v => set(k, v)} />
                  : type === 'items' ? <LootInput value={lootList(e[k])} onChange={v => set(k, v)} />
                  : type === 'places' || type === 'faction' ? <RefInput name={e[k] ?? ''} refId={e[k + 'Ref']} label={label} prefer={type === 'places' ? PLACE_CATEGORIES : FACTION_CATEGORIES}
                      onChange={(v, r) => setE((p: any) => ({ ...p, [k]: v, [k + 'Ref']: r }))} />
                  : <input name={k} autoComplete="off" value={e[k] ?? ''} onChange={x => set(k, x.target.value)} />}
                {hint && <span className="field-hint">{hint}</span>}
              </W>
            ); };
            return (
              <>
                {NPC_FIELDS.filter(f => f[2] === 'text' || f[2] === 'places' || f[2] === 'faction').map(field)}
                <div className="field-group"><span className="field-label">Wertekasten</span>
                  <StatBlockPicker value={e.statblock} onChange={(v: string | null) => set('statblock', v)} />
                  <span className="field-hint">Kompendium-Monster oder eigener Werteblock der Kampagne.</span>
                </div>
                {id && <div className="field-group"><span className="field-label">Charakterbogen</span><NpcSheetLink npcId={id} campaignId={e.campaignId ?? ctx.campaignId} />
                  <span className="field-hint">Für NSCs, die wie Spielercharaktere gebaut sind und mit der Gruppe leveln.</span></div>}
                {NPC_FIELDS.filter(f => f[2] === 'items').map(field)}
                <div className="meta-sep">Details</div>
                {NPC_FIELDS.filter(f => f[2] === 'long').map(field)}
                <OpenTodos items={e.open ?? []} onChange={v => set('open', v)} />
              </>
            );
          })()}
          {kind === 'doc' && (() => {
            const cat = docCat(e);
            const tile = DOC_TILES.find(t => t[4].includes(cat));
            // a parent can be any other article of the campaign, but not one of its own descendants
            const below = new Set<string>([id ?? '']);
            for (let grow = true; grow;) { grow = false; for (const d of plots ?? []) if (d.parent && below.has(d.parent) && !below.has(d.id)) { below.add(d.id); grow = true; } }
            const parents = (plots ?? []).filter(d => !below.has(d.id) && d.category !== 'scene');
            const scenes = (plots ?? []).filter(d => d.category === 'scene' && d.id !== id);
            return <>
              <div className="field-group"><span className="field-label">Kategorie</span>
              <CategoryPicker tile={tile} cat={cat} onPick={k => setE((x: any) => ({ ...x, category: k }))} /></div>
              {tile && tile[4].length > 1 && (
                <label>{tile[1] === 'Ort' ? 'Art des Orts' : 'Wiki-Kategorie'}<Select value={cat} onChange={x => set('category', x.target.value)}>
                  {tile[4].map(k => <option key={k} value={k}>{DOC_CATEGORIES[k]}</option>)}
                </Select><span className="field-hint">Dieselben Kategorien wie im Welten-Wiki.</span></label>
              )}
              <label>{cat === 'scene' ? 'Gehört zu Plot' : 'Gehört zu'}
                <Select value={e.parent ?? ''} onChange={x => set('parent', x.target.value || null)}>
                  <option value="">– nichts, oberste Ebene –</option>
                  {['plot', 'other'].map(g => {
                    const opts = parents.filter(p => (p.category === 'plot') === (g === 'plot'));
                    return opts.length > 0 && <optgroup key={g} label={g === 'plot' ? 'Plots' : 'Weitere Artikel'}>{opts.map(p => <option key={p.id} value={p.id}>{nm(p.name, ctx.lang)}{g === 'other' ? ` (${catLabel(p.category)})` : ''}</option>)}</optgroup>;
                  })}
                </Select>
                <span className="field-hint">{cat === 'scene' ? 'Die Szene erscheint im Szenen-Graph dieses Plots.' : 'Artikel sind hierarchisch wie im Wiki, z. B. ein Gebäude in einer Stadt oder ein Neben-Plot in einem Plot.'}</span>
              </label>
              {cat === 'scene' && (
                <div className="field-group"><span className="field-label">Wie geht es weiter?</span>
                  <TransitionsInput value={e.next ?? []} scenes={scenes} parent={e.parent} campaignId={e.campaignId ?? ctx.campaignId} onCreated={reloadPlots} onChange={v => set('next', v)} />
                  <span className="field-hint">Mögliche Folgeszenen, je nach Wahl der Spieler. Auch über Plot-Grenzen hinweg.</span>
                </div>
              )}
              {id && ['plot', 'scene', 'settlement', 'building', 'geography'].includes(cat) && <DocEncounters docId={id} isPlot={cat === 'plot'} />}
              <OpenTodos items={e.open ?? []} onChange={v => set('open', v)} />
            </>;
          })()}
          {/* review #94: a world article has the same side panel as a campaign article; only the metadata differs */}
          {kind === 'world' && (() => {
            const cat = e.category ?? e.meta?.category ?? 'general';
            const tile = DOC_TILES.find(t => t[4].includes(cat));
            const below = new Set<string>([id ?? '']);
            for (let grow = true; grow;) { grow = false; for (const d of worldArts ?? []) if (d.parent && below.has(d.parent) && !below.has(d.id)) { below.add(d.id); grow = true; } }
            return <>
              <div className="field-group"><span className="field-label">Kategorie</span>
              <CategoryPicker world tile={tile} cat={cat} onPick={k => setE((x: any) => ({ ...x, category: k }))} /></div>
              {tile && tile[4].length > 1 && (
                <label>{tile[1] === 'Ort' ? 'Art des Orts' : 'Wiki-Kategorie'}<Select value={cat} onChange={x => set('category', x.target.value)}>
                  {tile[4].map(k => <option key={k} value={k}>{ARTICLE_CATEGORIES[k] ?? k}</option>)}
                </Select></label>
              )}
              <label>Gehört zu
                <Select value={e.parent && e.parent !== 'world:index' ? e.parent : ''} onChange={x => set('parent', x.target.value || 'world:index')}>
                  <option value="">– oberste Ebene –</option>
                  {(worldArts ?? []).filter(d => !below.has(d.id) && d.id !== 'world:index').sort((a, b) => nm(a.name, ctx.lang).localeCompare(nm(b.name, ctx.lang))).map(d => <option key={d.id} value={d.id}>{nm(d.name, ctx.lang)}</option>)}
                </Select>
                <span className="field-hint">Artikel sind hierarchisch, z. B. ein Gebäude in einer Stadt.</span>
              </label>
              <label>Ein Satz zum Artikel<input name="description" autoComplete="off" placeholder="z. B. Hafenstadt am Rand der Schwertküste…" value={e.description?.de ?? ''} onChange={x => set('description', { de: x.target.value })} /></label>
              <label>Status<Select value={e.status ?? e.meta?.status ?? 'draft'} onChange={x => set('status', x.target.value)}>{Object.entries(ARTICLE_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
                <span className="field-hint">{statusTip(e.status ?? e.meta?.status ?? 'draft')}</span></label>
              <OpenTodos items={e.open ?? []} onChange={v => set('open', v)} />
            </>;
          })()}
        </aside>
      </div>

      <div aria-live="polite">{err && <div className="error">{id ? 'Speichern' : 'Anlegen'} fehlgeschlagen: {err}. Deine Eingaben sind noch da, bitte nochmals versuchen.</div>}</div>
      <div className="row step-foot">
        {id && <button type="button" className="btn ghost danger" onClick={del}><Trash2 size={14} aria-hidden /> Löschen</button>}
        <span className="grow" />
        {onCancel && <button type="button" className="btn ghost" onClick={cancel}>Abbrechen</button>}
        {!name.trim() && <span className="muted xs">Zuerst einen {kind === 'npc' ? 'Namen' : 'Titel'} eingeben</span>}
        <button type="button" className="btn primary" disabled={!name.trim() || saving} aria-busy={saving} title={!name.trim() ? 'Zuerst einen Namen eingeben' : undefined} onClick={save}>{saving ? (id ? 'Speichert…' : 'Legt an…') : id ? <><Save size={14} aria-hidden /> Speichern</> : <><Check size={14} aria-hidden /> Anlegen</>}</button>
      </div>
    </div>
  );
}
