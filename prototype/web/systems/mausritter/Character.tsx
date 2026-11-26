// Mausritter characters: guided creation (rulebook p. 6–7) and the sheet with the inventory of p. 8 (paws, body, pack, cards with uses).
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronUp, Coffee, Dices, Heart, Moon, Move, Package, Pencil, Plus, Shuffle, Skull, Sparkles, Sun, Swords, Trash2, X } from 'lucide-react';
import { api, fmtNum, removeWithUndo, systemLabel, unit, useApp, useDialog, useListNav } from '../../lib';
import { MdEditor } from '../../components/Editor';
import { Ref, Rich, md } from '../../components/Rich';
import { Select } from '../../components/Select';
import { Portrait, STATUS_LABEL, backTarget, useCharacter } from '../../pages/CharacterPages';
import {
  ABILS, AB_NAME, AB_SHORT, addCondition, applyDamage, armourOf, cast, covers, d, encumbrance, fillSpell, firstFree, fits, gritOf, itemFromGear, keep2, levelUp, rest, roll3keep2,
  rowFor, save, uid, useMausRules, weaponDie, xpFor, type Ability, type MItem, type MouseData, type MRules,
} from './rules';

const STEPS = ['Attribute', 'Hintergrund', 'Ausrüstung', 'Details', 'Übersicht'] as const;
const statOf = (mr: MouseData, a: Ability | 'hp') => mr[a] ?? { max: 0, cur: 0 };
const bgOf = (r: MRules, mr: MouseData) => r.backgrounds.find(b => b.name === mr.background);
/** what a sheet line shows in lists (Members, Party, Home) */
export const mausCharLine = (ch: any) => [ch.mr?.background, `Stufe ${ch.level ?? 1}`].filter(Boolean).join(' · ');

// ================= builder =================
export function MausBuilder() {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const r = useMausRules();
  const [ch, patch] = useCharacter(decodeURIComponent(id));
  const { campaigns, userName, user, askAgent, setContext } = useApp();
  const nav = useNavigate();
  const step = Math.min(Number(sp.get('step') ?? 0), STEPS.length - 1);
  const back = backTarget(sp.get('back'));
  const go = (s: number) => setSp(back ? { step: String(s), back } : { step: String(s) });
  useEffect(() => { if (ch) setContext(`Mausritter-Charakter «${ch.name || 'neu'}» (${ch.id}) im Erstellungs-Ablauf, Schritt ${STEPS[step]}`); }, [ch?.name, step]);
  if (r === null) return <div className="page"><div className="note">Mausritter-Daten fehlen. <code>npm run import:mausritter</code> ausführen.</div></div>;
  if (!r || !ch) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const mr: MouseData = ch.mr ?? {};
  const setMr = (p: Partial<MouseData>) => patch({ mr: { ...mr, ...p } });
  const c = campaigns.find(x => x.id === ch.campaignId);
  const cur = STEPS[step];
  return (
    <div className="page create builder">
      <div className="page-head">
        <Portrait ch={ch} size={52} />
        <div><div className="muted small">Maus erstellen · Mausritter</div><h1>{ch.name || 'Neue Maus'}</h1>
          <div className="muted small">{[mr.background, mr.birthsign && `Geburtszeichen ${mr.birthsign}`].filter(Boolean).join(' · ') || 'Noch nichts gewürfelt'}</div></div>
        <span className="grow" />
        <button type="button" className="btn ghost" onClick={() => askAgent(`Führ mich durch die Erstellung meiner Maus «${ch.name || 'neu'}» (${ch.id}) nach den Mausritter-Regeln, Schritt ${cur}. Eine Frage nach der anderen.`)}><Sparkles size={14} /> Mit dem Agenten</button>
        <Link className="btn" to={'/studio/characters/' + encodeURIComponent(ch.id)}>Zum Bogen</Link>
      </div>
      <div className="assign-bar">
        <span className="badge tiny">{systemLabel(ch.system)}</span>
        {ch.npcId ? <span className="muted small">NSC-Charakterbogen{c && ` in ${c.name}`}</span>
          : c ? <span className="muted small">Spielt in <b>{c.name}</b>{!ch.owner ? ' · noch keinem Spieler zugewiesen' : ch.owner !== user && ` · gehört ${userName(ch.owner)}`}</span> : null}
      </div>
      <ol className="stepper wrap" aria-label="Schritte">{STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : ''}><button type="button" className="unbutton stepper-btn" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}><span aria-hidden="true">{i + 1}</span>{s}</button></li>)}</ol>
      <div className="panel step-panel">
        {cur === 'Attribute' && <StepAttributes mr={mr} setMr={setMr} />}
        {cur === 'Hintergrund' && <StepBackground r={r} mr={mr} setMr={setMr} />}
        {cur === 'Ausrüstung' && <StepGear r={r} mr={mr} setMr={setMr} level={ch.level ?? 1} />}
        {cur === 'Details' && <StepDetails r={r} ch={ch} mr={mr} setMr={setMr} patch={patch} />}
        {cur === 'Übersicht' && <div>
          <h3>Übersicht</h3>
          {mausMissing(ch).length ? <div className="note">Noch offen: {mausMissing(ch).join(', ')}. Du kannst trotzdem fortfahren und später ergänzen.</div> : <div className="note ok">Die Maus ist bereit für das Abenteuer.</div>}
          <MausSheetBody r={r} ch={ch} patch={patch} readOnly />
          <div className="row" style={{ marginTop: 12 }}><span className="grow" />
            <button type="button" className="btn primary" onClick={() => { if (ch.status === 'draft') patch({ status: 'active' }); setTimeout(() => nav(back ?? '/studio/characters/' + encodeURIComponent(ch.id)), 400); }}><Check size={14} /> {ch.status === 'draft' ? 'Maus fertigstellen' : 'Zum Bogen'}</button>
          </div>
        </div>}
        <div className="row step-foot">
          {step > 0 && <button type="button" className="btn ghost" onClick={() => go(step - 1)}><ArrowLeft size={14} /> Zurück</button>}
          <span className="grow" /><span className="muted xs">Wird automatisch als Entwurf gespeichert</span>
          {step < STEPS.length - 1 && <button type="button" className="btn primary" onClick={() => go(step + 1)}>Weiter <ArrowRight size={14} /></button>}
        </div>
      </div>
    </div>
  );
}
export function mausMissing(ch: any) {
  const mr: MouseData = ch.mr ?? {};
  return [!mr.str && 'Attribute', !mr.background && 'Hintergrund', !(mr.inventory ?? []).length && 'Ausrüstung', !ch.name?.trim() && 'Name'].filter(Boolean) as string[];
}

type StepP = { mr: MouseData; setMr: (p: Partial<MouseData>) => void };

function StepAttributes({ mr, setMr }: StepP) {
  const rollAll = () => {
    const rolls = Object.fromEntries(ABILS.map(a => [a, roll3keep2()])) as Record<Ability, number[]>;
    setMr({ rolls, ...Object.fromEntries(ABILS.map(a => [a, { max: keep2(rolls[a]), cur: keep2(rolls[a]) }])) });
  };
  const swap = (a: Ability, b: Ability) => setMr({ [a]: mr[b], [b]: mr[a], rolls: { ...mr.rolls, [a]: mr.rolls?.[b], [b]: mr.rolls?.[a] } } as any);
  const set = (a: Ability, v: number) => setMr({ [a]: { max: v, cur: v } } as any);
  const rolled = ABILS.every(a => mr[a]);
  return (
    <div>
      <h3>Attribute</h3>
      <p className="muted small" style={{ marginTop: -4 }}>Für jedes Attribut der Reihe nach 3W6 würfeln, die zwei höchsten zählen (2–12). Danach dürfen zwei Attribute getauscht werden. Proben: W20 gleich oder unter dem Wert gelingt.</p>
      <div className="row"><button type="button" className="btn primary" onClick={rollAll}><Dices size={14} /> {rolled ? 'Neu würfeln' : 'Attribute würfeln'}</button><span className="muted xs">oder Werte direkt eintragen</span></div>
      <div className="mr-abil-grid">
        {ABILS.map(a => {
          const dice = mr.rolls?.[a];
          const drop = dice ? dice.indexOf(Math.min(...dice)) : -1;
          return (
            <div key={a} className="mr-abil">
              <span className="mr-abil-short">{AB_SHORT[a]}</span>
              <span className="muted xs">{AB_NAME[a]}</span>
              <input type="number" inputMode="numeric" name={a} autoComplete="off" className="num" min={2} max={12} aria-label={AB_NAME[a]} value={mr[a]?.max ?? ''} onChange={e => set(a, Number(e.target.value))} />
              {dice && <span className="mr-dice num" aria-label={`Gewürfelt: ${dice.join(', ')}, der niedrigste zählt nicht`}>{dice.map((x, i) => <span key={i} className={i === drop ? 'drop' : ''}>{x}</span>)}</span>}
            </div>
          );
        })}
      </div>
      {rolled && <div className="row small" style={{ marginTop: 10 }}><span className="muted"><Shuffle size={13} /> Tauschen:</span>
        <button type="button" className="btn tiny" aria-label="Stärke und Geschick tauschen" onClick={() => swap('str', 'dex')}>STÄ ↔ GES</button>
        <button type="button" className="btn tiny" aria-label="Stärke und Willenskraft tauschen" onClick={() => swap('str', 'wil')}>STÄ ↔ WIL</button>
        <button type="button" className="btn tiny" aria-label="Geschick und Willenskraft tauschen" onClick={() => swap('dex', 'wil')}>GES ↔ WIL</button></div>}
    </div>
  );
}

function bgItemLabel(x: any) { return x?.label ?? x?.name ?? ''; }
function StepBackground({ r, mr, setMr }: StepP & { r: MRules }) {
  const pick = (hp: number, pips: number, rolled?: boolean) => {
    const bg = r.backgrounds.find(b => b.hp === hp && b.pips === pips)!;
    setMr({ background: bg.name, hp: { max: hp, cur: hp }, pips, ...(rolled ? { hpRoll: hp, pipsRoll: pips } : {}), inventory: [], extraBackground: undefined });
  };
  const bg = bgOf(r, mr);
  const best = Math.max(...ABILS.map(a => mr[a]?.max ?? 0));
  return (
    <div>
      <h3>TP, Kerne und Hintergrund</h3>
      <p className="muted small" style={{ marginTop: -4 }}>W6 für die Trefferschutzpunkte (TP), W6 für die Kerne. Beide Würfe zusammen ergeben den Hintergrund (Zeile TP, Spalte Kerne). Wählen geht auch.</p>
      <div className="row"><button type="button" className="btn primary" onClick={() => pick(d(6), d(6), true)}><Dices size={14} /> TP und Kerne würfeln</button>
        <span aria-live="polite">{bg && <span className="small"><b>{bg.name}</b> · {mr.hp?.max} TP · {mr.pips} Kerne</span>}</span></div>
      {/* a table of choices, not an interactive grid: each button names its row and column */}
      <div className="mr-bg-grid" role="group" aria-label="Hintergründe nach TP und Kernen">
        <span aria-hidden="true" />{[1, 2, 3, 4, 5, 6].map(p => <span key={p} className="muted xs mr-bg-h" aria-hidden="true">{p} Kern{p > 1 ? 'e' : ''}</span>)}
        {[1, 2, 3, 4, 5, 6].map(hp => [
          <span key={'h' + hp} className="muted xs mr-bg-h" aria-hidden="true">{hp} TP</span>,
          ...[1, 2, 3, 4, 5, 6].map(p => { const b = r.backgrounds.find(x => x.hp === hp && x.pips === p)!; return (
            <button type="button" key={hp + '-' + p} aria-pressed={b.name === mr.background} aria-label={`${b.name}: ${hp} TP, ${p} Kern${p > 1 ? 'e' : ''}`} className={'mr-bg' + (b.name === mr.background ? ' on' : '')} onClick={() => pick(hp, p)} title={`${bgItemLabel(b.a)} · ${bgItemLabel(b.b)}`}>{b.name}</button>
          ); }),
        ])}
      </div>
      {bg && <div className="pick-detail">
        <b>{bg.name}</b>
        <div className="small">Gegenstand A: <BgItem x={bg.a} /> · Gegenstand B: <BgItem x={bg.b} /></div>
        {best > 0 && best <= 9 && <div className="note" style={{ marginTop: 8 }}>Höchstes Attribut {best}: {best <= 7 ? 'beide Gegenstände' : 'Gegenstand A oder B'} eines zweiten Hintergrunds. Im nächsten Schritt würfeln.</div>}
      </div>}
    </div>
  );
}
const BgItem = ({ x }: { x: any }) => (x?.ref ? <Ref id={x.ref}>{bgItemLabel(x)}</Ref> : <span>{bgItemLabel(x)}{x?.type === 'hireling' ? ' (Mietling)' : ''}</span>);

/** starting gear (p. 6): torches, rations, the background's items A and B, one weapon; weak mice get items of a second background */
function startingInventory(r: MRules, mr: MouseData, weaponId?: string, extra?: { name: string; take: ('a' | 'b')[] }) {
  const bg = bgOf(r, mr);
  const gear = (n: string) => r.gear.find(g => g.name === n);
  const list: MItem[] = [];
  const add = (it: MItem, prefer: string[]) => { it.slot = firstFree(r, list, it, prefer); list.push(it); };
  const fromBg = (x: any) => (x && x.type !== 'hireling' ? itemFromGear({ ...x, id: x.ref }) : null);
  const weapon = r.weapons.find(w => w.id === weaponId);
  if (weapon) add(itemFromGear({ ...weapon, type: 'weapon', uses: 3 }), ['main', 'off', 'body1', 'body2']);
  const second = extra && r.backgrounds.find(b => b.name === extra.name);
  const bgItems = [bg?.a, bg?.b, ...(second ? extra!.take.map(k => second[k]) : [])].map(fromBg).filter(Boolean) as MItem[];
  for (const it of bgItems) add(it, it.type === 'weapon' ? ['main', 'off', 'body1', 'body2'] : it.type === 'armour' ? (it.shape === 'wide' ? ['off', 'body1'] : ['body1', 'body2']) : it.type === 'spell' ? ['body1', 'body2', 'off', 'pack1'] : ['pack1', 'pack2', 'pack3', 'pack4', 'pack5', 'pack6', 'body1', 'body2']);
  add(itemFromGear({ ...(gear('Fackeln') ?? { name: 'Fackeln', type: 'light' }) }), ['pack1', 'pack2', 'pack3', 'pack4', 'pack5', 'pack6']);
  add(itemFromGear({ ...(gear('Rationen') ?? { name: 'Rationen', type: 'ration' }) }), ['pack1', 'pack2', 'pack3', 'pack4', 'pack5', 'pack6']);
  const hirelings = [bg?.a, bg?.b, ...(second ? extra!.take.map(k => second[k]) : [])].filter(x => x?.type === 'hireling').map(x => ({ name: x.name }));
  return { inventory: list, hirelings };
}
function StepGear({ r, mr, setMr, level }: StepP & { r: MRules; level: number }) {
  const best = Math.max(...ABILS.map(a => mr[a]?.max ?? 0));
  const extraRule = best > 0 && best <= 9 ? (best <= 7 ? 'both' : 'one') : null;
  const [weapon, setWeapon] = useState<string>((mr as any).weapon ?? r.weapons.find(w => w.name === 'Dolch')?.id ?? '');
  const extra = (mr as any).extra as { name: string; take: ('a' | 'b')[] } | undefined;
  const second = extra && r.backgrounds.find(b => b.name === extra.name);
  const pack = (w = weapon, ex = extra) => { const s = startingInventory(r, mr, w, ex); setMr({ ...s, weapon: w, extra: ex } as any); };
  useEffect(() => { if (mr.background && !(mr.inventory ?? []).length) pack(); }, [mr.background]);
  if (!mr.background) return <div className="note">Zuerst im Schritt «Hintergrund» TP und Kerne würfeln.</div>;
  return (
    <div>
      <h3>Startausrüstung</h3>
      <p className="muted small" style={{ marginTop: -4 }}>Fackeln, Rationen, die beiden Gegenstände des Hintergrunds und eine Waffe nach Wahl. Die meisten Gegenstände belegen einen Platz, große (zweipfotige Waffen, Rüstungen) zwei.</p>
      <div className="row">
        <label className="row small" style={{ gap: 6 }}>Waffe
          <Select value={weapon} aria-label="Waffe nach Wahl" onChange={e => { setWeapon(e.target.value); pack(e.target.value); }}>
            {r.weapons.map(w => <option key={w.id} value={w.id}>{w.name} · {w.cls} · {w.dmg}</option>)}
          </Select></label>
        <button type="button" className="btn small" onClick={() => pack()}><Package size={13} aria-hidden="true" /> Neu packen</button>
      </div>
      {extraRule && <div className="note" style={{ marginTop: 10 }}>
        Höchstes Attribut {best} (≤ {extraRule === 'both' ? 7 : 9}): {extraRule === 'both' ? 'beide Gegenstände' : 'Gegenstand A oder B'} eines zweiten Hintergrunds.{' '}
        <button type="button" className="btn tiny" onClick={() => { const hp = d(6), pips = d(6); const b = r.backgrounds.find(x => x.hp === hp && x.pips === pips)!; pack(weapon, { name: b.name, take: extraRule === 'both' ? ['a', 'b'] : ['a'] }); }}><Dices size={12} /> Zweiten Hintergrund würfeln</button>
        {second && <div className="small" style={{ marginTop: 6 }}><b>{second.name}</b>:{' '}
          {(['a', 'b'] as const).map(k => (
            <label key={k} className="row" style={{ display: 'inline-flex', gap: 4, marginRight: 10 }}>
              <input type={extraRule === 'both' ? 'checkbox' : 'radio'} name="extra" checked={extra!.take.includes(k)} disabled={extraRule === 'both'} onChange={() => pack(weapon, { ...extra!, take: [k] })} /> <BgItem x={second[k]} />
            </label>
          ))}</div>}
      </div>}
      {(mr.hirelings ?? []).length > 0 && <div className="small" style={{ marginTop: 8 }}>Mietling: {mr.hirelings!.map(h => h.name).join(', ')} (kein Inventarplatz)</div>}
      <div className="section-title" style={{ marginTop: 14 }}>Inventar · Karten ziehen oder anklicken (Tastatur: Verschieben-Knopf, dann Platz) und Platz wählen</div>
      <Inventory r={r} mr={mr} setMr={setMr} level={level} />
    </div>
  );
}

function StepDetails({ r, ch, mr, setMr, patch }: StepP & { r: MRules; ch: any; patch: (p: any) => void }) {
  const sign = r.birthsigns.find(b => b.sign === mr.birthsign);
  const d66 = () => d(6) * 10 + d(6);
  const randomName = () => `${r.names[d(r.names.length) - 1]} ${r.matronyms[d(r.matronyms.length) - 1]}`;
  const nameId = useId();
  return (
    <div className="form">
      <h3>Details</h3>
      <p className="muted small" style={{ marginTop: -4 }}>Geburtszeichen, Fell und körperliches Merkmal würfeln oder wählen, dann einen passenden Namen.</p>
      <div className="row"><button type="button" className="btn" onClick={() => setMr({ birthsign: r.birthsigns[d(6) - 1].sign, coat: { color: r.coatColors[d(6) - 1], pattern: r.coatPatterns[d(6) - 1] }, look: (n => r.looks.find(l => l.n === n)?.text)(d66()) })}><Dices size={14} /> Alles würfeln</button></div>
      <div className="field-group"><label htmlFor={nameId}>Name</label>
        <div className="row" style={{ flexWrap: 'nowrap' }}><input id={nameId} name="name" autoComplete="off" value={ch.name ?? ''} onChange={e => patch({ name: e.target.value })} placeholder="z. B. Distel Dorn…" style={{ flex: 1 }} />
          <button type="button" className="btn small" onClick={() => patch({ name: randomName() })}><Dices size={13} aria-hidden="true" /> Geburtsname + Matronym</button></div></div>
      <div className="sb-row">
        <label>Geburtszeichen<Select value={mr.birthsign ?? ''} onChange={e => setMr({ birthsign: e.target.value })}><option value="">–</option>{r.birthsigns.map(b => <option key={b.sign} value={b.sign}>{b.n} · {b.sign} ({b.trait})</option>)}</Select></label>
        <label>Fellfarbe<Select value={mr.coat?.color ?? ''} onChange={e => setMr({ coat: { ...mr.coat, color: e.target.value } })}><option value="">–</option>{r.coatColors.map(c => <option key={c}>{c}</option>)}</Select></label>
        <label>Muster<Select value={mr.coat?.pattern ?? ''} onChange={e => setMr({ coat: { ...mr.coat, pattern: e.target.value } })}><option value="">–</option>{r.coatPatterns.map(c => <option key={c}>{c}</option>)}</Select></label>
      </div>
      {sign && <div className="muted small">Charaktereigenschaft: {sign.trait}</div>}
      <label>Körperliches Merkmal (W66)<Select value={mr.look ?? ''} onChange={e => setMr({ look: e.target.value })}><option value="">–</option>{r.looks.map(l => <option key={l.n} value={l.text}>{l.n} · {l.text}</option>)}</Select></label>
    </div>
  );
}

// ================= inventory (p. 8) =================
const TYPE_LABEL: Record<string, string> = { weapon: 'Waffe', armour: 'Rüstung', ammo: 'Geschosse', light: 'Licht', ration: 'Verpflegung', purse: 'Kernbeutel', spell: 'Zauber', gear: 'Ausrüstung', condition: 'Zustand', treasure: 'Schatz' };
/** the inventory grid: paws, body, pack 1–6; cards span two slots when tall or wide. Drag a card, or click it and then a free slot. */
export function Inventory({ r, mr, setMr, level, readOnly, onCast }: { r: MRules; mr: MouseData; setMr: (p: Partial<MouseData>) => void; level: number; readOnly?: boolean; onCast?: (it: MItem) => void }) {
  const { toast } = useApp();
  const inv = mr.inventory ?? [];
  const [sel, setSel] = useState<string | null>(null);
  // after a keyboard move, focus goes back to the moved card's «Verschieben» button
  const [refocus, setRefocus] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { encumbered, loose, overGrit } = encumbrance(r, inv, level);
  const grit = gritOf(r, level);
  const covered = new Set(inv.flatMap(i => covers(r, i)));
  // undo needs the inventory as it is when «Rückgängig» is clicked, not as it was when the card was removed
  const latest = useRef({ inv, setMr }); latest.current = { inv, setMr };
  const setInv = (next: MItem[]) => setMr({ inventory: next });
  const selItem = sel ? inv.find(i => i.uid === sel) : undefined;
  const move = (id: string, slot: string | null, viaKeyboard = false) => {
    const it = inv.find(i => i.uid === id); if (!it) return;
    if (slot && slot !== 'grit' && !fits(r, inv, it, slot)) return;
    if (slot === 'grit' && (it.type !== 'condition' || inv.filter(i => i.slot === 'grit').length >= grit)) return;
    setInv(inv.map(i => (i.uid === id ? { ...i, slot } : i))); setSel(null);
    if (viaKeyboard) setRefocus(id);
  };
  const remove = (it: MItem) => {
    setInv(inv.filter(i => i.uid !== it.uid));
    if (sel === it.uid) setSel(null);
    toast({ text: `«${it.label ?? it.name}» entfernt`, undo: () => { const { inv: now, setMr: set } = latest.current; if (!now.some(i => i.uid === it.uid)) set({ inventory: [...now, it] }); } });
  };
  const upd = (id: string, p: Partial<MItem>) => setInv(inv.map(i => (i.uid === id ? { ...i, ...p } : i)));
  const drop = (slot: string | null) => (e: React.DragEvent) => { e.preventDefault(); const id = e.dataTransfer.getData('text/mr-item'); if (id) move(id, slot); };
  const gritTarget = !!selItem && selItem.type === 'condition' && inv.filter(i => i.slot === 'grit').length < grit;
  const cell = (s: { id: string; label: string; r: number; c: number }) => {
    const target = !readOnly && !!selItem && fits(r, inv, selItem, s.id);
    const cls = 'mr-slot' + (s.c >= 2 ? ' pack' : '') + (target ? ' target' : '');
    const style = { gridRow: s.r + 2, gridColumn: s.c + 1 };
    // a free slot is a real button while a card is selected and fits there (keyboard: Tab to it, Enter)
    return target
      ? <button type="button" key={s.id} className={cls} style={style} onDragOver={e => e.preventDefault()} onDrop={drop(s.id)} onClick={e => move(sel!, s.id, e.detail === 0)} aria-label={`${selItem!.label ?? selItem!.name} nach ${s.label} legen`}><span aria-hidden="true">{s.label}</span></button>
      : <div key={s.id} className={cls} style={style} onDragOver={e => !readOnly && e.preventDefault()} onDrop={drop(s.id)}><span>{s.label}</span></div>;
  };
  const card = (it: MItem, style?: React.CSSProperties) => (
    <ItemCard key={it.uid} r={r} it={it} inv={inv} style={style} selected={sel === it.uid} readOnly={readOnly} focusMove={refocus === it.uid} onFocused={() => setRefocus(null)}
      onSelect={() => setSel(sel === it.uid ? null : it.uid)} onUse={used => upd(it.uid, { used })} onRemove={() => remove(it)}
      onCast={onCast && it.type === 'spell' ? () => onCast(it) : undefined} />
  );
  const zoneBtn = (slot: string | null, label: string) => <button type="button" className="btn tiny mr-zone-drop" onClick={e => { e.stopPropagation(); move(sel!, slot, e.detail === 0); }}>{selItem!.label ?? selItem!.name} {label}</button>;
  return (
    <div className="mr-inv" onKeyDown={e => { if (e.key === 'Escape' && sel) { e.stopPropagation(); const id = sel; setSel(null); setRefocus(id); } }}>
      <span className="sr-only" aria-live="polite">{selItem ? `«${selItem.label ?? selItem.name}» ausgewählt. Mit Tab einen freien Platz wählen und Enter drücken; Escape bricht ab.` : ''}</span>
      <div className="mr-grid">
        <span className="mr-col-h" style={{ gridColumn: 1 }}>Pfoten</span><span className="mr-col-h" style={{ gridColumn: 2 }}>Körper</span><span className="mr-col-h" style={{ gridColumn: '3 / 6' }}>Rucksack</span>
        {r.slots.filter(s => !covered.has(s.id)).map(cell)}
        {inv.filter(i => i.slot && i.slot !== 'grit').map(it => {
          const s = r.slots.find(x => x.id === it.slot)!;
          return card(it, { gridRow: `${s.r + 2} / span ${it.shape === 'tall' ? 2 : 1}`, gridColumn: `${s.c + 1} / span ${it.shape === 'wide' ? 2 : 1}` });
        })}
      </div>
      <div className="mr-inv-side">
        <div className={'mr-zone' + (gritTarget ? ' target' : '')} onDragOver={e => !readOnly && e.preventDefault()} onDrop={drop('grit')} onClick={() => gritTarget && move(sel!, 'grit')}>
          <div className="mr-zone-h">Mumm {grit > 0 ? `· ${inv.filter(i => i.slot === 'grit').length}/${grit}` : '· ab Stufe 2'}</div>
          {gritTarget && zoneBtn('grit', 'zum Mumm legen')}
          {inv.filter(i => i.slot === 'grit').map(it => card(it))}
          {grit > 0 && inv.filter(i => i.slot === 'grit').length === 0 && <span className="muted xs">Zustände hierher legen: belegen dann keinen Platz.</span>}
          {overGrit > 0 && <span className="xs" style={{ color: 'var(--danger)' }}>{overGrit} zu viel</span>}
        </div>
        <div className={'mr-zone' + (sel ? ' target' : '')} onDragOver={e => !readOnly && e.preventDefault()} onDrop={drop(null)} onClick={() => sel && move(sel, null)}>
          <div className="mr-zone-h">Ohne Platz {loose.length > 0 && `· ${loose.length}`}</div>
          {selItem && !readOnly && zoneBtn(null, 'ohne Platz ablegen')}
          {loose.map(it => card(it))}
          {loose.length === 0 && <span className="muted xs">Was hier liegt, macht die Maus belastet.</span>}
        </div>
        {encumbered && <div className="note mr-enc"><b>Belastet:</b> kann nicht rennen, alle Proben mit Nachteil.</div>}
        {!readOnly && (adding ? <AddItem r={r} onAdd={it => { it.slot = firstFree(r, inv, it, it.type === 'condition' ? ['pack1', 'pack2', 'pack3', 'pack4', 'pack5', 'pack6', 'body1', 'body2', 'off', 'main'] : undefined); setInv([...inv, it]); setAdding(false); }} onClose={() => setAdding(false)} />
          : <button type="button" className="btn small ghost" onClick={() => setAdding(true)}><Plus size={13} aria-hidden="true" /> Gegenstand oder Zustand</button>)}
      </div>
    </div>
  );
}
function ItemCard({ r, it, inv, style, selected, readOnly, focusMove, onFocused, onSelect, onUse, onRemove, onCast }: { r: MRules; it: MItem; inv: MItem[]; style?: React.CSSProperties; selected: boolean; readOnly?: boolean; focusMove?: boolean; onFocused?: () => void; onSelect: () => void; onUse: (used: number) => void; onRemove: () => void; onCast?: () => void }) {
  const cond = it.type === 'condition' ? r.conditions.find(c => c.id === it.cond) : undefined;
  const spent = it.uses > 0 && it.used >= it.uses;
  const die = it.type === 'weapon' && (it.slot === 'main' || it.slot === 'off') ? weaponDie(inv, it) : it.dmg;
  const name = it.label ?? it.name;
  const moveBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focusMove) { moveBtn.current?.focus(); onFocused?.(); } }, [focusMove]);
  return (
    <div className={'mr-card-ui t-' + it.type + (it.shape !== 'one' ? ' ' + it.shape : '') + (selected ? ' sel' : '') + (spent ? ' spent' : '')} style={style}
      draggable={!readOnly} onDragStart={e => { e.dataTransfer.setData('text/mr-item', it.uid); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={e => { e.stopPropagation(); if (!readOnly) onSelect(); }}>
      <div className="mr-card-top">
        <b className="ellipsis" title={name}>{it.ref ? <Ref id={it.ref}>{name}</Ref> : name}</b>
        {/* keyboard alternative to drag and drop: select the card, then pick a highlighted slot */}
        {!readOnly && <button type="button" ref={moveBtn} className="x mr-move" aria-pressed={selected} aria-label={selected ? `Verschieben von ${name} abbrechen` : `${name} verschieben`} title="Verschieben: danach einen freien Platz wählen" onClick={e => { e.stopPropagation(); onSelect(); }}><Move size={10} aria-hidden="true" /></button>}
        {!readOnly && <button type="button" className="x" aria-label={`${name} entfernen`} onClick={e => { e.stopPropagation(); onRemove(); }}><X size={10} aria-hidden="true" /></button>}
      </div>
      {cond ? <div className="mr-cond-txt">{cond.effect && <span>{cond.effect}</span>}<span className="muted">Erholung: {cond.recovery}</span></div> : <>
        <div className="mr-card-row">
          {it.uses > 0 && <span className="mr-uses" role="group" aria-label={`Anwendungen von ${name}`}>{Array.from({ length: it.uses }, (_, i) => (
            <button key={i} type="button" disabled={readOnly} aria-pressed={i < it.used} className={i < it.used ? 'on' : ''} aria-label={`Anwendung ${i + 1} von ${name}`} onClick={e => { e.stopPropagation(); onUse(i < it.used ? i : i + 1); }} />
          ))}</span>}
          {die && <span className="mr-die" title={it.dmg !== die ? `${it.dmg}: ${die === it.dmg?.split('/')[1] ? 'beidpfotig' : 'einpfotig'}` : undefined}>{die}</span>}
          {it.armour ? <span className="mr-die">{unit(it.armour, 'VTD')}</span> : null}
        </div>
        <div className="mr-card-foot muted">{it.cls ?? TYPE_LABEL[it.type]}{spent && ' · aufgebraucht'}{onCast && !spent && <button type="button" className="btn tiny" onClick={e => { e.stopPropagation(); onCast(); }}><Sparkles size={11} aria-hidden="true" /> Wirken</button>}</div>
      </>}
    </div>
  );
}
type AddOpt = { key: string; label: string; sub: string; make: () => MItem; icon?: boolean };
function AddItem({ r, onAdd, onClose }: { r: MRules; onAdd: (it: MItem) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const listId = useId();
  const n = q.trim().toLowerCase();
  const gear = n ? r.gear.filter(g => g.name.toLowerCase().includes(n)).slice(0, 6) : [];
  const spells = n ? r.spells.filter(s => s.name.toLowerCase().includes(n)).slice(0, 3) : [];
  const conds = r.conditions.filter(c => !n || c.name.toLowerCase().includes(n));
  const opts: AddOpt[] = [
    ...gear.map(g => ({ key: g.id, label: g.name, sub: [TYPE_LABEL[g.type], g.dmg, g.price !== undefined && `${g.price} Kerne`].filter(Boolean).join(' · '), make: () => itemFromGear(g) })),
    ...spells.map(s => ({ key: s.id, label: '★ ' + s.name, sub: 'Zauber', make: () => itemFromGear({ id: s.id, name: '★ ' + s.name, type: 'spell' }) })),
    ...conds.map(c => ({ key: c.id, label: c.name, sub: `Zustand · ${c.recovery}`, make: (): MItem => ({ uid: uid(), name: c.name, cond: c.id, type: 'condition', slot: null, shape: 'one', uses: 0, used: 0 }) })),
    ...(n ? [{ key: '__free', label: `«${q.trim()}» als eigene Karte`, sub: '', make: () => itemFromGear({ name: q.trim() }), icon: true }] : []),
  ];
  const pick = (o: AddOpt) => onAdd(o.make());
  const { active, onKeyDown } = useListNav(opts, pick, {
    onEnter: () => { if (q.trim()) onAdd(itemFromGear(gear[0] && gear[0].name.toLowerCase() === n ? gear[0] : { name: q.trim() })); },
    onEscape: onClose,
  });
  return (
    <div className="loot-pop mr-add">
      <div className="search-field small"><input autoFocus type="search" name="item" autoComplete="off" value={q} aria-label="Gegenstand suchen" placeholder="Gegenstand, Zauber oder frei, z. B. Seil…" onChange={e => setQ(e.target.value)}
        role="combobox" aria-expanded={opts.length > 0} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onKeyDown={onKeyDown} /></div>
      <ul className="dropdown" style={{ position: 'static' }} role="listbox" id={listId} aria-label="Vorschläge">
        {opts.map((o, i) => (
          <li key={o.key} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onMouseDown={e => { e.preventDefault(); pick(o); }}>
            {o.icon ? <><Plus size={13} aria-hidden="true" /> {o.label}</> : <><b>{o.label}</b><span className="muted xs">{o.sub}</span></>}
          </li>
        ))}
      </ul>
      <button type="button" className="btn tiny ghost" onClick={onClose}>Schliessen</button>
    </div>
  );
}

// ================= sheet =================
export function MausSheet() {
  const { id = '' } = useParams();
  const r = useMausRules();
  const ctx = useApp();
  const nav = useNavigate();
  const [ch, patch] = useCharacter(decodeURIComponent(id));
  const [lvlUp, setLvlUp] = useState<string[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => { if (ch) ctx.setContext(`Mausritter-Charakterbogen «${ch.name}» (${ch.id})`); }, [ch?.name]);
  if (r === null) return <div className="page"><div className="note">Mausritter-Daten fehlen. <code>npm run import:mausritter</code> ausführen.</div></div>;
  if (!r || !ch) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const edit = ch.access === 'edit';
  const mr: MouseData = ch.mr ?? {};
  const setMr = (p: Partial<MouseData>) => patch({ mr: { ...mr, ...p } });
  const level = ch.level ?? 1;
  const xp = ch.xp ?? 0;
  const cur = xpFor(r, level), next = xpFor(r, level + 1);
  const pct = Math.max(0, Math.min(100, ((xp - cur) / (next - cur)) * 100));
  const c = ctx.campaigns.find(x => x.id === ch.campaignId);
  const doRest = (kind: 'short' | 'long' | 'full') => { const res = rest(r, mr, kind); setMr(res.mr); setNote(`${kind === 'short' ? 'Kurze Rast' : kind === 'long' ? 'Lange Rast' : 'Komplette Rast'}: ${res.note}`); };
  const doLevelUp = () => { const res = levelUp(r, mr, level + 1); patch({ level: level + 1, mr: res.mr }); setLvlUp(res.log); };
  return (
    <div className="page wide sheet-page" style={{ maxWidth: 1320 }}>
      <div className="cs-head">
        <Portrait ch={ch} size={76} />
        <div className="cs-id">
          <h1>{ch.name || 'Unbenannte Maus'}</h1>
          <div className="muted">{[mr.background, mr.birthsign && `${mr.birthsign} (${r.birthsigns.find(b => b.sign === mr.birthsign)?.trait ?? ''})`, [mr.coat?.color, mr.coat?.pattern].filter(Boolean).join(', '), mr.look].filter(Boolean).join(' · ')}</div>
          <div className="muted xs">{systemLabel(ch.system)} · {c ? <>spielt in <Link to="/studio/party" onClick={() => ctx.setCampaignId(c.id)}>{c.name}</Link></> : ch.campaignName ?? 'Keiner Kampagne zugewiesen'} · {ch.npcId ? 'NSC' : ch.owner ? `Spieler: ${ctx.userName(ch.owner)}` : 'Gehört der Kampagne'}</div>
          <div className="cs-xp">
            <span className="xs">Stufe {level}</span>
            <div className="cs-xp-bar" title={`${fmtNum(xp, ctx.lang)} EP`} role="progressbar" aria-label="Erfahrung bis zur nächsten Stufe" aria-valuemin={cur} aria-valuemax={next} aria-valuenow={Math.min(next, Math.max(cur, xp))} aria-valuetext={`${fmtNum(xp, ctx.lang)} von ${fmtNum(next, ctx.lang)} EP`}><span style={{ width: pct + '%' }} /></div>
            <span className="xs">Stufe {level + 1}</span>
            <label className="xs muted">EP <input type="number" inputMode="numeric" name="xp" autoComplete="off" className="num" min={0} value={xp} disabled={!edit} onChange={e => patch({ xp: Number(e.target.value) })} /> <span className="num">/ {fmtNum(next, ctx.lang)}</span></label>
            {xp >= next && edit && <button type="button" className="btn tiny primary" onClick={doLevelUp}>Aufstieg möglich</button>}
          </div>
        </div>
        <span className="grow" />
        <div className="cs-actions">
          {edit && <>
            <button type="button" className="btn" onClick={() => doRest('short')} title="1 Zug: W6+1 TP"><Coffee size={14} aria-hidden="true" /> Kurze Rast</button>
            <button type="button" className="btn" onClick={() => doRest('long')} title="1 Wache: alle TP, oder W6 auf ein Attribut"><Moon size={14} aria-hidden="true" /> Lange Rast</button>
            <button type="button" className="btn" onClick={() => doRest('full')} title="1 Woche in Sicherheit: alle Attribute"><Sun size={14} aria-hidden="true" /> Komplette Rast</button>
          </>}
          {edit && <div className="row" style={{ gap: 6 }}>
            <Select value={ch.status} aria-label="Status" onChange={e => patch({ status: e.target.value })}>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            <Link className="btn" to={`/studio/characters/${encodeURIComponent(ch.id)}/build`}><Pencil size={14} aria-hidden="true" /> Erstellung</Link>
            <button type="button" className="btn primary" onClick={doLevelUp}><ChevronUp size={14} aria-hidden="true" /> Stufenaufstieg</button>
            <button type="button" className="icon-btn" aria-label={`${ch.name || 'Maus'} löschen`} onClick={() => removeWithUndo(ctx, ch.name || 'Maus', () => api(`/api/characters?id=${encodeURIComponent(ch.id)}`, { method: 'DELETE' }), x => api('/api/characters/restore', { json: x })).then(() => nav('/studio/characters'))}><Trash2 size={15} /></button>
          </div>}
        </div>
      </div>
      {ch.status === 'dead' && <div className="note"><Skull size={13} /> Diese Maus ist tot. Würfle eine neue aus; die Spielleitung bringt sie schnell ins Spiel.</div>}
      <div aria-live="polite">
        {note && <div className="note ok row"><span className="grow">{note}</span><button type="button" className="icon-btn sm" aria-label="Hinweis schliessen" onClick={() => setNote(null)}><X size={12} aria-hidden="true" /></button></div>}
        {lvlUp && <div className="note ok"><b>Stufe {level}</b> · {lvlUp.join(' · ')}{gritOf(r, level) > 0 && ` · Mumm ${gritOf(r, level)}`} <button type="button" className="btn tiny ghost" onClick={() => setLvlUp(null)}>OK</button></div>}
      </div>
      {mausMissing(ch).length > 0 && edit && <div className="note">Noch offen: {mausMissing(ch).join(', ')}. <Link to={`/studio/characters/${encodeURIComponent(ch.id)}/build`}>Im Erstellungs-Ablauf ergänzen</Link></div>}
      <MausSheetBody r={r} ch={ch} patch={edit ? patch : () => {}} readOnly={!edit} />
    </div>
  );
}

/** the sheet itself: attributes like the hireling sheet (max/current), saves, damage, pips, grit, inventory, details */
export function MausSheetBody({ r, ch, patch, readOnly }: { r: MRules; ch: any; patch: (p: any) => void; readOnly?: boolean }) {
  const mr: MouseData = ch.mr ?? {};
  const setMr = (p: Partial<MouseData>) => patch({ mr: { ...mr, ...p } });
  const level = ch.level ?? 1;
  const inv = mr.inventory ?? [];
  const [amount, setAmount] = useState('');
  const [useArmour, setUseArmour] = useState(true);
  // each entry has its own id so the live region announces only the new line
  const [log, setLog] = useState<{ id: number; text: string }[]>([]);
  const [casting, setCasting] = useState<MItem | null>(null);
  const say = (t: string) => setLog(l => [{ id: (l[0]?.id ?? 0) + 1, text: t }, ...l].slice(0, 6));
  const armour = armourOf(inv);
  const { encumbered } = encumbrance(r, inv, level);
  const has = (cond: string) => inv.some(i => i.type === 'condition' && i.cond === cond && i.slot !== 'grit');
  const disFor = (a: Ability) => encumbered || ((a === 'str' || a === 'dex') && has('verletzt')) || (a === 'wil' && has('entkraftet'));
  const probe = (a: Ability, mode: 'normal' | 'adv' | 'dis') => {
    const v = statOf(mr, a).cur;
    const m = mode === 'normal' && disFor(a) ? 'dis' : mode;
    const s = save(v, m);
    say(`${AB_SHORT[a]}-Probe${m === 'dis' ? ' (Nachteil)' : m === 'adv' ? ' (Vorteil)' : ''}: ${s.dice.join(' / ')} → ${s.roll} ${s.ok ? '≤' : '>'} ${v}: ${s.ok ? 'gelungen' : 'misslungen'}`);
  };
  const damage = () => {
    const n = Number(amount); if (!(n > 0)) return;
    const res = applyDamage(mr, n, useArmour ? armour : 0);
    let next = res.mr;
    const parts = [`${n} Schaden${useArmour && armour ? ` − ${armour} Rüstung` : ''} = ${res.dmg}`];
    if (res.toStr) parts.push(`${res.toStr} auf STÄ`);
    if (res.dead) { parts.push('STÄ 0: tot'); patch({ mr: next, status: 'dead' }); say(parts.join(' · ')); setAmount(''); return; }
    if (res.save) parts.push(`STÄ-Probe ${res.save.roll} ${res.save.ok ? '≤' : '>'} ${next.str!.cur}: ${res.save.ok ? 'kämpft weiter' : 'kritischer Schaden → Verletzt, kampfunfähig'}`);
    if (res.critical) next = { ...addCondition(r, next, 'verletzt'), incapacitated: true };
    setMr(next); say(parts.join(' · ')); setAmount('');
  };
  const heal = () => { const n = Number(amount); if (!(n > 0)) return; const hp = statOf(mr, 'hp'); setMr({ hp: { ...hp, cur: Math.min(hp.max, hp.cur + n) } }); say(`+${n} TP`); setAmount(''); };
  const weapons = inv.filter(i => i.type === 'weapon' && (i.slot === 'main' || i.slot === 'off'));
  const bg = bgOf(r, mr);
  const setStat = (k: Ability | 'hp', p: Partial<{ max: number; cur: number }>) => setMr({ [k]: { ...statOf(mr, k), ...p } } as any);
  return (
    <div className="mr-sheet">
      <div className="mr-sheet-left">
        <section className="panel mr-stats-panel">
          <div className="mr-stat-h"><span /><span className="muted xs">Maximal</span><span className="muted xs">Aktuell</span><span /></div>
          {([...ABILS, 'hp'] as const).map(k => {
            const s = statOf(mr, k);
            return (
              <div key={k} className={'mr-stat-row' + (k === 'hp' ? ' hp' : '') + (s.cur < s.max ? ' hurt' : '')}>
                <b title={k === 'hp' ? 'Trefferschutzpunkte' : AB_NAME[k]}>{k === 'hp' ? 'TP' : AB_SHORT[k]}</b>
                {readOnly ? <span className="num">{s.max}</span> : <input type="number" inputMode="numeric" name={k + '-max'} autoComplete="off" className="num" min={0} aria-label={`${k === 'hp' ? 'Trefferschutzpunkte' : AB_NAME[k]} maximal`} value={s.max} onChange={e => setStat(k, { max: Number(e.target.value) })} />}
                {readOnly ? <span className="cur num">{s.cur}</span> : <input className="cur num" type="number" inputMode="numeric" name={k + '-cur'} autoComplete="off" min={0} aria-label={`${k === 'hp' ? 'Trefferschutzpunkte' : AB_NAME[k]} aktuell`} value={s.cur} onChange={e => setStat(k, { cur: Math.min(s.max, Number(e.target.value)) })} />}
                {k !== 'hp' && !readOnly ? <span className="mr-probe">
                  <button type="button" className="btn tiny" title={`W20 ≤ ${s.cur}${disFor(k) ? ', mit Nachteil' : ''}`} aria-label={`${AB_NAME[k]}-Probe${disFor(k) ? ' mit Nachteil' : ''}`} onClick={() => probe(k, 'normal')}><Dices size={11} aria-hidden="true" /> Probe</button>
                  <button type="button" className="btn tiny ghost" title="Vorteil: 2W20, das niedrigere zählt" aria-label={`${AB_NAME[k]}-Probe mit Vorteil`} onClick={() => probe(k, 'adv')}>V</button>
                  <button type="button" className="btn tiny ghost" title="Nachteil: 2W20, das höhere zählt" aria-label={`${AB_NAME[k]}-Probe mit Nachteil`} onClick={() => probe(k, 'dis')}>N</button>
                </span> : <span />}
              </div>
            );
          })}
          {!readOnly && <div className="mr-dmg">
            <input type="number" inputMode="numeric" name="amount" autoComplete="off" className="num" min={0} value={amount} aria-label="Betrag für Schaden oder Heilung" placeholder="z. B. 3…" onChange={e => setAmount(e.target.value)} onKeyDown={e => e.key === 'Enter' && damage()} />
            <button type="button" className="btn tiny danger" disabled={!(Number(amount) > 0)} onClick={damage}>Schaden</button>
            <button type="button" className="btn tiny ok" disabled={!(Number(amount) > 0)} aria-label="TP heilen" onClick={heal}><Heart size={11} aria-hidden="true" /> Heilen</button>
            <label className="xs muted row" style={{ gap: 4 }}><input type="checkbox" checked={useArmour} onChange={e => setUseArmour(e.target.checked)} /> Rüstung {armour}</label>
          </div>}
          <div className="muted xs">Schaden geht zuerst auf die TP, der Rest auf STÄ mit STÄ-Probe; misslingt sie: kritischer Schaden. STÄ 0 tot, GES 0 bewegungsunfähig, WIL 0 bewusstlos.</div>
          {mr.incapacitated && <div className="note mr-enc"><b>Kampfunfähig</b> bis versorgt und nach einer kurzen Rast. 6 Erkundungszüge unversorgt: tot. {!readOnly && <button type="button" className="btn tiny" onClick={() => setMr({ incapacitated: false })}>Versorgt</button>}</div>}
          <ul className="mr-log" aria-live="polite" aria-relevant="additions" aria-label="Würfelprotokoll" hidden={!log.length}>{log.map((l, i) => <li key={l.id} className={i ? 'muted' : ''}>{l.text}</li>)}</ul>
        </section>
        <section className="panel mr-box-row">
          <div><span className="cs-label" aria-hidden="true">Kerne</span>{readOnly ? <b className="num">{mr.pips ?? 0}</b> : <input type="number" inputMode="numeric" name="pips" autoComplete="off" className="num" min={0} value={mr.pips ?? 0} aria-label="Kerne" onChange={e => setMr({ pips: Number(e.target.value) })} />}<span className="muted xs">{(mr.pips ?? 0) > 250 ? 'ab 250: Kernbeutel nötig' : 'in der Hosentasche'}</span></div>
          <div><span className="cs-label">Rüstung</span><b className="num">{armour}</b></div>
          <div><span className="cs-label">Mumm</span><b className="num">{gritOf(r, level)}</b></div>
          <div><span className="cs-label">Trefferwürfel</span><b className="num">{rowFor(r, level).hd}W6</b></div>
        </section>
        <section className="panel">
          <span className="cs-label" style={{ textAlign: 'left' }}>Angriffe · treffen immer, Schaden minus Rüstung</span>
          {weapons.length === 0 && <div className="muted small">Keine Waffe in den Pfoten. Improvisiert: W6.</div>}
          {weapons.map(w => { const die = weaponDie(inv, w); return (
            <div key={w.uid} className="row small mr-attack"><b className="grow">{w.label ?? w.name}</b><span className="mr-die">{die}</span>
              <button type="button" className="btn tiny" aria-label={`Schaden von ${w.label ?? w.name} würfeln`} onClick={() => { const n = d(Number(die.replace(/\D/g, '')) || 6); say(`${w.name}: ${die} = ${n} Schaden`); }}><Swords size={11} aria-hidden="true" /> Würfeln</button></div>
          ); })}
          <div className="row small mr-attack"><span className="grow muted">Beeinträchtigt / verstärkt</span>
            <button type="button" className="btn tiny ghost" aria-label="Beeinträchtigt: W4 würfeln" onClick={() => say(`Beeinträchtigt: W4 = ${d(4)}`)}>W4</button>
            <button type="button" className="btn tiny ghost" aria-label="Verstärkt: W12 würfeln" onClick={() => say(`Verstärkt: W12 = ${d(12)}`)}>W12</button></div>
        </section>
      </div>
      <div className="mr-sheet-main">
        <section className="panel">
          <div className="row"><b>Inventar</b><span className="muted xs">10 Plätze · Körper ↔ Pfote ist eine freie Aktion, aus dem Rucksack holen kostet im Kampf eine Aktion</span></div>
          <Inventory r={r} mr={mr} setMr={setMr} level={level} readOnly={readOnly} onCast={readOnly ? undefined : setCasting} />
        </section>
        <section className="panel mr-details">
          <div><span className="cs-label">Hintergrund</span>{mr.background ?? '–'}{bg && <span className="muted xs"> · {bg.hp} TP / {bg.pips} Kerne gewürfelt</span>}</div>
          <div><span className="cs-label">Geburtszeichen</span>{mr.birthsign ? `${mr.birthsign} · ${r.birthsigns.find(b => b.sign === mr.birthsign)?.trait}` : '–'}</div>
          <div><span className="cs-label">Fell</span>{[mr.coat?.color, mr.coat?.pattern].filter(Boolean).join(', ') || '–'}</div>
          <div><span className="cs-label">Merkmal</span>{mr.look ?? '–'}</div>
          {(mr.hirelings ?? []).length > 0 && <div><span className="cs-label">Mietlinge</span>{mr.hirelings!.map(h => h.name).join(', ')}</div>}
        </section>
        <section className="panel">
          <span className="cs-label" style={{ textAlign: 'left' }} aria-hidden={!readOnly}>Notizen</span>
          {readOnly ? (ch.notes?.trim() ? <Rich html={md(ch.notes)} /> : <div className="muted small">–</div>) : <MdEditor compact rows={4} label="Notizen" value={ch.notes ?? ''} onChange={v => patch({ notes: v })} />}
        </section>
      </div>
      {casting && <CastSpell r={r} mr={mr} it={casting} onDone={(next, line) => { if (next) setMr(next); if (line) say(line); setCasting(null); }} />}
    </div>
  );
}

function CastSpell({ r, mr, it, onDone }: { r: MRules; mr: MouseData; it: MItem; onDone: (mr?: MouseData, line?: string) => void }) {
  const free = it.uses - it.used;
  const [power, setPower] = useState(Math.min(1, free));
  const [res, setRes] = useState<(Omit<ReturnType<typeof cast>, 'mr'> & { mr: MouseData }) | null>(null);
  const sp = r.spells.find(s => s.id === it.ref) ?? r.spells.find(s => it.name.includes(s.name));
  const inPaw = it.slot === 'main' || it.slot === 'off';
  const go = () => {
    const out = cast(mr, it, power);
    let next: MouseData = out.mr;
    if (out.save && !out.save.ok) next = addCondition(r, next, 'entkraftet');
    setRes({ ...out, mr: next });
  };
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useDialog(box, () => onDone());
  const line = res && `${it.name} mit Macht ${power}: ${res.dice.join(', ')} = ${res.sum}, ${res.marks} Anwendung(en) markiert${res.sixes ? `; Patzer: ${res.wilDmg} WIL-Schaden, WIL-Probe ${res.save!.roll}: ${res.save!.ok ? 'gelungen' : 'misslungen → Entkräftet'}` : ''}`;
  return (
    <div className="modal-bg" onMouseDown={() => onDone()}>
      <div className="modal" ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} style={{ width: 'min(520px, 94vw)' }} onMouseDown={e => e.stopPropagation()}>
        <h3 id={titleId} style={{ margin: 0 }}>{it.name} wirken</h3>
        {!inPaw && <div className="note">Die Tafel muss in den Pfoten gehalten werden. Erst in die Haupt- oder Nebenpfote legen.</div>}
        {sp && <p className="small">{res ? fillSpell(sp.effect, power, res.sum) : sp.effect}</p>}
        {!res ? <>
          <label className="row small">Macht (höchstens {free} freie Anwendungen)
            <input type="number" inputMode="numeric" name="power" autoComplete="off" className="num" min={1} max={free} value={power} onChange={e => setPower(Math.max(1, Math.min(free, Number(e.target.value))))} style={{ width: 64 }} /></label>
          <p className="muted xs">Macht × W6. Jede 4–6 markiert eine Anwendung. Jede 6: W6 WIL-Schaden, danach WIL-Probe, sonst Entkräftet.</p>
          <div className="row step-foot"><span className="grow" /><button type="button" className="btn ghost" onClick={() => onDone()}>Abbrechen</button><button type="button" className="btn primary" disabled={!free || !inPaw} onClick={go}><Dices size={14} aria-hidden="true" /> {power}W6 würfeln</button></div>
        </> : <>
          <div aria-live="polite">
          <div className="mr-dice big num" aria-label={`Gewürfelt: ${res.dice.join(', ')}`}>{res.dice.map((x, i) => <span key={i} className={x === 6 ? 'six' : x >= 4 ? 'mark' : ''}>{x}</span>)}</div>
          <p className="small"><b>[WÜRFEL] = {power}, [SUMME] = {res.sum}</b> · {res.marks} Anwendung(en) markiert{res.sixes > 0 && <> · <span style={{ color: 'var(--danger)' }}>Patzer: {res.wilDmg} WIL-Schaden, WIL-Probe {res.save!.roll} {res.save!.ok ? 'gelungen' : 'misslungen → Entkräftet'}</span></>}</p>
          </div>
          {sp && <p className="muted xs">Aufladen: {sp.recharge}</p>}
          <div className="row step-foot"><span className="grow" /><button type="button" className="btn primary" autoFocus onClick={() => onDone(res.mr, line!)}><Check size={14} aria-hidden="true" /> Übernehmen</button></div>
        </>}
      </div>
    </div>
  );
}
