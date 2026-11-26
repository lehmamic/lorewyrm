// Mausritter encounters: the difficulty rule of thumb and the round tracker (rulebook p. 10, 21).
// Initiative: against unaware enemies the party acts first; otherwise each mouse makes a DEX save to act before the enemies.
import { useState } from 'react';
import { Dices, Flag, Minus, Plus, ShieldAlert, SkipForward, Swords, X } from 'lucide-react';
import { api, confirmAction, plural, useApi, useApp, useT, withUndo } from '../../lib';
import { Ref } from '../../components/Rich';
import { Select } from '../../components/Select';
import { addCondition, applyDamage, armourOf, d, rest, save, useMausRules, weaponDie, type MouseData } from './rules';

const RCOL: Record<string, string> = { none: 'var(--muted)', trivial: 'var(--muted)', low: 'var(--success)', moderate: 'var(--warning)', high: 'var(--npc)', over: 'var(--danger)' };
const LABEL: Record<string, string> = { none: '–', trivial: 'Trivial', low: 'Leicht', moderate: 'Mittel', high: 'Schwer', over: 'Tödlich' };
export const mausRatingTip = (df: any) => `${LABEL[df?.rating ?? 'none']} · Bedrohung ${df?.threat ?? 0}`;

/** the rule of thumb: rounds the party needs against rounds the enemies need, with notes on warband size, armour and morale */
export function MausDifficulty({ diff, chosen }: { diff: any; chosen: any[] }) {
  const r = useMausRules();
  const [reaction, setReaction] = useState<string | null>(null);
  const t = Math.min(diff?.threat ?? 0, 2);
  const marks: [number, string][] = [[0.5, 'Leicht'], [1, 'Mittel'], [1.5, 'Schwer']];
  const rollReaction = () => {
    const a = d(6), b = d(6), s = a + b;
    const row = r?.reaction.find(x => { const [lo, hi] = x.roll.split(/[–-]/).map(Number); return s >= lo && s <= (hi || lo); });
    setReaction(`2W6 = ${a}+${b} = ${s}: ${row?.label ?? ''}${row?.q ? ` · ${row.q}` : ''}`);
  };
  return (
    <div className="diff">
      <div className="diff-bar">
        <div className="diff-fill" style={{ width: '100%', transform: `scaleX(${Math.min(1, t / 2)})`, background: RCOL[diff?.rating ?? 'none'] }} />
        {marks.map(([v, l]) => <div key={l} className="diff-mark" style={{ left: `${(v / 2) * 100}%` }}><span>{l}</span></div>)}
      </div>
      <div className="row">
        <b className="rating" style={{ color: RCOL[diff?.rating ?? 'none'] }}>{LABEL[diff?.rating ?? 'none']}</b>
        {diff?.rating !== 'none' && <span className="muted">Die Gruppe braucht etwa {diff?.partyRounds == null ? '∞' : diff.partyRounds} Runden, die Gegner etwa {diff?.enemyRounds} Runden · {plural(chosen.length, 'de', ['Maus', 'Mäuse'])}{chosen.length ? `, Stufe ${chosen.map(p => p.level).join('/')}` : ''}</span>}
        <span className="grow" />
        <button type="button" className="btn tiny" onClick={rollReaction} title="Einstellung der Begegnung (2W6)"><Dices size={12} aria-hidden="true" /> Reaktionswurf</button>
      </div>
      <div className="small" aria-live="polite">{reaction}</div>
      {(diff?.notes ?? []).map((n: string, i: number) => <div key={i} className="muted xs">{n}</div>)}
      <div className="muted xs">Faustregel des Tools, nicht aus dem Regelbuch: Angriffe treffen immer, Schaden = Waffenwürfel − Rüstung, jede Seite hält TP + halbe STÄ aus.</div>
    </div>
  );
}

function DmgInput({ who, onHit }: { who: string; onHit: (n: number) => void }) {
  const [n, setN] = useState('');
  const ok = Number(n) > 0;
  const hit = () => { if (ok) { onHit(Number(n)); setN(''); } };
  // the button stays disabled until there is damage to apply, so an empty «Treffer» never fails silently
  return <span className="row mr-hit"><input type="number" inputMode="numeric" name="damage" autoComplete="off" className="num" min={0} value={n} placeholder="z. B. 4…" aria-label={`Schaden für ${who}`} onChange={e => setN(e.target.value)} onKeyDown={e => e.key === 'Enter' && hit()} />
    <button type="button" className="btn tiny danger" disabled={!ok} title={ok ? undefined : 'Zuerst Schaden eingeben'} aria-label={`Treffer bei ${who}`} onClick={hit}>Treffer</button></span>;
}

/**
 * Round tracker for Mausritter. Characters keep HP, STR and conditions on their sheet (so the next scene starts right);
 * creatures keep theirs in the encounter. Order: creatures that always act first, mice that made their DEX save, the enemies, the rest.
 */
export function MausTracker({ enc, pcs, allies, save: saveEnc }: { enc: any; pcs: any[]; allies: any[]; save: (e: any) => void }) {
  const ctx = useApp();
  const { byId, userName, campaignId } = ctx;
  const t = useT();
  const r = useMausRules();
  const [chars, reloadChars] = useApi<any[]>(`/api/characters?campaignId=${encodeURIComponent(campaignId)}`);
  // each entry has its own id so the live region announces only the new line
  const [log, setLog] = useState<{ id: number; text: string }[]>([]);
  const say = (x: string) => setLog(l => [{ id: (l[0]?.id ?? 0) + 1, text: x }, ...l].slice(0, 12));
  const charOf = (id?: string) => (id ? chars?.find(c => c.id === id) : undefined);

  const fresh = [
    ...[...pcs, ...allies].map((p: any) => ({ key: 'pc:' + p.id, name: p.name, char: p.id.startsWith('char:') ? p.id : undefined, player: p.owner ? userName(p.owner) : undefined, side: allies.includes(p) ? 'ally' : 'pc', phase: 'after' })),
    ...enc.combatants.map((c: any, i: number) => {
      const m = c.statblock ? (byId.get(c.statblock) as any)?.meta ?? {} : {};
      return { key: `c:${i}:${c.name}`, name: c.name, ref: c.statblock, npc: c.npc, side: c.side, hp: m.hp ?? 3, maxHp: m.hp ?? 3, str: m.str ?? 9, maxStr: m.str ?? 9, dex: m.dex ?? 9, wil: m.wil ?? 9, armour: m.armour ?? 0, attacks: m.attacks ?? [], crit: m.crit, first: !!m.first, cond: [] as string[] };
    }),
  ];
  const saved = enc.run ?? { round: 0, turn: 0, list: [], removed: [], surprise: false };
  const removed: string[] = saved.removed ?? [];
  const list: any[] = fresh.filter(f => !removed.includes(f.key)).map(f => ({ ...f, ...(saved.list.find((x: any) => x.key === f.key) ?? {}), name: f.name, side: f.side }));
  const run = { ...saved, list };
  const put = (patch: any) => saveEnc({ ...enc, run: { ...run, ...patch } });
  const mouse = (c: any) => c.side === 'pc' || (c.side === 'ally' && c.char);
  const rank = (c: any) => (!mouse(c) ? (c.first && !run.surprise ? 0 : 2) : run.surprise || c.phase === 'before' ? 1 : 3);
  const sorted = list.map((c: any, i: number) => ({ ...c, i })).sort((a: any, b: any) => rank(a) - rank(b) || a.i - b.i);
  const upd = (i: number, patch: any) => put({ list: list.map((c: any, j: number) => (j === i ? { ...c, ...patch } : c)) });
  const fighting = run.round > 0;
  const cur = fighting ? sorted[run.turn] : undefined;
  const next = () => { const turn = (run.turn + 1) % sorted.length; put({ turn, round: run.round + (turn === 0 ? 1 : 0) }); };
  // undo from the toast restores the encounter as it was before (snapshot)
  const takeOut = (c: any) => { const before = enc; withUndo(ctx, `${c.name} aus dem Kampf genommen`, () => put({ removed: [...removed, c.key], list: list.filter((x: any) => x.key !== c.key), turn: Math.min(run.turn, Math.max(0, sorted.length - 2)) }), () => saveEnc(before)); };
  const endRun = () => { const before = enc; withUndo(ctx, `Kampf beendet nach Runde ${run.round}`, () => saveEnc({ ...enc, run: null }), () => saveEnc(before)); };

  // initiative: one DEX save per mouse (W20 ≤ GES: before the enemies)
  const dexSaves = () => {
    const lines: string[] = [];
    put({ surprise: false, list: list.map((c: any) => {
      if (!mouse(c)) return c;
      const mr: MouseData | undefined = charOf(c.char)?.mr;
      const dex = mr?.dex?.cur ?? 9;
      const s = save(dex);
      lines.push(`${c.name}: GES ${s.roll} ${s.ok ? '≤' : '>'} ${dex} → ${s.ok ? 'vor' : 'nach'} den Gegnern`);
      return { ...c, phase: s.ok ? 'before' : 'after' };
    }) });
    say(lines.join(' · '));
  };

  // mice: damage, conditions and rests go to the sheet
  const patchMr = async (ch: any, mr: MouseData, extra: any = {}) => { await api('/api/characters', { method: 'PUT', json: { id: ch.id, mr, ...extra } }); reloadChars(); };
  const hurtMouse = (ch: any, n: number) => {
    if (!r) return;
    const mr: MouseData = ch.mr ?? {};
    const res = applyDamage(mr, n, armourOf(mr.inventory ?? []));
    let next = res.mr;
    const parts = [`${ch.name}: ${n} − ${armourOf(mr.inventory ?? [])} Rüstung = ${res.dmg} Schaden`];
    if (res.toStr) parts.push(`${res.toStr} auf STÄ`);
    if (res.dead) { parts.push('tot'); say(parts.join(' · ')); return patchMr(ch, next, { status: 'dead' }); }
    if (res.save) parts.push(`STÄ-Probe ${res.save.roll}: ${res.save.ok ? 'kämpft weiter' : 'kritischer Schaden → Verletzt, kampfunfähig'}`);
    if (res.critical) next = { ...addCondition(r, next, 'verletzt'), incapacitated: true };
    say(parts.join(' · ')); patchMr(ch, next);
  };
  // creatures: HP first, then STR with a STR save for critical damage; the first attribute damage triggers a morale save
  const hurtCreature = (c: any, n: number) => {
    const dmg = Math.max(0, n - (c.armour ?? 0));
    const toHp = Math.min(c.hp, dmg), toStr = dmg - toHp;
    const str = Math.max(0, c.str - toStr);
    const parts = [`${c.name}: ${n} − ${c.armour ?? 0} Rüstung = ${dmg}`];
    const patch: any = { hp: c.hp - toHp, str };
    if (toStr) {
      parts.push(`${toStr} auf STÄ`);
      if (str === 0) parts.push('besiegt');
      else {
        const s = save(str); parts.push(`STÄ-Probe ${s.roll}: ${s.ok ? 'hält' : `kritischer Schaden${c.crit ? `: ${c.crit}` : ''}`}`);
        if (!c.moraleDone) { const m = save(c.wil); parts.push(`Moral (WIL ${c.wil}) ${m.roll}: ${m.ok ? 'bleibt' : 'flieht oder ergibt sich'}`); patch.moraleDone = true; }
      }
    }
    say(parts.join(' · ')); upd(c.i, patch);
  };
  const attack = (c: any) => {
    const atk = (c.attacks ?? []).filter((a: any) => a.die);
    if (!atk.length) return say(`${c.name}: keine Würfelangriffe, Sonderangriff beschreiben`);
    say(`${c.name}: ` + atk.map((a: any) => `${a.name} W${a.die} = ${d(a.die)}`).join(' oder '));
  };
  const morale = (c: any) => { const m = save(c.wil); say(`${c.name}: Moral (WIL ${c.wil}) ${m.roll}: ${m.ok ? 'bleibt' : 'flieht oder ergibt sich'}`); };
  const fightingChars = list.map((c: any) => charOf(c.char)).filter(Boolean);
  const restAll = async (kind: 'short' | 'long') => {
    if (!r) return;
    if (!(await confirmAction({ title: `${kind === 'short' ? 'Kurze' : 'Lange'} Rast für alle Mäuse?`, text: `Ändert die Charakterbögen von ${fightingChars.map((c: any) => c.name).join(', ')}. Lässt sich nicht rückgängig machen.`, confirm: kind === 'short' ? 'Kurze Rast' : 'Lange Rast' }))) return;
    const lines: string[] = [];
    for (const ch of fightingChars) { const res = rest(r, ch.mr ?? {}, kind); lines.push(`${ch.name}: ${res.note}`); await api('/api/characters', { method: 'PUT', json: { id: ch.id, mr: res.mr } }); }
    reloadChars(); say(lines.join(' · '));
  };
  /** after a fight (p. 8): W6 for each weapon and armour used, 4–6 marks a use */
  const wear = async () => {
    const lines: string[] = [];
    for (const ch of fightingChars) {
      const mr: MouseData = ch.mr ?? {};
      const inventory = (mr.inventory ?? []).map(i => {
        const used = (i.type === 'weapon' && (i.slot === 'main' || i.slot === 'off')) || (i.type === 'armour' && i.slot && i.slot !== 'grit');
        if (!used || i.used >= i.uses) return i;
        const w = d(6); lines.push(`${ch.name}, ${i.name}: ${w}${w >= 4 ? ' → markiert' : ''}`);
        return w >= 4 ? { ...i, used: i.used + 1 } : i;
      });
      await api('/api/characters', { method: 'PUT', json: { id: ch.id, mr: { ...mr, inventory } } });
    }
    reloadChars(); say(lines.join(' · ') || 'Keine Waffen oder Rüstungen in Gebrauch.');
  };

  const pair = (who: string, label: string, v: number, max: number, set: (v: number) => void) => (
    <div className="hp mr-hp">
      <span className="muted xs" aria-hidden="true">{label}</span>
      <button type="button" className="icon-btn" aria-label={`${label} von ${who} senken`} onClick={() => set(Math.max(0, v - 1))}><Minus size={13} aria-hidden="true" /></button>
      <input type="number" inputMode="numeric" name={label} autoComplete="off" className="num" value={v} aria-label={`${label} von ${who}`} onChange={e => set(Math.max(0, Math.min(max, Number(e.target.value))))} />
      <span className="muted num">/ {max}</span>
      <button type="button" className="icon-btn" aria-label={`${label} von ${who} erhöhen`} onClick={() => set(Math.min(max, v + 1))}><Plus size={13} aria-hidden="true" /></button>
    </div>
  );
  return (
    <div className="tracker">
      <div className="row tracker-head">
        <b className="round">{fighting ? `${t('round')} ${run.round}` : 'Vorbereitung'}</b>
        <span className="grow" />
        {!fighting && <>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={!!run.surprise} onChange={e => put({ surprise: e.target.checked })} /> Gegner ahnungslos: Gruppe handelt zuerst</label>
          <button type="button" className="btn" disabled={run.surprise} onClick={dexSaves}><Dices size={15} aria-hidden="true" /> GES-Proben würfeln</button>
          <button type="button" className="btn primary" disabled={!list.length} onClick={() => put({ round: 1, turn: 0 })}><Swords size={14} aria-hidden="true" /> Kampf beginnen</button>
        </>}
        {fighting && <>
          <button type="button" className="btn" onClick={endRun}>Beenden</button>
          <button type="button" className="btn primary" onClick={next}><SkipForward size={14} aria-hidden="true" /> {t('next')}</button>
        </>}
      </div>
      {!fighting && <p className="muted small">Keine Initiativewerte: Greift die Gruppe ahnungslose Gegner an, handelt sie zuerst. Sonst macht jede Maus eine GES-Probe; wer sie schafft, handelt vor den Gegnern. Die Reihenfolge bleibt für alle Runden. Im Zug: bis 30 cm bewegen und eine Aktion.</p>}
      {sorted.length === 0 && <div className="empty small">Noch niemand dabei. Unter «Planen» Gegner hinzufügen oder Mäuse auswählen.</div>}
      {sorted.map((c: any, k: number) => {
        const ch = charOf(c.char);
        const mr: MouseData | undefined = ch?.mr;
        const active = fighting && k === run.turn;
        const down = mouse(c) ? !!mr && ((mr.str?.cur ?? 1) === 0 || mr.incapacitated) : c.str === 0;
        const conds = ch ? (mr?.inventory ?? []).filter(i => i.type === 'condition') : [];
        return (
          <div key={c.key} className={'combatant mr-combatant side-' + c.side + (active ? ' active' : '') + (down ? ' down' : '')}>
            <div className="mr-init" title={rank(c) === 0 ? 'handelt immer zuerst' : rank(c) === 1 ? 'vor den Gegnern' : rank(c) === 3 ? 'nach den Gegnern' : 'Gegner'}>
              {mouse(c) ? <button type="button" aria-pressed={rank(c) === 1} aria-label={`${c.name} handelt vor den Gegnern`} className={'btn tiny' + (rank(c) === 1 ? ' primary' : '')} disabled={run.surprise} onClick={() => upd(c.i, { phase: c.phase === 'before' ? 'after' : 'before' })}>{rank(c) === 1 ? 'vor' : 'nach'}</button>
                : <span className="badge tiny">{rank(c) === 0 ? 'zuerst' : 'Gegner'}</span>}
            </div>
            <div className="cname">
              <b>{c.char ? <Ref id={c.char}>{c.name}</Ref> : c.name}</b>{c.player && <span className="muted small"> ({c.player})</span>}
              <div className="small sep-dots">
                {c.ref && <Ref id={c.ref} />}{c.npc && <Ref id={c.npc}>NSC</Ref>}
                {mr && <span className="muted">GES {mr.dex?.cur} · WIL {mr.wil?.cur} · Rüstung {armourOf(mr.inventory ?? [])}</span>}
                {mr && (mr.inventory ?? []).filter(i => i.type === 'weapon' && (i.slot === 'main' || i.slot === 'off')).map(w => <span key={w.uid} className="muted">{w.name} {weaponDie(mr.inventory ?? [], w)}</span>)}
                {!mouse(c) && <span className="muted">GES {c.dex} · WIL {c.wil}{c.armour ? ` · Rüstung ${c.armour}` : ''}</span>}
                {mr?.incapacitated && <span style={{ color: 'var(--danger)' }}>kampfunfähig</span>}
              </div>
              <div className="conds">
                {ch && r && conds.map(x => <span key={x.uid} className="cond">{x.name}<button type="button" className="x" aria-label={`${x.name} bei ${c.name} entfernen`} onClick={() => patchMr(ch, { ...mr, inventory: (mr!.inventory ?? []).filter(i => i.uid !== x.uid) })}><X size={11} /></button></span>)}
                 {ch && r && <Select value="" aria-label={`Zustand für ${c.name} hinzufügen`} onChange={e => e.target.value && patchMr(ch, addCondition(r, mr ?? {}, e.target.value))}><option value="">+ Zustand</option>{r.conditions.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}
                {!ch && !mouse(c) && <>
                  {c.cond.map((x: string) => <span key={x} className="cond">{x}<button type="button" className="x" aria-label={`${x} bei ${c.name} entfernen`} onClick={() => upd(c.i, { cond: c.cond.filter((y: string) => y !== x) })}><X size={11} /></button></span>)}
                   {r && <Select value="" aria-label={`Zustand für ${c.name} hinzufügen`} onChange={e => e.target.value && upd(c.i, { cond: [...c.cond, r.conditions.find(x => x.id === e.target.value)!.name] })}><option value="">+ Zustand</option>{r.conditions.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}
                </>}
              </div>
            </div>
            <div className="mr-vals">
              {ch && mr ? <>
                {pair(c.name, 'TP', mr.hp?.cur ?? 0, mr.hp?.max ?? 0, v => patchMr(ch, { ...mr, hp: { ...mr.hp!, cur: v } }))}
                {pair(c.name, 'STÄ', mr.str?.cur ?? 0, mr.str?.max ?? 0, v => patchMr(ch, { ...mr, str: { ...mr.str!, cur: v } }))}
                <DmgInput who={c.name} onHit={n => hurtMouse(ch, n)} />
              </> : !mouse(c) ? <>
                {pair(c.name, 'TP', c.hp, c.maxHp, v => upd(c.i, { hp: v }))}
                {pair(c.name, 'STÄ', c.str, c.maxStr, v => upd(c.i, { str: v }))}
                <span className="row mr-hit"><DmgInput who={c.name} onHit={n => hurtCreature(c, n)} />
                  <button type="button" className="btn tiny" aria-label={`Angriff von ${c.name} würfeln`} onClick={() => attack(c)}><Swords size={11} aria-hidden="true" /> Angriff</button>
                  <button type="button" className="btn tiny ghost" aria-label={`Moral von ${c.name} würfeln`} onClick={() => morale(c)}><Flag size={11} aria-hidden="true" /> Moral</button></span>
              </> : <span className="muted small">Kein Charakterbogen</span>}
            </div>
            <button type="button" className="icon-btn combatant-x" aria-label={`${c.name} aus dem Kampf nehmen`} title="Aus dem Kampf nehmen" onClick={() => takeOut(c)}><X size={14} aria-hidden="true" /></button>
          </div>
        );
      })}
      {removed.length > 0 && <div className="row small muted">{removed.length} aus dem Kampf genommen <button type="button" className="btn tiny ghost" onClick={() => put({ removed: [] })}>Wieder alle</button></div>}
      {fightingChars.length > 0 && (
        <div className="row small tracker-rest">
          <span className="muted">Mäuse ({fightingChars.length}):</span>
          <button type="button" className="btn tiny" onClick={wear}><ShieldAlert size={11} aria-hidden="true" /> Abnutzung nach dem Kampf</button>
          <button type="button" className="btn tiny" onClick={() => restAll('short')}>Kurze Rast</button>
          <button type="button" className="btn tiny" onClick={() => restAll('long')}>Lange Rast</button>
          <span className="muted xs">Abnutzung: W6 je benutzter Waffe und Rüstung, 4–6 markiert eine Anwendung. Kurze Rast: W6+1 TP. Lange Rast: alle TP.</span>
        </div>
      )}
      <ul className="mr-log" aria-live="polite" aria-relevant="additions" aria-label="Würfelprotokoll" hidden={!log.length}>{log.map((l, i) => <li key={l.id} className={i ? 'muted' : ''}>{l.text}</li>)}</ul>
    </div>
  );
}
