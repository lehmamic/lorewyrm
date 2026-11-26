// Custom stat blocks (item kind "statblock"): editor, list page in the plan area, and a picker NPCs and encounters can use.
// The server renders them in the same html shape as the Monster Manual stat blocks (server/store.ts statblockHtml).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, Pencil, Plus, Search, Shield, Skull, Trash2, X } from 'lucide-react';
import { MdEditor, useCombo } from './Editor';
import { api, fmtMod, fmtNum, nm, plural, removeWithUndo, useApi, useApp, useBusy, useUnsavedGuard } from '../lib';
import { Rich, md, Ref, sbLine } from './Rich';
import { EMPTY_MR_SB, MausStatBlockForm, mausSbFromMeta } from '../systems/mausritter/StatBlock';
import { KindIcon } from './Icon';
import { Select } from './Select';

export const CR_XP: Record<string, number> = { '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000 };
const CRS = Object.keys(CR_XP);
const ABIL: [string, string][] = [['str', 'STÄ'], ['dex', 'GES'], ['con', 'KON'], ['int', 'INT'], ['wis', 'WEI'], ['cha', 'CHA']];
const SIZES = ['Winzig', 'Klein', 'Mittelgroß', 'Groß', 'Riesig', 'Gigantisch'];
const SECTIONS: [string, string, string][] = [
  ['traits', 'Merkmale', '***Magieresistenz.*** Der Wächter ist bei Rettungswürfen gegen Zauber im Vorteil.'],
  ['actions', 'Aktionen', '***Mehrfachangriff.*** Der Wächter führt zwei Angriffe aus.\n\n***Langschwert.*** *Nahkampfangriffswurf:* +5, Reichweite 1,5 m. *Treffer:* 7 (1W8+3) Hiebschaden.'],
  ['bonus', 'Bonusaktionen', ''],
  ['reactions', 'Reaktionen', ''],
  ['legendary', 'Legendäre Aktionen', ''],
];
const mod = (v: number) => Math.floor((v - 10) / 2);
const sgn = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);
export const EMPTY_SB = { size: 'Mittelgroß', type: 'Humanoide', alignment: 'neutral', ac: 12, hp: 11, hpFormula: '2W8+2', speed: '9 m', abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: [] as string[], cr: '1/2' };

/** reads a Monster Manual stat block (imported html, German or English) into the editable shape */
export function fromMonsterHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const ps = [...doc.querySelectorAll('.stat-block > p, .stat-block p')];
  const txt = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const all = txt(doc.body);
  const field = (...labels: string[]) => {
    const p = ps.find(x => labels.includes(txt(x.querySelector('strong'))));
    return p ? txt(p).replace(txt(p.querySelector('strong')), '').trim() : '';
  };
  const typeline = txt(ps[0]);
  const comma = typeline.lastIndexOf(',');
  const [sizeType, alignment] = comma > 0 ? [typeline.slice(0, comma), typeline.slice(comma + 1).trim()] : [typeline, ''];
  const [size, ...type] = sizeType.split(' ');
  const abilities: Record<string, number> = {};
  const saves: string[] = [];
  const keys: Record<string, string> = { STÄ: 'str', STR: 'str', GES: 'dex', DEX: 'dex', KON: 'con', CON: 'con', INT: 'int', WEI: 'wis', WIS: 'wis', CHA: 'cha' };
  for (const tr of doc.querySelectorAll('table.abilities-saves tbody tr, table tbody tr')) {
    const k = keys[txt(tr.querySelector('th')).toUpperCase()];
    const tds = [...tr.querySelectorAll('td')].map(txt);
    if (!k || tds.length < 3) continue;
    abilities[k] = Number(tds[0]) || 10;
    if (tds[2].replace('−', '-') !== tds[1].replace('−', '-')) saves.push(k);
  }
  const hp = all.match(/(?:TP|HP) (\d+)(?: \(([^)]+)\))?/);
  const sections: Record<string, string> = {};
  const map: Record<string, string> = { Merkmale: 'traits', Traits: 'traits', Aktionen: 'actions', Actions: 'actions', Bonusaktionen: 'bonus', 'Bonus Actions': 'bonus', Reaktionen: 'reactions', Reactions: 'reactions', 'Legendäre Aktionen': 'legendary', 'Legendary Actions': 'legendary' };
  let cur = '';
  for (const p of ps) {
    if (p.classList.contains('monster-header')) { cur = map[txt(p)] ?? ''; continue; }
    if (!cur) continue;
    const md = p.innerHTML
      .replace(/<strong><em>([\s\S]*?)<\/em><\/strong>/g, '***$1***').replace(/<em><strong>([\s\S]*?)<\/strong><\/em>/g, '***$1***')
      .replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, '**$2**').replace(/<em>([\s\S]*?)<\/em>/g, '*$1*').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
    sections[cur] = (sections[cur] ? sections[cur] + '\n\n' : '') + md;
  }
  return {
    size, type: type.join(' '), alignment,
    ac: Number(all.match(/(?:RK|AC) (\d+)/)?.[1] ?? 10), hp: Number(hp?.[1] ?? 1), hpFormula: hp?.[2] ?? '',
    speed: field('Bewegungsrate', 'Speed'), abilities, saves,
    skills: field('Fertigkeiten', 'Skills'), resistances: field('Resistenzen', 'Resistances'), immunities: field('Immunitäten', 'Immunities'),
    gear: field('Ausrüstung', 'Gear'), senses: field('Sinne', 'Senses'), languages: field('Sprachen', 'Languages'),
    cr: all.match(/(?:HG|CR) ([\d/]+)/)?.[1] ?? '0', ...sections,
  };
}

/** list + editor in the plan area (Planen › Werteblöcke) */
export function StatBlocks({ base = '/studio/plan/statblocks' }: { base?: string }) {
  const ctx = useApp();
  const { campaignId, lang, system } = ctx;
  const mr = system === 'Mausritter';
  const { id } = useParams();
  const nav = useNavigate();
  const [items, reload] = useApi<any[]>(`/api/items?kind=statblock&campaignId=${encodeURIComponent(campaignId)}`);
  const [q, setQ] = useState('');
  const [copying, setCopying] = useState(false);
  const [busy, run] = useBusy();
  const sel = id ? decodeURIComponent(id) : items?.[0]?.id;
  const list = (items ?? []).filter(i => !q || nm(i.name, lang).toLowerCase().includes(q.toLowerCase())).sort((a, b) => nm(a.name, lang).localeCompare(nm(b.name, lang)));
  async function createNow(name: string, sb: any) {
    const e = await api('/api/items', { json: { kind: 'statblock', name, campaignId, sb, body: '' } });
    ctx.bump(); reload(); nav(base + '/' + encodeURIComponent(e.id) + '?edit=1');
  }
  const create = (name: string, sb: any) => run(() => createNow(name, sb), 'Werteblock nicht angelegt');
  const copyFrom = (monsterId: string) => run(async () => {
    setCopying(false);
    const m = await api(`/api/entity?id=${encodeURIComponent(monsterId)}`);
    if (m.meta?.wil !== undefined) return createNow(nm(m.name, lang) + ' (Variante)', mausSbFromMeta(m.meta, monsterId));
    const html = m.html?.de ?? m.html?.en ?? '';
    return createNow(nm(m.name, lang) + ' (Variante)', { ...EMPTY_SB, ...fromMonsterHtml(html), from: monsterId });
  }, 'Kopieren fehlgeschlagen');
  return (
    <div className="crud">
      <div className="crud-list">
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input type="search" name="statblock-filter" autoComplete="off" placeholder="Werteblöcke filtern, z. B. Goblin…" aria-label="Werteblöcke filtern" value={q} onChange={e => setQ(e.target.value)} style={{ flex: 1, minWidth: 0 }} />
          <button type="button" className="btn primary small" disabled={busy} aria-busy={busy} onClick={() => create('Neuer Werteblock', mr ? EMPTY_MR_SB : EMPTY_SB)}><Plus size={14} aria-hidden /> {busy ? 'Legt an…' : 'Neu'}</button>
        </div>
        <button type="button" className="btn small ghost full" aria-expanded={copying} onClick={() => setCopying(!copying)}><Copy size={13} aria-hidden /> Aus Kompendium {mr ? 'kopieren (Kreatur)' : 'kopieren (Monster)'}</button>
        {copying && <MonsterSearch onPick={copyFrom} autoFocus />}
        <ul>
          {list.map(i => (
            <li key={i.id}><Link className={'tree-item' + (sel === i.id ? ' on' : '')} aria-current={sel === i.id ? 'page' : undefined} to={base + '/' + encodeURIComponent(i.id)}>
              <KindIcon kind="statblock" size={12} />
              <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis">{nm(i.name, lang)}</span><span className="muted xs ellipsis">{nm(i.typeline, lang)}</span></span>
            </Link></li>
          ))}
        </ul>
        {!items && <div className="muted xs" aria-busy="true">Lädt…</div>}
        {items && q && list.length === 0 && <div className="muted small">Kein Werteblock passt zu «{q}». <button type="button" className="link" onClick={() => setQ('')}>Filter löschen</button></div>}
        <div className="muted xs">{plural(list.length, lang, ['Werteblock', 'Werteblöcke'])} · nutzbar in Begegnungen und bei NSCs</div>
      </div>
      <div className="crud-detail">
        {sel && items?.some(i => i.id === sel)
          ? <StatBlockEditor key={sel} id={sel} onChanged={reload} onDeleted={() => { reload(); nav(base); }} />
          : <div className="empty"><Shield size={18} /><b>Eigene Werteblöcke</b><span className="small">Für Gegner, die es im Kompendium nicht gibt, oder Varianten davon. Leg einen neuen an oder kopiere ein Monster als Ausgangspunkt.</span></div>}
      </div>
    </div>
  );
}

function MonsterSearch({ onPick, autoFocus }: { onPick: (id: string) => void; autoFocus?: boolean }) {
  const { index, lang } = useApp();
  const [q, setQ] = useState('');
  const hits = useMemo(() => {
    const n = q.toLowerCase();
    return n.length < 2 ? [] : index.filter(i => i.kind === 'monster' && [i.name.de, i.name.en].some(x => x?.toLowerCase().includes(n))).slice(0, 8);
  }, [q, index]);
  const combo = useCombo(hits, hits.length > 0, m => onPick(m.id), { onEscape: () => setQ('') });
  return (
    <div className="adder">
      <div className="search-field"><Search size={14} aria-hidden /><input {...combo.input} type="search" name="monster-search" spellCheck={false} autoFocus={autoFocus} placeholder="Monster suchen, z. B. Oger…" aria-label="Monster suchen" value={q} onChange={e => setQ(e.target.value)} /></div>
      {hits.length > 0 && <ul className="dropdown" {...combo.list} aria-label="Monster">{hits.map((m, i) => <li key={m.id} {...combo.option(i)} onMouseDown={e => { e.preventDefault(); onPick(m.id); }}><Skull size={14} aria-hidden /> <b>{nm(m.name, lang)}</b> <span className="muted">{sbLine((m as any).meta)}</span></li>)}</ul>}
    </div>
  );
}

/** form on the left, the rendered stat block on the right; saves while typing */
function StatBlockEditor({ id, onChanged, onDeleted }: { id: string; onChanged: () => void; onDeleted: () => void }) {
  const ctx = useApp();
  const { lang, setContext } = ctx;
  const [e, setE] = useState<any>(null);
  const timer = useRef<any>(null);
  const pending = useRef<any>({});
  const [editing, setEditing] = useState(() => new URLSearchParams(location.search).has('edit'));
  // autosave status, announced politely: «Speichert…», «Gespeichert», or an error with what to do
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  useUnsavedGuard(saveState === 'saving');
  const [loadErr, setLoadErr] = useState('');
  useEffect(() => { api(`/api/entity?id=${encodeURIComponent(id)}`).then(setE, x => setLoadErr(x?.message ?? String(x))); }, [id]);
  useEffect(() => { if (e) setContext(`Werteblock «${nm(e.name, lang)}» (${id})`); }, [e?.name?.de]);
  if (!e) return loadErr
    ? <div className="pad" role="alert">Der Werteblock konnte nicht geladen werden ({loadErr}). Lade die Seite neu oder wähl ihn nochmals aus der Liste.</div>
    : <div className="muted pad" aria-busy="true">Lädt…</div>;
  const status = (
    <span className="muted xs sb-save-status" aria-live="polite">
      {saveState === 'saving' ? 'Speichert…' : saveState === 'saved' ? 'Gespeichert' : saveState === 'error' ? 'Nicht gespeichert' : ''}
    </span>
  );
  const del = () => removeWithUndo(ctx, nm(e.name, lang), () => api(`/api/items?id=${encodeURIComponent(id)}`, { method: 'DELETE' }), r => api('/api/items/restore', { json: r })).then(onDeleted);
  // Mausritter creatures have their own format (rulebook p. 22)
  if (e.sb?.system === 'Mausritter') return <>{editing && <div className="row sb-status-row">{status}</div>}<MausStatBlockForm id={id} e={e} sb={{ ...EMPTY_MR_SB, ...e.sb }} name={nm(e.name, lang)} put={put} editing={editing} setEditing={setEditing} onDelete={del} /></>;
  const sb = { ...EMPTY_SB, ...(e.sb ?? {}) };
  function put(patch: { name?: string; sb?: any; body?: string }) {
    const next = { ...e, ...(patch.name !== undefined ? { name: { de: patch.name, en: patch.name } } : {}), ...(patch.sb ? { sb: patch.sb } : {}), ...(patch.body !== undefined ? { md: { de: patch.body } } : {}) };
    setE(next);
    pending.current = { ...pending.current, ...patch };
    clearTimeout(timer.current);
    setSaveState('saving');
    timer.current = setTimeout(async () => {
      const body = pending.current; pending.current = {};
      try {
        const saved = await api('/api/items', { method: 'PUT', json: { id, ...body } });
        setE((cur: any) => ({ ...cur, html: saved.html, meta: saved.meta }));
        ctx.bump(); onChanged();
        if (!Object.keys(pending.current).length) setSaveState('saved');
      } catch (x: any) {
        // keep the unsaved fields, so the next change sends them again
        pending.current = { ...body, ...pending.current };
        setSaveState('error');
        ctx.toast({ text: `Werteblock nicht gespeichert: ${x?.message ?? x}. Ändere ein Feld, um es nochmals zu versuchen.` });
      }
    }, 400);
  }
  const set = (k: string, v: any) => put({ sb: { ...sb, [k]: v } });
  const ab = (k: string) => Number(sb.abilities?.[k] ?? 10);
  const Text = (k: string, label: string, ph = '') => <label key={k}>{label}<input name={k} autoComplete="off" value={sb[k] ?? ''} placeholder={ph ? `z. B. ${ph}…` : undefined} onChange={x => set(k, x.target.value)} /></label>;
  const xp = fmtNum(CR_XP[sb.cr] ?? 0, lang);
  // review #58: read mode shows only the rendered stat block, like an NPC; «Bearbeiten» opens the fields
  if (!editing) return (
    <div className="sb-read">
      <div className="row">
        <span className="badge">Werteblock · HG {sb.cr} · <span className="num">{xp}</span> XP</span><span className="grow" />
        <button type="button" className="btn small primary" onClick={() => setEditing(true)}><Pencil size={13} aria-hidden /> Bearbeiten</button>
        <button type="button" className="icon-btn" aria-label={`Werteblock «${nm(e.name, lang)}» löschen`} onClick={del}><Trash2 size={15} aria-hidden /></button>
      </div>
      {sb.from && <div className="muted small">Variante von <Ref id={sb.from} /></div>}
      <Rich html={e.html?.de} selfId={id} className="statblock" />
      {e.md?.de && <><div className="section-title">Notizen der Spielleitung</div><Rich html={md(e.md.de)} selfId={id} /></>}
    </div>
  );
  return (
    <div className="sb-edit">
      <div className="row">
        <input className="title-input" name="name" autoComplete="off" value={nm(e.name, lang)} aria-label="Name" onChange={x => put({ name: x.target.value })} />
        <span className="grow" />
        {status}
        <span className="badge">HG {sb.cr} · <span className="num">{xp}</span> XP</span>
        <button type="button" className="btn small" onClick={() => setEditing(false)}><Check size={13} aria-hidden /> Fertig</button>
        <button type="button" className="icon-btn" aria-label={`Werteblock «${nm(e.name, lang)}» löschen`} onClick={del}><Trash2 size={15} aria-hidden /></button>
      </div>
      {sb.from && <div className="muted small">Kopiert von <Ref id={sb.from} /></div>}
      <div className="sb-grid">
        <div className="form sb-form">
          <div className="sb-row">
            <label>Grösse<Select value={sb.size} onChange={x => set('size', x.target.value)}>{SIZES.map(s => <option key={s}>{s}</option>)}</Select></label>
            {Text('type', 'Kreaturentyp', 'Humanoide (Elf)')}
            {Text('alignment', 'Gesinnung', 'neutral böse')}
          </div>
          <div className="sb-row">
            <label>RK<input type="number" name="ac" inputMode="numeric" className="num" value={sb.ac} onChange={x => set('ac', Number(x.target.value))} /></label>
            <label>TP<input type="number" name="hp" inputMode="numeric" className="num" value={sb.hp} onChange={x => set('hp', Number(x.target.value))} /></label>
            {Text('hpFormula', 'TP-Formel', '4W8+4')}
            {Text('speed', 'Bewegungsrate', '9 m, Fliegen 18 m')}
            <label>HG<Select value={sb.cr} onChange={x => set('cr', x.target.value)}>{CRS.map(c => <option key={c} value={c}>{c} ({fmtNum(CR_XP[c], lang)} XP)</option>)}</Select></label>
          </div>
          <div className="sb-abil">
            {ABIL.map(([k, l]) => (
              <div key={k} className="sb-ab">
                <span className="muted xs">{l}</span>
                <input type="number" name={k} inputMode="numeric" className="num" aria-label={l} value={ab(k)} onChange={x => set('abilities', { ...sb.abilities, [k]: Number(x.target.value) })} />
                <span className="small num" aria-label={`Modifikator ${l}`}>{fmtMod(mod(ab(k)), lang)}</span>
                <label className="xs sb-save"><input type="checkbox" name={`save-${k}`} aria-label={`Rettungswurf ${l}`} checked={sb.saves?.includes(k)} onChange={x => set('saves', x.target.checked ? [...(sb.saves ?? []), k] : sb.saves.filter((y: string) => y !== k))} /> RW</label>
              </div>
            ))}
          </div>
          <div className="sb-row">
            {Text('senses', 'Sinne', 'Dunkelsicht 18 m; Passive Wahrnehmung 14')}
          </div>
          <SkillRows value={sb.skills ?? ''} abilities={sb.abilities} cr={sb.cr} onChange={v => set('skills', v)} />
          <div className="sb-row">
            {Text('resistances', 'Resistenzen', 'Feuer')}
            {Text('immunities', 'Immunitäten', 'Gift; Vergiftet')}
          </div>
          <div className="sb-row">
            {Text('languages', 'Sprachen', 'Gemeinsprache, Elfisch')}
            {Text('gear', 'Ausrüstung', 'Langschwert, Kettenhemd')}
          </div>
          {/* composite widgets (markdown with preview toggle) get a caption, not a wrapping <label> */}
          {SECTIONS.map(([k, l, ph]) => (
            <div key={k} className="field-group"><span className="field-label">{l} <span className="muted xs">Markdown · ***Name.*** Beschreibung</span></span>
              <MdEditor compact rows={k === 'actions' ? 6 : 3} label={l} value={sb[k] ?? ''} placeholder={ph ? ph.replace(/\.?$/, '…') : undefined} onChange={v => set(k, v)} />
            </div>
          ))}
          <div className="field-group"><span className="field-label">Notizen der Spielleitung <span className="muted xs">Markdown</span></span>
            <MdEditor compact rows={3} label="Notizen der Spielleitung" value={e.md?.de ?? ''} placeholder="Taktik, Herkunft, wo er vorkommt…" onChange={v => put({ body: v })} /></div>
        </div>
        <div className="sb-preview"><Rich html={e.html?.de} selfId={id} className="statblock" /></div>
      </div>
    </div>
  );
}

// ---------- skills as rows: skill + bonus (review #57); stored as the usual text «Heimlichkeit +6, Wahrnehmung +4» ----------
const SKILLS: [string, string][] = [['Akrobatik', 'dex'], ['Arkane Kunde', 'int'], ['Athletik', 'str'], ['Auftreten', 'cha'], ['Einschüchtern', 'cha'], ['Fingerfertigkeit', 'dex'], ['Geschichte', 'int'], ['Heilkunde', 'wis'], ['Heimlichkeit', 'dex'], ['Mit Tieren umgehen', 'wis'], ['Motiv erkennen', 'wis'], ['Nachforschungen', 'int'], ['Naturkunde', 'int'], ['Religion', 'int'], ['Täuschen', 'cha'], ['Überlebenskunst', 'wis'], ['Überzeugen', 'cha'], ['Wahrnehmung', 'wis']];
const crNum = (cr: string) => (cr.includes('/') ? 0 : Number(cr) || 0);
const pbFor = (cr: string) => 2 + Math.floor(Math.max(0, crNum(cr) - 1) / 4);
const parseSkills = (v: string) => v.split(',').map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(.*?)\s*([+−-]\s*\d+)$/); return m ? { name: m[1].trim(), bonus: Number(m[2].replace('−', '-').replace(/\s/g, '')) } : { name: x, bonus: 0 }; });
const writeSkills = (rows: { name: string; bonus: number }[]) => rows.filter(r => r.name).map(r => `${r.name} ${sgn(r.bonus).replace('−', '-')}`).join(', ');

function SkillRows({ value, abilities, cr, onChange }: { value: string; abilities: Record<string, number>; cr: string; onChange: (v: string) => void }) {
  const { lang } = useApp();
  const rows = parseSkills(value);
  const suggest = (name: string, expert = false) => { const a = SKILLS.find(s => s[0] === name)?.[1]; return a ? mod(Number(abilities?.[a] ?? 10)) + pbFor(cr) * (expert ? 2 : 1) : 0; };
  const setRows = (next: typeof rows) => onChange(writeSkills(next));
  const free = SKILLS.filter(s => !rows.some(r => r.name === s[0]));
  return (
    <div className="sb-skills">
      <span className="sb-skills-label">Fertigkeiten <span className="muted xs">Bonus = Attribut + Übungsbonus {fmtMod(pbFor(cr), lang)} (HG {cr}); änderbar</span></span>
      {rows.map((r, i) => (
        <div key={i} className="sb-skill-row">
          <Select value={r.name} aria-label={`Fertigkeit ${i + 1}`} onChange={x => setRows(rows.map((y, j) => (j === i ? { name: x.target.value, bonus: suggest(x.target.value) } : y)))}>
            {!SKILLS.some(s => s[0] === r.name) && <option value={r.name}>{r.name}</option>}
            {SKILLS.filter(s => s[0] === r.name || !rows.some(y => y.name === s[0])).map(([n, a]) => <option key={n} value={n}>{n} ({ABIL.find(x => x[0] === a)?.[1]})</option>)}
          </Select>
          <input type="number" name={`skill-${i}`} inputMode="numeric" className="num" aria-label={`Bonus ${r.name}`} value={r.bonus} onChange={x => setRows(rows.map((y, j) => (j === i ? { ...y, bonus: Number(x.target.value) } : y)))} />
          <button type="button" className="btn tiny ghost" title="Expertise: doppelter Übungsbonus" aria-pressed={r.bonus === suggest(r.name, true)} aria-label={`Expertise für ${r.name}`} onClick={() => setRows(rows.map((y, j) => (j === i ? { ...y, bonus: suggest(y.name, y.bonus !== suggest(y.name, true)) } : y)))}>{r.bonus === suggest(r.name, true) ? 'Expertise' : 'Übung'}</button>
          <button type="button" className="icon-btn sm" aria-label={`${r.name} entfernen`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><X size={13} /></button>
        </div>
      ))}
      {free.length > 0 && <Select value="" aria-label="Fertigkeit hinzufügen" onChange={x => x.target.value && setRows([...rows, { name: x.target.value, bonus: suggest(x.target.value) }])}>
        <option value="">+ Fertigkeit hinzufügen</option>{free.map(([n]) => <option key={n} value={n}>{n}</option>)}
      </Select>}
    </div>
  );
}

/** choose a stat block for an NPC (or anything else): Monster Manual monsters and the campaign's own stat blocks */
export function StatBlockPicker({ value, onChange, placeholder = 'Werteblock suchen, z. B. Goblin-Boss…' }: { value?: string | null; onChange: (id: string | null) => void; placeholder?: string }) {
  const { index, byId, lang, campaignId } = useApp();
  const [own] = useApi<any[]>(`/api/items?kind=statblock&campaignId=${encodeURIComponent(campaignId)}`);
  const [q, setQ] = useState('');
  const hits = useMemo(() => statblockCandidates(q, index, own ?? []), [q, index, own]);
  const cur = value ? byId.get(value) ?? own?.find(o => o.id === value) : null;
  const pick = (m: any) => { setQ(''); onChange(m.id); };
  const combo = useCombo(hits, hits.length > 0, pick, { onEscape: () => setQ('') });
  return (
    <div className="sb-picker">
      {value ? (
        <div className="row sb-picked">
          <KindIcon kind={cur?.kind ?? 'monster'} size={12} />
          <Ref id={value}><b>{cur ? nm(cur.name, lang) : value}</b></Ref>
          <span className="muted xs">{cur?.meta ? sbLine(cur.meta) : ''}</span>
          <span className="grow" />
          <button type="button" className="icon-btn sm" aria-label={`Werteblock ${cur ? nm(cur.name, lang) : value} entfernen`} onClick={() => onChange(null)}><X size={13} /></button>
        </div>
      ) : (
        <div className="adder">
          <div className="search-field"><Search size={14} aria-hidden /><input {...combo.input} type="search" name="statblock-search" spellCheck={false} placeholder={placeholder} aria-label="Werteblock suchen" value={q} onChange={e => setQ(e.target.value)} /></div>
          {hits.length > 0 && <ul className="dropdown" {...combo.list} aria-label="Werteblöcke">{hits.map((m, i) => <li key={m.id} {...combo.option(i)} onMouseDown={e => { e.preventDefault(); pick(m); }}><KindIcon kind={m.kind} size={12} /> <b>{nm(m.name, lang)}</b> <span className="muted">{m.kind === 'statblock' ? 'Eigener · ' : ''}{sbLine(m.meta)}</span></li>)}</ul>}
        </div>
      )}
    </div>
  );
}

/** search helper shared by the picker and the encounter adder: own stat blocks first, then monsters */
export function statblockCandidates(q: string, index: any[], own: any[], limit = 8) {
  const n = q.toLowerCase();
  if (n.length < 2) return [];
  const match = (i: any) => [i.name?.de, i.name?.en].some((x: string) => x?.toLowerCase().includes(n));
  return [...own.filter(match).map(o => ({ ...o, kind: 'statblock' })), ...index.filter(i => i.kind === 'monster' && match(i))].slice(0, limit);
}
