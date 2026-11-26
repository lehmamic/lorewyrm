import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Dices, Minus, Plus, Search, Shield, Skull, SkipForward, Swords, Trash2, User, Users, X } from 'lucide-react';
import { api, catLabel, confirmAction, fmtMod, fmtNum, nm, plural, removeWithUndo, useApi, useApp, useBusy, useListNav, useT, useUrlState, withUndo } from '../lib';
import { statblockCandidates } from '../components/StatBlock';
import { Ref } from '../components/Rich';
import { Select } from '../components/Select';
import { derive, useRules } from '../rules';
import { MausDifficulty, MausTracker, mausRatingTip } from '../systems/mausritter/Encounter';
import { sbLine } from '../components/Rich';

type C = { name: string; statblock: string | null; side: 'enemy' | 'ally' | 'pc'; loot?: { text: string; ref: string | null }[]; note?: string; npc?: string };
const RCOL: Record<string, string> = { none: 'var(--muted)', trivial: 'var(--muted)', low: 'var(--success)', moderate: 'var(--warning)', high: 'var(--npc)', over: 'var(--danger)', deadly: 'var(--danger)' };
const POOL_KIND: Record<string, string> = { pc: 'Charakter', player: 'ohne Charakterbogen', npc: 'NSC, verbündet' };

/** encounter list + builder/tracker. base: route prefix; only: restrict to these ids (e.g. the encounters of a session) */
// ---------- loot per combatant (review #59): item lookup, free text, dice like 2W6 / 2d6 ----------
const DICE = /(\d*)\s*[WwDd]\s*(\d+)(?:\s*([+−-])\s*(\d+))?/;
/** finds a dice expression in a loot text and normalizes it to the German notation (2d6+1 → 2W6+1) */
export function parseDice(text: string) {
  const m = text.match(DICE);
  if (!m || !Number(m[2])) return null;
  const n = Number(m[1] || 1), sides = Number(m[2]), bonus = m[3] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0;
  return { n, sides, bonus, label: `${n}W${sides}${bonus ? (bonus > 0 ? '+' : '−') + Math.abs(bonus) : ''}`, rest: text.replace(m[0], '').trim() };
}
const rollDice = (d: { n: number; sides: number; bonus: number }) => Array.from({ length: d.n }, () => 1 + Math.floor(Math.random() * d.sides)).reduce((a, b) => a + b, 0) + d.bonus;

function LootCell({ loot, who, onChange }: { loot: { text: string; ref: string | null; rolled?: number }[]; who: string; onChange: (l: any[]) => void }) {
  const { index, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const hits = term.length < 2 ? [] : index.filter(i => i.kind === 'item' && [i.name.de, i.name.en].some(n => n?.toLowerCase().includes(term))).slice(0, 7);
  const dice = parseDice(q);
  const add = (text: string, ref: string | null) => { onChange([...loot, { text, ref }]); setQ(''); setOpen(false); };
  const free = () => add(dice ? q.trim().replace(DICE, dice.label) : q.trim(), null);
  // suggestions: compendium items, then the free entry; ↑/↓ + Enter pick one, Enter alone picks an exact match or the free entry
  const opts: ((typeof hits)[number] | null)[] = [...hits, ...(term ? [null] : [])];
  const listNav = useListNav(opts, h => (h ? add(nm(h.name, lang), h.id) : free()), {
    onEnter: () => { if (!q.trim()) return; const exact = hits.find(h => [h.name.de, h.name.en].some(n => n?.toLowerCase() === term)); exact ? add(nm(exact.name, lang), exact.id) : free(); },
    onEscape: () => setOpen(false),
  });
  const lid = 'loot-list-' + who.replace(/\W+/g, '-');
  return (
    <div className="loot-cell">
      {loot.map((l, j) => {
        const d = !l.ref && parseDice(l.text);
        return (
          <span key={j} className={'loot-chip' + (l.ref ? ' ref' : '') + (d ? ' dice' : '')}>
            {d && <Dices size={11} />}
            {l.ref ? <Ref id={l.ref}>{l.text}</Ref> : <span>{l.text}</span>}
            {d && <button type="button" className="roll" title={`${d.label} würfeln`} onClick={() => onChange(loot.map((x, k) => (k === j ? { ...x, rolled: rollDice(d) } : x)))}>{l.rolled !== undefined ? `= ${l.rolled}` : 'würfeln'}</button>}
            <button type="button" className="x" aria-label={`${l.text} entfernen`} onClick={() => onChange(loot.filter((_, k) => k !== j))}><X size={10} /></button>
          </span>
        );
      })}
      {!open ? <button type="button" className="btn tiny ghost" aria-label={`Beute für ${who} hinzufügen`} onClick={() => setOpen(true)}><Plus size={12} /></button> : (
        <div className="loot-pop">
          <div className="search-field small"><Search size={13} aria-hidden /><input autoFocus type="search" name="loot" autoComplete="off" value={q} aria-label={`Beute für ${who}`} placeholder="Gegenstand suchen oder frei, z. B. 3W6 GM…"
            role="combobox" aria-autocomplete="list" aria-expanded={opts.length > 0} aria-controls={lid} aria-activedescendant={listNav.active >= 0 ? `${lid}-${listNav.active}` : undefined}
            onChange={e => setQ(e.target.value)} onBlur={() => setTimeout(() => setOpen(false), 180)}
            onKeyDown={listNav.onKeyDown} /></div>
          {opts.length > 0 && <ul className="dropdown" role="listbox" id={lid} aria-label="Vorschläge">
            {hits.map((h, k) => <li key={h.id} id={`${lid}-${k}`} role="option" aria-selected={k === listNav.active} className={k === listNav.active ? 'active' : ''} onMouseDown={e => { e.preventDefault(); add(nm(h.name, lang), h.id); }}><b>{nm(h.name, lang)}</b><span className="muted xs">{nm(h.sub, lang)}</span><span className="grow" /><span className="badge tiny">Kompendium</span></li>)}
            {term && <li id={`${lid}-${hits.length}`} role="option" aria-selected={hits.length === listNav.active} className={hits.length === listNav.active ? 'active' : ''} onMouseDown={e => { e.preventDefault(); free(); }}>
              {dice ? <><Dices size={13} /> <b>{q.trim().replace(DICE, dice.label)}</b><span className="muted xs">Würfelwert erkannt: {dice.label}, Ø <span className="num">{Math.round(dice.n * (dice.sides + 1) / 2 + dice.bonus)}</span></span></> : <><Plus size={13} aria-hidden /> «{q.trim()}» als freien Eintrag</>}
            </li>}
          </ul>}
        </div>
      )}
    </div>
  );
}

export function Encounters({ base = '/encounters', only, startInTracker, initial }: { base?: string; only?: string[]; startInTracker?: boolean; initial?: string }) {
  const { id } = useParams();
  const nav = useNavigate();
  const t = useT();
  const { lang } = useApp();
  const [all, reload] = useApi<any[]>('/api/encounters');
  const [local, setLocal] = useState<string | null>(initial ?? null);
  const list = only ? all?.filter(e => only.includes(e.id)) : all;
  const [creating, runCreate] = useBusy();
  const hrefOf = (eid: string) => base + '/' + encodeURIComponent(eid);
  const want = only ? local : id && decodeURIComponent(id);
  const sel = list?.find(e => e.id === want) ?? list?.[0];
  if (only && list && list.length === 0) return <div className="empty"><Swords size={18} /><b>Keine Begegnungen verknüpft</b><span className="small">In der Planung der Session Begegnungen verknüpfen.</span></div>;
  return (
    <div className="split">
      <nav className="side">
        <button type="button" className="btn primary full" disabled={creating} aria-busy={creating} onClick={() => runCreate(async () => { const e = await api('/api/encounters', { json: { title: 'Neue Begegnung' } }); reload(); if (only) setLocal(e.id); else nav(hrefOf(e.id)); }, 'Begegnung anlegen fehlgeschlagen')}><Plus size={15} /> {creating ? 'Erstellt…' : 'Neue Begegnung'}</button>
        <ul>
          {list?.map(e => {
            const on = sel?.id === e.id;
            const body = <>
              <span className="dot tip" data-tip={e.difficulty.system === 'Mausritter' ? mausRatingTip(e.difficulty) : `Schwierigkeit: ${t(e.difficulty.rating as any)} · ${fmtNum(e.difficulty.xp, lang)} XP`} role="img" aria-label={`Schwierigkeit: ${t(e.difficulty.rating as any)}`} style={{ background: RCOL[e.difficulty.rating] }} /><span className="grow">{e.title}<span className="muted xs meta">{plural(e.combatants.length, lang, ['Kämpfer', 'Kämpfer'])} · {e.difficulty.system === 'Mausritter' ? `Bedrohung ${e.difficulty.threat}` : `${fmtNum(e.difficulty.xp, lang)} XP`}{e.run ? ' · läuft' : ''}</span></span>
            </>;
            // in a session (only) the choice is local, elsewhere every encounter has its own page
            return <li key={e.id}>{only
              ? <button type="button" className={'tree-item' + (on ? ' on' : '')} aria-current={on ? 'true' : undefined} onClick={() => setLocal(e.id)}>{body}</button>
              : <Link className={'tree-item' + (on ? ' on' : '')} aria-current={on ? 'page' : undefined} to={hrefOf(e.id)}>{body}</Link>}</li>;
          })}
        </ul>
      </nav>
      <main className="page">{sel && <Encounter key={sel.id} initial={sel} onSaved={reload} startInTracker={startInTracker} />}</main>
    </div>
  );
}

function Encounter({ initial, onSaved, startInTracker }: { initial: any; onSaved: () => void; startInTracker?: boolean }) {
  const t = useT();
  const ctx = useApp();
  const { lang, byId, index, setContext } = ctx;
  const [enc, setEnc] = useState<any>(initial);
  const [diff, setDiff] = useState<any>(initial.difficulty);
  const [pool] = useApi<any[]>('/api/encounters/pool');
  const [own] = useApi<any[]>(`/api/items?kind=statblock&campaignId=${encodeURIComponent(ctx.campaignId)}`);
  const [docs] = useApi<any[]>(`/api/items?kind=doc&campaignId=${encodeURIComponent(ctx.campaignId)}`);
  const [q, setQ] = useState('');
  // who fights: the chosen participants, or by default the whole active party (review #48)
  const chosenIds: string[] = enc.participants ?? (pool ?? []).filter(p => p.default).map(p => p.id);
  const chosen = (pool ?? []).filter(p => chosenIds.includes(p.id));
  // the tab lives in the URL (?mode=…); without it, a running encounter (or a session) opens in the tracker
  const defMode = initial.run || startInTracker ? 'run' : 'build';
  const [modeU, setModeU] = useUrlState('mode', defMode);
  const mode: 'build' | 'run' = modeU === 'run' ? 'run' : 'build';
  const setMode = (m: 'build' | 'run') => setModeU(m);
  const mr = ctx.system === 'Mausritter';
  useEffect(() => setContext(`Begegnung «${enc.title}» (${enc.id})`), [enc.title]);

  async function save(next: any) {
    setEnc(next);
    const { difficulty, ...body } = next;
    await api('/api/encounters', { method: 'PUT', json: body });
    setDiff(await api('/api/difficulty', { json: { combatants: next.combatants, participants: next.participants } }));
    onSaved();
  }
  const monsters = useMemo(() => {
    const n = q.toLowerCase();
    if (n.length < 2) return [];
    const npcs = index.filter(i => i.kind === 'npc' && [i.name.de, i.name.en].some(x => x?.toLowerCase().includes(n))).slice(0, 3);
    return [...npcs, ...statblockCandidates(q, index, own ?? [], 8 - npcs.length)];
  }, [q, index, own]);
  async function add(id: string) {
    setQ('');
    if (id.startsWith('npc:')) {
      const npc = await api(`/api/entity?id=${encodeURIComponent(id)}`);
      return save({ ...enc, combatants: [...enc.combatants, { name: npc.name.de, statblock: npc.statblock, side: 'enemy', npc: id }] });
    }
    const base = nm((byId.get(id) ?? own?.find(o => o.id === id))?.name, lang);
    const same = enc.combatants.filter((c: C) => c.statblock === id).length;
    save({ ...enc, combatants: [...enc.combatants, { name: `${base} ${same + 1}`, statblock: id, side: 'enemy', loot: [] }] });
  }
  const set = (i: number, patch: Partial<C>) => save({ ...enc, combatants: enc.combatants.map((c: C, j: number) => (j === i ? { ...c, ...patch } : c)) });
  const monsterNav = useListNav(monsters, (m: any) => add(m.id), { onEscape: () => setQ('') });
  /** removing a combatant can be undone from the toast (its loot and name come back too) */
  const removeCombatant = (i: number) => { const before = enc; return withUndo(ctx, `«${enc.combatants[i].name}» entfernt`, () => save({ ...before, combatants: before.combatants.filter((_: any, j: number) => j !== i) }), () => save(before)); };

  const b = diff?.budget ?? { low: 0, moderate: 0, high: 0 };
  const max = Math.max(b.high * 1.4, diff?.xp ?? 0, 1);
  return (
    <div>
      <div className="row">
        <input className="title-input" name="title" autoComplete="off" aria-label="Titel der Begegnung" value={enc.title} onChange={e => setEnc({ ...enc, title: e.target.value })} onBlur={() => save(enc)} />
        <span className="grow" />
        <div className="tabs small" role="tablist" aria-label="Ansicht der Begegnung" onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const n = mode === 'build' ? 'run' : 'build'; setMode(n); document.getElementById('enc-tab-' + n)?.focus(); } }}>
          <button type="button" role="tab" id="enc-tab-build" aria-selected={mode === 'build'} aria-controls="enc-panel" tabIndex={mode === 'build' ? 0 : -1} className={mode === 'build' ? 'on' : ''} onClick={() => setMode('build')}>Planen</button>
          <button type="button" role="tab" id="enc-tab-run" aria-selected={mode === 'run'} aria-controls="enc-panel" tabIndex={mode === 'run' ? 0 : -1} className={mode === 'run' ? 'on' : ''} onClick={() => setMode('run')}><Swords size={14} /> Rundentracker</button>
        </div>
        <button type="button" className="icon-btn" aria-label={`Begegnung «${enc.title}» löschen`} onClick={() => removeWithUndo(ctx, enc.title, () => api(`/api/encounters?id=${encodeURIComponent(enc.id)}`, { method: 'DELETE' }), r => api('/api/encounters/restore', { json: r })).then(onSaved)}><Trash2 size={15} /></button>
      </div>
      {/* review #70: an encounter belongs to a plot or scene; the document lists it in its editor */}
      <div className="row small enc-doc">
        <span className="muted">Gehört zu</span>
        {enc.doc && <Ref id={enc.doc}>{nm(docs?.find(d => d.id === enc.doc)?.name ?? byId.get(enc.doc)?.name, lang) || enc.doc.split('/').pop()}</Ref>}
        <Select aria-label="Gehört zu Dokument" value={enc.doc ?? ''} onChange={x => save({ ...enc, doc: x.target.value || undefined })}>
          <option value="">{enc.doc ? 'Lösen' : '– keinem Plot oder keiner Szene –'}</option>
          {(docs ?? []).filter(d => ['plot', 'scene', 'settlement', 'building', 'geography'].includes(d.category)).map(d => <option key={d.id} value={d.id}>{catLabel(d.category)}: {nm(d.name, lang)}</option>)}
        </Select>
      </div>

      {mr ? <MausDifficulty diff={diff} chosen={chosen} /> : <div className="diff">
        <div className="diff-bar">
          <div className="diff-fill" style={{ width: '100%', transform: `scaleX(${Math.min(1, (diff?.xp ?? 0) / max)})`, background: RCOL[diff?.rating ?? 'none'] }} />
          {(['low', 'moderate', 'high'] as const).map(k => <div key={k} className="diff-mark" style={{ left: `${(b[k] / max) * 100}%` }}><span>{t(k)} <span className="num">{fmtNum(b[k], lang)}</span></span></div>)}
        </div>
        <div className="row">
          <b className="rating" style={{ color: RCOL[diff?.rating ?? 'none'] }}>{t((diff?.rating ?? 'none') as any)}</b>
          <span className="muted num">{fmtNum(diff?.xp ?? 0, lang)} XP gegen ein Budget von {fmtNum(b.low, lang)} (Niedrig) · {fmtNum(b.moderate, lang)} (Mittel) · {fmtNum(b.high, lang)} (Hoch) für {plural(chosen.length, lang, ['Charakter', 'Charaktere'])}{chosen.length ? `, Stufe ${chosen.map(p => p.level).join('/')}` : ''}</span>
        </div>
        <div className="muted xs">Nach DMG 2024: Budget pro Charakter nach Stufe, zusammengezählt; die XP der Gegner werden ohne Multiplikator addiert.</div>
      </div>}

      <div className="participants">
        <span className="muted small"><Users size={13} /> Dabei</span>
        {(pool ?? []).map(p => {
          const on = chosenIds.includes(p.id);
          return (
            <button type="button" key={p.id} className={'chip-toggle' + (on ? ' on' : '') + (p.kind === 'npc' ? ' npc' : '')} aria-pressed={on} title={POOL_KIND[p.kind]}
              onClick={() => save({ ...enc, participants: on ? chosenIds.filter(x => x !== p.id) : [...chosenIds, p.id] })}>
              {on && <Check size={12} />}{p.name} <span className="muted">St. {p.level}</span>
            </button>
          );
        })}
        {pool?.length === 0 && <span className="muted small">Noch keine Spieler oder Charaktere in der Kampagne.</span>}
        {enc.participants && <button type="button" className="btn tiny ghost" onClick={() => save({ ...enc, participants: undefined })}>Ganze Gruppe</button>}
      </div>

      <div role="tabpanel" id="enc-panel" aria-labelledby={'enc-tab-' + mode}>
      {mode === 'build' ? (
        <>
          <table className="list combatants">
            <thead><tr><th>Name</th><th>{t('statblock')}</th><th>Seite</th><th>{t('loot')}</th><th /></tr></thead>
            <tbody>
              {enc.combatants.map((c: C, i: number) => {
                const sb = c.statblock ? byId.get(c.statblock) : null;
                return (
                  <tr key={i}>
                    <td><input name={`combatant-${i}`} autoComplete="off" aria-label={`Name von Kämpfer ${i + 1}`} value={c.name} onChange={e => setEnc({ ...enc, combatants: enc.combatants.map((x: C, j: number) => j === i ? { ...x, name: e.target.value } : x) })} onBlur={() => save(enc)} />
                      {c.npc && <div className="small"><Ref id={c.npc}>NSC-Blatt öffnen</Ref></div>}</td>
                    <td>{sb ? <Ref id={sb.id} /> : <span className="muted">–</span>}</td>
                    <td><Select value={c.side} aria-label={`Seite von ${c.name}`} onChange={e => set(i, { side: e.target.value as any })}><option value="enemy">Gegner</option><option value="ally">Verbündet</option></Select></td>
                    <td className="small"><LootCell loot={c.loot ?? []} who={c.name} onChange={loot => set(i, { loot })} /></td>
                    <td><button type="button" className="icon-btn" aria-label={`${c.name} entfernen`} onClick={() => removeCombatant(i)}><X size={14} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="adder">
            <div className="search-field"><Search size={15} aria-hidden /><input type="search" name="monster" autoComplete="off" placeholder={mr ? 'Kreatur, eigenen Werteblock oder NSC hinzufügen, z. B. Ratte oder Spinne…' : 'Monster, eigenen Werteblock oder NSC hinzufügen, z. B. Goblin oder Einäugige…'} aria-label="Monster oder NSC hinzufügen" value={q} onChange={e => setQ(e.target.value)}
              role="combobox" aria-autocomplete="list" aria-expanded={monsters.length > 0} aria-controls="monster-list" aria-activedescendant={monsterNav.active >= 0 ? `monster-opt-${monsterNav.active}` : undefined} onKeyDown={monsterNav.onKeyDown} /></div>
            {monsters.length > 0 && <ul className="dropdown" role="listbox" id="monster-list" aria-label="Vorschläge">{monsters.map((m: any, k: number) => <li key={m.id} id={`monster-opt-${k}`} role="option" aria-selected={k === monsterNav.active} className={k === monsterNav.active ? 'active' : ''} onMouseDown={e => { e.preventDefault(); add(m.id); }}>{m.kind === 'npc' ? <User size={14} /> : m.kind === 'statblock' ? <Shield size={14} /> : <Skull size={14} />} <b>{nm(m.name, lang)}</b> <span className="muted">{m.kind === 'statblock' ? 'Eigener Werteblock · ' : ''}{m.meta ? (mr ? sbLine(m.meta) : `HG ${m.meta.cr} · ${fmtNum(m.meta.xp, lang)} XP`) : nm(m.sub, lang)}</span></li>)}</ul>}
          </div>
          {!mr && <p className="muted small">Ein NSC wie «Der Einäugige» bringt seinen Statblock (Goblin Boss) mit, bleibt aber ein eigener Gegner mit Namen, Motivation und Beute.</p>}
        </>
      ) : mr ? <MausTracker enc={enc} pcs={chosen.filter(p => p.kind !== 'npc')} allies={chosen.filter(p => p.kind === 'npc')} save={save} />
        : <Tracker enc={enc} pcs={chosen.filter(p => p.kind !== 'npc')} allies={chosen.filter(p => p.kind === 'npc')} save={save} />}
      </div>
    </div>
  );
}

/**
 * Round tracker (reviews #120–#123): everyone who fights is listed right away with initiative 0, before anything is rolled.
 * Monsters roll automatically, characters optionally. A monster can be taken out of the fight. Hit points and conditions of
 * characters (players and NPC characters) live on their character sheet, so the next encounter starts with the right
 * values; rests reset them. Monsters keep their values in the encounter.
 */
function Tracker({ enc, pcs, allies, save }: { enc: any; pcs: any[]; allies: any[]; save: (e: any) => void }) {
  const ctx = useApp();
  const { byId, index, lang, userName, campaignId } = ctx;
  const t = useT();
  const r = useRules();
  const [chars, reloadChars] = useApi<any[]>(`/api/characters?campaignId=${encodeURIComponent(campaignId)}`);
  const [rollPcs, setRollPcs] = useState(false);
  const conditions = index.filter(i => i.kind === 'rule' && /Condition|Zustand/.test(i.sub?.en ?? i.sub?.de ?? '')).slice(0, 20);
  const d20 = () => 1 + Math.floor(Math.random() * 20);
  const charOf = (id?: string) => (id ? chars?.find(c => c.id === id) : undefined);
  const statsOf = (ch: any) => (ch && r ? derive(r, ch) : null);
  // the rules know conditions by their own id; link them to the compendium entry of the same name
  const condRef = (id: string) => { const rc = r?.conditions.find(x => x.id === id); return rc && index.find(i => i.kind === 'rule' && (i.name.en === rc.name.en || i.name.de === rc.name.de))?.id; };

  // who is in the fight now: participants and combatants of the encounter, merged with what was tracked so far
  const fresh = [
    ...pcs.map((p: any) => ({ key: 'pc:' + p.id, name: p.name, char: p.id.startsWith('char:') ? p.id : undefined, player: p.owner ? userName(p.owner) : undefined, init: 0, side: 'pc', cond: [] })),
    ...allies.map((p: any) => ({ key: 'pc:' + p.id, name: p.name, char: p.id.startsWith('char:') ? p.id : undefined, init: 0, side: 'ally', cond: [] })),
    ...enc.combatants.map((c: C, i: number) => {
      const m = c.statblock ? (byId.get(c.statblock) as any) : null;
      // review #65, PHB 2024: identical creatures share one initiative roll and act together; named NPCs roll on their own
      const grp = c.npc ? undefined : c.statblock ? 'sb:' + c.statblock : 'n:' + c.name.replace(/\s*\d+$/, '');
      return { key: `c:${i}:${c.name}`, name: c.name, ref: c.statblock, npc: c.npc, side: c.side, grp, initBonus: m?.meta?.init ?? 0, init: 0, hp: m?.meta?.hp ?? 10, maxHp: m?.meta?.hp ?? 10, ac: m?.meta?.ac ?? 10, cond: [] };
    }),
  ];
  const saved = enc.run ?? { round: 0, turn: 0, list: [], removed: [] };
  const removed: string[] = saved.removed ?? [];
  const list: any[] = fresh.filter(f => !removed.includes(f.key)).map(f => ({ ...f, ...(saved.list.find((x: any) => x.key === f.key) ?? {}), name: f.name, side: f.side }));
  const run = { ...saved, list };
  const put = (patch: any) => save({ ...enc, run: { ...run, ...patch } });
  const sorted = list.map((c: any, i: number) => ({ ...c, i })).sort((a: any, b: any) => b.init - a.init || String(a.grp ?? '~' + a.i).localeCompare(String(b.grp ?? '~' + b.i)) || a.i - b.i);
  const upd = (i: number, patch: any) => put({ list: list.map((c: any, j: number) => (j === i ? { ...c, ...patch } : c)) });
  // initiative of a group changes for all its members
  const setInit = (c: any, v: number) => put({ list: list.map((x: any, j: number) => (j === c.i || (c.grp && x.grp === c.grp) ? { ...x, init: v } : x)) });
  const roll = () => {
    const rolls = new Map<string, number>();
    put({ list: list.map((c: any) => {
      if (c.side === 'pc' || c.char) { if (!rollPcs) return c; const st = statsOf(charOf(c.char)); return { ...c, init: d20() + (st?.initiative ?? 0) }; }
      if (c.grp) { if (!rolls.has(c.grp)) rolls.set(c.grp, d20() + (c.initBonus ?? 0)); return { ...c, init: rolls.get(c.grp)! }; }
      return { ...c, init: d20() + (c.initBonus ?? 0) };
    }) });
  };
  const fighting = run.round > 0;
  const cur = fighting ? sorted[run.turn] : undefined;
  const next = () => {
    // a group acts together, so skip its other members
    let turn = run.turn, wrapped = false;
    do { turn = (turn + 1) % sorted.length; if (turn === 0) wrapped = true; } while (turn !== run.turn && cur?.grp && sorted[turn].grp === cur.grp);
    put({ turn, round: run.round + (wrapped ? 1 : 0) });
  };
  // taking someone out and ending the fight snapshot the run before, so the toast can undo it
  const takeOut = (c: any) => { const before = enc.run ?? null; return withUndo(ctx, `«${c.name}» aus dem Kampf genommen`, () => put({ removed: [...removed, c.key], list: list.filter((x: any) => x.key !== c.key), turn: Math.min(run.turn, Math.max(0, sorted.length - 2)) }), () => save({ ...enc, run: before })); };
  const endFight = () => { const before = enc.run ?? null; return withUndo(ctx, `Kampf beendet (Runde ${run.round})`, () => save({ ...enc, run: null }), () => save({ ...enc, run: before })); };

  // characters: hit points and conditions are written to the sheet
  const patchChar = async (ch: any, patch: any) => { await api('/api/characters', { method: 'PUT', json: { id: ch.id, ...patch } }); reloadChars(); };
  const fightingChars = list.map((c: any) => charOf(c.char)).filter(Boolean);
  const rest = async (mode: 'short' | 'long') => {
    // a rest writes to every fighting character's sheet and cannot be undone: ask first
    const who = plural(fightingChars.length, lang, ['Charakter', 'Charaktere']);
    if (!(await confirmAction(mode === 'long'
      ? { title: `Lange Rast für ${who}?`, text: 'Volle Trefferpunkte, Zauberplätze und Trefferwürfel zurück, Zustände weg, Erschöpfung −1. Das wird in die Charakterbögen geschrieben.', confirm: 'Lange Rast' }
      : { title: `Kurze Rast für ${who}?`, text: 'Jeder verletzte Charakter gibt einen Trefferwürfel aus und heilt. Das wird in die Charakterbögen geschrieben.', confirm: 'Kurze Rast' }))) return;
    for (const ch of fightingChars) {
      const st = statsOf(ch); if (!st) continue;
      const hp = ch.hp ?? {}, cur = hp.current ?? st.hpMax;
      if (mode === 'long') await api('/api/characters', { method: 'PUT', json: { id: ch.id, hp: { ...hp, current: st.hpMax, temp: 0, hdUsed: 0 }, slotsUsed: {}, conditions: (ch.conditions ?? []).filter((x: string) => x === 'exhaustion' && (ch.exhaustion ?? 0) > 1), exhaustion: Math.max(0, (ch.exhaustion ?? 0) - 1) } });
      else if (cur < st.hpMax && (hp.hdUsed ?? 0) < st.lvl) {
        // short rest: one hit die per character that is hurt (the sheet allows spending more)
        const gain = Math.max(0, 1 + Math.floor(Math.random() * st.hd) + st.m.con);
        await api('/api/characters', { method: 'PUT', json: { id: ch.id, hp: { ...hp, current: Math.min(st.hpMax, cur + gain), hdUsed: (hp.hdUsed ?? 0) + 1 } } });
      }
    }
    reloadChars();
    ctx.toast({ text: `${mode === 'long' ? 'Lange' : 'Kurze'} Rast für ${who} eingetragen` });
  };

  const hpBox = (name: string, hp: number, max: number, set: (v: number) => void) => (
    <div className="hp">
      <button type="button" className="icon-btn" aria-label={`TP von ${name} senken`} onClick={() => set(Math.max(0, hp - 1))}><Minus size={14} /></button>
      <input type="number" inputMode="numeric" name="hp" autoComplete="off" className="num" value={hp} aria-label={`Trefferpunkte von ${name}`} onChange={e => set(Math.max(0, Math.min(max, Number(e.target.value))))} />
      <span className="muted num">/ {max}</span>
      <button type="button" className="icon-btn" aria-label={`TP von ${name} erhöhen`} onClick={() => set(Math.min(max, hp + 1))}><Plus size={14} /></button>
      <div className="hpbar" aria-hidden><div style={{ width: '100%', transform: `scaleX(${max ? Math.min(1, Math.max(0, hp / max)) : 0})` }} /></div>
    </div>
  );

  return (
    <div className="tracker">
      <div className="row tracker-head">
        <b className="round">{fighting ? `${t('round')} ${run.round}` : 'Vorbereitung'}</b>
        <span className="grow" />
        {!fighting && <>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" name="rollPcs" checked={rollPcs} onChange={e => setRollPcs(e.target.checked)} /> Auch für Charaktere würfeln</label>
          <button type="button" className="btn" onClick={roll}><Dices size={15} /> Initiative würfeln</button>
          <button type="button" className="btn primary" disabled={!list.length} onClick={() => put({ round: 1, turn: 0 })}><Swords size={14} /> Kampf beginnen</button>
        </>}
        {fighting && <>
          <button type="button" className="btn" onClick={endFight}>Beenden</button>
          <button type="button" className="btn primary" onClick={next}><SkipForward size={14} /> {t('next')}</button>
        </>}
      </div>
      {!fighting && <p className="muted small">Monster würfeln automatisch (W20 + Initiative-Bonus), gleiche Monster teilen sich einen Wurf und handeln zusammen. Werte lassen sich auch direkt eintragen. Trefferpunkte und Zustände der Charaktere stehen im Charakterblatt und gelten weiter bis zur nächsten Rast.</p>}
      {sorted.length === 0 && <div className="empty small">Noch niemand dabei. Unter «Planen» Gegner hinzufügen oder Charaktere auswählen.</div>}
      {sorted.map((c: any, k: number) => {
        const m = c.ref ? (byId.get(c.ref) as any) : null;
        const ch = charOf(c.char), st = statsOf(ch);
        const hp = ch ? (ch.hp?.current ?? st?.hpMax ?? 0) : c.hp, maxHp = ch ? st?.hpMax ?? 0 : c.maxHp;
        const conds: string[] = ch ? ch.conditions ?? [] : c.cond;
        return (
          <div key={c.key} className={'combatant side-' + c.side + (fighting && (k === run.turn || (cur?.grp && c.grp === cur.grp)) ? ' active' : '') + (c.grp && sorted.filter((x: any) => x.grp === c.grp).length > 1 ? ' grouped' : '') + (hp === 0 && maxHp ? ' down' : '')}>
            <input className="init num" type="number" inputMode="numeric" name="init" autoComplete="off" value={c.init} aria-label={`Initiative von ${c.name}`} onChange={e => setInit(c, Number(e.target.value))} />
            <div className="cname">
              <b>{c.char ? <Ref id={c.char}>{c.name}</Ref> : c.name}</b>{c.player && <span className="muted small"> ({c.player})</span>}
              <div className="small sep-dots">{m && <Ref id={c.ref} />}{c.npc && <Ref id={c.npc}>NSC</Ref>}{(st?.ac ?? c.ac) ? <span className="muted num">AC {st?.ac ?? c.ac}</span> : null}{st && <span className="muted num">Ini {fmtMod(st.initiative, lang)}</span>}</div>
              <div className="conds">
                {conds.map((x: string) => {
                  const id = ch ? condRef(x) : x;
                  const label = ch ? nm(r?.conditions.find(y => y.id === x)?.name, lang) || x : nm(byId.get(x)?.name, lang);
                  return <span key={x} className="cond">{id ? <Ref id={id}>{label}</Ref> : label}<button type="button" className="x" aria-label={`${label} bei ${c.name} entfernen`} onClick={() => (ch ? patchChar(ch, { conditions: conds.filter(y => y !== x) }) : upd(c.i, { cond: conds.filter(y => y !== x) }))}><X size={11} /></button></span>;
                })}
                {ch ? <Select value="" aria-label={`Zustand für ${c.name} hinzufügen`} onChange={e => e.target.value && patchChar(ch, { conditions: [...new Set([...conds, e.target.value])] })}><option value="">+ Zustand</option>{(r?.conditions ?? []).map(x => <option key={x.id} value={x.id}>{nm(x.name, lang)}</option>)}</Select>
                  : <Select value="" aria-label={`Zustand für ${c.name} hinzufügen`} onChange={e => e.target.value && upd(c.i, { cond: [...conds, e.target.value] })}><option value="">+ Zustand</option>{conditions.map(x => <option key={x.id} value={x.id}>{nm(x.name, lang)}</option>)}</Select>}
              </div>
            </div>
            {ch && st ? hpBox(c.name, hp, maxHp, v => patchChar(ch, { hp: { ...(ch.hp ?? {}), current: v } }))
              : c.hp !== undefined && c.hp !== null && !c.char && c.side !== 'pc' ? hpBox(c.name, c.hp, c.maxHp, v => upd(c.i, { hp: v }))
              : <div className="muted small">{c.side === 'pc' ? 'Kein Charakterblatt' : '–'}</div>}
            <button type="button" className="icon-btn combatant-x" aria-label={`${c.name} aus dem Kampf nehmen`} title="Aus dem Kampf nehmen" onClick={() => takeOut(c)}><X size={14} /></button>
          </div>
        );
      })}
      {removed.length > 0 && <div className="row small muted"><span className="num">{fmtNum(removed.length, lang)}</span> aus dem Kampf genommen <button type="button" className="btn tiny ghost" onClick={() => put({ removed: [] })}>Wieder alle</button></div>}
      {fightingChars.length > 0 && (
        <div className="row small tracker-rest">
          <span className="muted">Charaktere (<span className="num">{fightingChars.length}</span>):</span>
          <button type="button" className="btn tiny" onClick={() => rest('short')}>Kurze Rast</button>
          <button type="button" className="btn tiny" onClick={() => rest('long')}>Lange Rast</button>
          <span className="muted xs">Kurze Rast: ein Trefferwürfel pro verletztem Charakter. Lange Rast: volle TP, Zustände weg.</span>
        </div>
      )}
    </div>
  );
}
