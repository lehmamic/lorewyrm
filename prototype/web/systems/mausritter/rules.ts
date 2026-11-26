// Mausritter rules on top of data/mausritter.json (built by scripts/import-mausritter.mjs from the rulebook summary).
// A Mausritter character keeps everything system-specific in `ch.mr`; level and XP sit on the character like in other systems.
import { useEffect, useState } from 'react';

export type Ability = 'str' | 'dex' | 'wil';
export const ABILS: Ability[] = ['str', 'dex', 'wil'];
export const AB_SHORT: Record<Ability, string> = { str: 'STÄ', dex: 'GES', wil: 'WIL' };
export const AB_NAME: Record<Ability, string> = { str: 'Stärke', dex: 'Geschicklichkeit', wil: 'Willenskraft' };

/** a card in the inventory: equipment, a spell tablet or a condition. `slot` is the top-left slot it lies in (null: not carried) */
export type MItem = {
  uid: string; name: string; label?: string; ref?: string;
  type: 'weapon' | 'armour' | 'ammo' | 'light' | 'ration' | 'purse' | 'spell' | 'gear' | 'condition' | 'treasure';
  slot: string | null; shape: 'one' | 'tall' | 'wide'; uses: number; used: number;
  dmg?: string; armour?: number; cls?: string; cond?: string; note?: string;
};
export type Stat = { max: number; cur: number };
export type MouseData = {
  str?: Stat; dex?: Stat; wil?: Stat; hp?: Stat; pips?: number;
  rolls?: Partial<Record<Ability, number[]>>; hpRoll?: number; pipsRoll?: number;
  background?: string; extraBackground?: string; birthsign?: string; coat?: { color?: string; pattern?: string }; look?: string;
  inventory?: MItem[]; hirelings?: { name: string; note?: string }[];
  /** critical damage taken: out of action until tended and rested (book p. 10) */
  incapacitated?: boolean;
};
export type MRules = {
  abilities: { id: Ability; short: string; name: string; hint: string }[];
  backgrounds: { hp: number; pips: number; name: string; a: any; b: any }[];
  birthsigns: { n: number; sign: string; trait: string }[];
  coatColors: string[]; coatPatterns: string[]; looks: { n: number; text: string }[]; names: string[]; matronyms: string[];
  levels: { level: number; hd: number; grit: number; xp: number }[];
  weapons: { id: string; name: string; dmg: string; cls: string; shape: 'one' | 'tall' | 'wide'; price: number; ranged: boolean }[];
  gear: { id: string; name: string; type: MItem['type']; uses: number; dmg?: string; armour?: number; cls?: string; shape: MItem['shape']; price?: number; cat?: string }[];
  conditions: { id: string; name: string; effect: string; recovery: string; rest: 'short' | 'long' | 'full' | 'meal' | 'other' }[];
  spells: { id: string; name: string; roll: number; effect: string; recharge: string }[];
  slots: { id: string; label: string; r: number; c: number }[];
  reaction: { roll: string; label: string; q: string }[];
};

let cache: Promise<MRules | null> | null = null;
export function useMausRules() {
  const [r, setR] = useState<MRules | null | undefined>(undefined);
  useEffect(() => {
    cache ??= fetch('/api/rules?system=Mausritter').then(x => (x.ok ? x.json() : null)).catch(() => null);
    cache.then(setR);
  }, []);
  return r;
}

// ---------- dice ----------
export const d = (sides: number) => 1 + Math.floor(Math.random() * sides);
export const rollN = (n: number, sides: number) => Array.from({ length: n }, () => d(sides));
/** attributes: 3W6, the two highest count */
export const roll3keep2 = () => rollN(3, 6);
export const keep2 = (dice: number[]) => [...dice].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
export const uid = () => Math.random().toString(36).slice(2, 9);
/** a save (Probe): W20 ≤ value succeeds; advantage takes the lower of 2W20, disadvantage the higher */
export function save(value: number, mode: 'normal' | 'adv' | 'dis' = 'normal') {
  const dice = mode === 'normal' ? [d(20)] : [d(20), d(20)];
  const roll = mode === 'adv' ? Math.min(...dice) : mode === 'dis' ? Math.max(...dice) : dice[0];
  return { dice, roll, ok: roll <= value };
}
export const dieAvg = (s?: string) => { const n = Number(String(s ?? '').match(/\d+/)?.[0] ?? 0); return n ? (n + 1) / 2 : 0; };

// ---------- level, grit ----------
export const xpFor = (r: MRules, level: number) => (level <= 5 ? r.levels.find(l => l.level === level)?.xp ?? 0 : r.levels[4].xp + (level - 5) * 5000);
export const rowFor = (r: MRules, level: number) => r.levels.find(l => l.level === Math.min(5, level)) ?? r.levels[0];
export const gritOf = (r: MRules, level: number) => rowFor(r, level).grit;

// ---------- inventory ----------
export const SLOT_IDS = ['main', 'off', 'body1', 'body2', 'pack1', 'pack2', 'pack3', 'pack4', 'pack5', 'pack6'];
/** the slots a card covers: tall cards take the slot below as well, wide ones the slot to the right (p. 8) */
export function covers(r: MRules, it: Pick<MItem, 'slot' | 'shape'>): string[] {
  if (!it.slot || it.slot === 'grit') return [];
  const s = r.slots.find(x => x.id === it.slot);
  if (!s) return [];
  if (it.shape === 'one') return [s.id];
  const next = r.slots.find(x => (it.shape === 'tall' ? x.r === s.r + 1 && x.c === s.c : x.r === s.r && x.c === s.c + 1));
  return next ? [s.id, next.id] : [];
}
export function occupancy(r: MRules, inv: MItem[], except?: string) {
  const map = new Map<string, MItem>();
  for (const it of inv) if (it.uid !== except) for (const sid of covers(r, it)) map.set(sid, it);
  return map;
}
/** can the card lie with its top-left corner in this slot */
export function fits(r: MRules, inv: MItem[], it: MItem, slot: string) {
  const cov = covers(r, { ...it, slot });
  if (cov.length === 0) return false;
  const occ = occupancy(r, inv, it.uid);
  return cov.every(c => !occ.has(c));
}
export function firstFree(r: MRules, inv: MItem[], it: MItem, prefer: string[] = SLOT_IDS) {
  return prefer.find(s => fits(r, inv, it, s)) ?? null;
}
/** carried items need a slot; anything without one (or more conditions than the grit holds) makes the mouse encumbered */
export function encumbrance(r: MRules, inv: MItem[], level: number) {
  const loose = inv.filter(i => !i.slot);
  const grit = inv.filter(i => i.slot === 'grit');
  const overGrit = Math.max(0, grit.length - gritOf(r, level));
  return { loose, encumbered: loose.length > 0 || overGrit > 0, overGrit };
}
export function itemFromGear(g: { id?: string; name: string; type?: any; uses?: number; dmg?: string; armour?: number; cls?: string; shape?: any; label?: string }, slot: string | null = null): MItem {
  return { uid: uid(), name: g.name, label: g.label, ref: g.id ?? (g as any).ref, type: g.type ?? 'gear', slot, shape: g.shape ?? 'one', uses: g.uses ?? 3, used: 0, dmg: g.dmg, armour: g.armour, cls: g.cls };
}
export function conditionItem(c: { id: string; name: string }): MItem {
  return { uid: uid(), name: c.name, cond: c.id, type: 'condition', slot: null, shape: 'one', uses: 0, used: 0 };
}
export const armourOf = (inv: MItem[]) => inv.filter(i => i.type === 'armour' && i.slot && i.slot !== 'grit' && i.used < i.uses).reduce((n, a) => n + (a.armour ?? 1), 0);
/** the damage die of a weapon in the paws: medium weapons do W8 with both paws (the other paw free) */
export function weaponDie(inv: MItem[], w: MItem) {
  if (!String(w.dmg ?? '').includes('/')) return w.dmg ?? 'W6';
  const other = w.slot === 'main' ? 'off' : w.slot === 'off' ? 'main' : null;
  const free = other && !inv.some(o => o !== w && o.slot === other);
  const [one, two] = String(w.dmg).split('/');
  return free ? two : one;
}

// ---------- damage and rest ----------
/** damage goes to HP first, the rest to STR; STR damage asks for a STR save (fail: critical damage → Verletzt, out of action) */
export function applyDamage(mr: MouseData, amount: number, armour = 0) {
  const dmg = Math.max(0, amount - armour);
  const hp = mr.hp ?? { max: 1, cur: 1 }, str = mr.str ?? { max: 1, cur: 1 };
  const toHp = Math.min(hp.cur, dmg), toStr = dmg - toHp;
  const nextStr = Math.max(0, str.cur - toStr);
  const out: { mr: MouseData; dmg: number; toStr: number; save?: ReturnType<typeof save>; dead: boolean; critical: boolean } = {
    mr: { ...mr, hp: { ...hp, cur: hp.cur - toHp }, str: { ...str, cur: nextStr } }, dmg, toStr, dead: nextStr === 0 && toStr > 0, critical: false,
  };
  if (toStr > 0 && nextStr > 0) { out.save = save(nextStr); out.critical = !out.save.ok; }
  return out;
}
export const condName = (r: MRules, id?: string) => r.conditions.find(c => c.id === id)?.name ?? id ?? '';
export function addCondition(r: MRules, mr: MouseData, condId: string): MouseData {
  const c = r.conditions.find(x => x.id === condId);
  if (!c) return mr;
  const inv = mr.inventory ?? [];
  const it = conditionItem(c);
  // conditions take a pack slot first, then anything free; if nothing is free the mouse is encumbered
  it.slot = firstFree(r, inv, it, ['pack1', 'pack2', 'pack3', 'pack4', 'pack5', 'pack6', 'body1', 'body2', 'off', 'main']);
  return { ...mr, inventory: [...inv, it] };
}
/** short rest: W6+1 HP, removes conditions that recover after a short rest. Long: all HP (or W6 to an attribute when full), plus long-rest conditions.
 *  Full: all attributes and HP, removes long-lasting conditions. Returns a note of what happened. */
export function rest(r: MRules, mr: MouseData, kind: 'short' | 'long' | 'full', attr: Ability = 'str'): { mr: MouseData; note: string } {
  const hp = mr.hp ?? { max: 1, cur: 1 };
  const clear = kind === 'short' ? ['short'] : kind === 'long' ? ['short', 'long', 'meal'] : ['short', 'long', 'meal', 'full'];
  const keep = (i: MItem) => i.type !== 'condition' || !clear.includes(r.conditions.find(c => c.id === i.cond)?.rest ?? 'other');
  const removed = (mr.inventory ?? []).filter(i => !keep(i)).map(i => i.name);
  const inv = (mr.inventory ?? []).filter(keep);
  const gone = removed.length ? ` Zustände entfernt: ${removed.join(', ')}.` : '';
  if (kind === 'short') { const g = d(6) + 1; const cur = Math.min(hp.max, hp.cur + g); return { mr: { ...mr, hp: { ...hp, cur }, inventory: inv }, note: `W6+1 = ${g}: TP ${hp.cur} → ${cur}.${gone}` }; }
  if (kind === 'long') {
    if (hp.cur >= hp.max) {
      const a = mr[attr] ?? { max: 1, cur: 1 }; const g = d(6); const cur = Math.min(a.max, a.cur + g);
      return { mr: { ...mr, [attr]: { ...a, cur }, inventory: inv }, note: `TP waren voll: W6 = ${g} auf ${AB_SHORT[attr]}, ${a.cur} → ${cur}.${gone}` };
    }
    return { mr: { ...mr, hp: { ...hp, cur: hp.max }, inventory: inv }, note: `Alle TP zurück (${hp.max}).${gone}` };
  }
  const full = (s?: Stat) => (s ? { ...s, cur: s.max } : s);
  return { mr: { ...mr, str: full(mr.str), dex: full(mr.dex), wil: full(mr.wil), hp: full(mr.hp), inventory: inv, incapacitated: false }, note: `Alle Attribute und TP wiederhergestellt.${gone}` };
}
/** level up (p. 11): W20 per attribute, higher than the value → +1; roll the new level's hit dice, higher than max HP → new max, else +1 */
export function levelUp(r: MRules, mr: MouseData, newLevel: number) {
  const log: string[] = [];
  const next: MouseData = { ...mr };
  for (const a of ABILS) {
    const s = mr[a] ?? { max: 1, cur: 1 }; const w = d(20);
    if (w > s.max) { next[a] = { max: s.max + 1, cur: s.cur + 1 }; log.push(`${AB_SHORT[a]}: W20 = ${w} > ${s.max}, +1`); }
    else log.push(`${AB_SHORT[a]}: W20 = ${w}, bleibt ${s.max}`);
  }
  const hd = rowFor(r, newLevel).hd; const dice = rollN(hd, 6); const sum = dice.reduce((x, y) => x + y, 0);
  const hp = mr.hp ?? { max: 1, cur: 1 };
  const max = sum > hp.max ? sum : hp.max + 1;
  next.hp = { max, cur: hp.cur + (max - hp.max) };
  log.push(`TP: ${hd}W6 = ${dice.join('+')} = ${sum} ${sum > hp.max ? `> ${hp.max}, neu ${max}` : `≤ ${hp.max}, +1 → ${max}`}`);
  return { mr: next, log };
}
/** cast a spell (p. 12): power ≤ free uses, power × W6, each 4–6 marks a use; each 6 does W6 WIL damage, then a WIL save or Entkräftet */
export function cast(mr: MouseData, it: MItem, power: number) {
  const dice = rollN(power, 6);
  const sum = dice.reduce((a, b) => a + b, 0);
  const marks = dice.filter(x => x >= 4).length;
  const sixes = dice.filter(x => x === 6).length;
  const wil = mr.wil ?? { max: 1, cur: 1 };
  const wilDmg = sixes ? rollN(sixes, 6).reduce((a, b) => a + b, 0) : 0;
  const wilCur = Math.max(0, wil.cur - wilDmg);
  const sv = sixes ? save(wilCur) : undefined;
  const inventory = (mr.inventory ?? []).map(i => (i.uid === it.uid ? { ...i, used: Math.min(i.uses, i.used + marks) } : i));
  return { dice, sum, marks, sixes, wilDmg, save: sv, mr: { ...mr, inventory, wil: { ...wil, cur: wilCur } } };
}
export const fillSpell = (text: string, dice: number, sum: number) => text.replace(/\[WÜRFEL\]/g, `[${dice}]`).replace(/\[SUMME\]/g, `[${sum}]`);
