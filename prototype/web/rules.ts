// D&D 2024 character rules on top of data/rules.json (built from the Player's Handbook by scripts/import-rules.mjs).
import { useEffect, useState } from 'react';

type L = { en: string; de: string };
export type Rules = {
  abilities: { id: string; name: L }[];
  skills: { id: string; ability: string; name: L }[];
  standardArray: number[];
  pointBuy: { budget: number; costs: Record<string, number> };
  xp: number[];
  classes: {
    id: string; name: L; primary: string[]; hitDie: number; saves: string[]; skills: { choose: number; from: string[] };
    weapons: L; armor: L; tools?: L; equipment: { label: string; text: L; gp: number }[]; spellcasting?: { ability: string };
    columns: string[]; table: { level: number; pb: number; features: { id: string; name: L }[]; cols: Record<string, string>; slots: number[] }[];
    features: Record<string, { name: L; level: number; html: L }>;
    subclasses: { id: string; name: L; html: L; features: { id: string; level: number; name: L; html: L }[] }[];
  }[];
  species: { id: string; name: L; creatureType: L; size: L; speed: number; html: L; traits: { name: L; html: L }[] }[];
  backgrounds: { id: string; name: L; abilities: string[]; feat: { id: string; name: L }; skills: string[]; tool: L; equipment: { label: string; text: L; gp: number }[]; html: L }[];
  feats: { id: string; name: L; category: string; prerequisite?: L; repeatable?: boolean; html: L }[];
  weapons: Weapon[];
  weaponProperties: { id: string; name: L; mastery: boolean; html: L }[];
  armor: Armor[];
  tools: { id: string; name: L; weight: number; gp: number; html: L }[];
  gear: { id: string; name: L; weight: number; gp: number; pack?: boolean; html: L }[];
  conditions: { id: string; name: L; html: L }[];
};
export type Weapon = { id: string; name: L; category: 'simple' | 'martial'; ranged: boolean; damage: string; damageType: L; properties: string[]; range?: [number, number]; versatile?: string; mastery: string; weight: number; gp: number };
export type Armor = { id: string; name: L; category: 'light' | 'medium' | 'heavy' | 'shield'; ac: number; dex: boolean; dexMax?: number; strength?: number; stealthDisadvantage: boolean; weight: number; gp: number };
/** one line of the inventory; `ref` points into the rules (weapon, armor, tool, gear), free items have only a name */
export type Item = { uid: string; ref?: { kind: 'weapon' | 'armor' | 'tool' | 'gear'; id: string }; name: string; qty: number; equipped?: boolean; weight?: number; gp?: number; note?: string; src?: 'class' | 'background' };
export const ITEM_KIND: Record<string, string> = { weapon: 'Waffe', armor: 'Rüstung', tool: 'Werkzeug', gear: 'Ausrüstung' };

let cache: Promise<Rules | null> | null = null;
export function useRules() {
  const [r, setR] = useState<Rules | null | undefined>(undefined);
  useEffect(() => {
    cache ??= fetch('/api/rules').then(x => (x.ok ? x.json() : null)).catch(() => null);
    cache.then(setR);
  }, []);
  return r;
}

export const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export const ABIL_SHORT: Record<string, string> = { str: 'STÄ', dex: 'GES', con: 'KON', int: 'INT', wis: 'WEI', cha: 'CHA' };
export const ALIGNMENTS = ['Rechtschaffen gut', 'Neutral gut', 'Chaotisch gut', 'Rechtschaffen neutral', 'Neutral', 'Chaotisch neutral', 'Rechtschaffen böse', 'Neutral böse', 'Chaotisch böse'];
export const mod = (score: number) => Math.floor((score - 10) / 2);
export const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const level = (ch: any) => (ch.classes ?? []).reduce((n: number, c: any) => n + (c.level ?? 0), 0) || 1;
export const profBonus = (lvl: number) => 2 + Math.floor((Math.max(1, lvl) - 1) / 4);
export const nameOf = (x: { name: L } | undefined, lang: string) => (x ? (x.name as any)[lang] || x.name.en || x.name.de : '');

export function classOf(r: Rules, ch: any) { return r.classes.find(c => c.id === ch.classes?.[0]?.id); }

/** final ability scores: base + background increase (max 20) */
export function scores(ch: any): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of ABIL) out[a] = Math.min(20, (ch.abilities?.base?.[a] ?? 10) + (ch.abilities?.bonus?.[a] ?? 0));
  return out;
}

const uidOf = () => Math.random().toString(36).slice(2, 9);
const NUM: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20 };
const norm = (x: string) => x.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
/** find a rules entry by its English name, tolerating plurals («4 Handaxes», «2 Daggers») and «of your choice» */
export function findRef(r: Rules, name: string): { kind: 'weapon' | 'armor' | 'tool' | 'gear'; e: any } | null {
  const n = norm(name.replace(/\(.*?\)/g, '').replace(/ of your choice| \(.*$/g, ''));
  const cands = [n, n.replace(/es$/, ''), n.replace(/s$/, '')];
  for (const [kind, list] of [['weapon', r.weapons], ['armor', r.armor], ['tool', r.tools], ['gear', r.gear]] as const)
    for (const c of cands) { const e = (list as any[]).find(x => norm(x.name.en) === c || norm(x.name.en).split(', ').reverse().join(' ') === c); if (e) return { kind, e }; }
  return null;
}
export function itemFromRef(kind: 'weapon' | 'armor' | 'tool' | 'gear', e: any, lang: string, qty = 1, src?: Item['src']): Item {
  return { uid: uidOf(), ref: { kind, id: e.id }, name: e.name[lang] || e.name.en, qty, weight: e.weight, gp: e.gp, equipped: kind === 'weapon' || kind === 'armor' ? true : undefined, ...(src ? { src } : {}) };
}
/** turn a starting-equipment option («Chain Mail, Greatsword, 8 Javelins, … and 4 GP») into inventory lines and gold */
export function packageItems(r: Rules, opt: { text: L; gp: number } | undefined, lang: string, src: Item['src']): { items: Item[]; gp: number } {
  if (!opt) return { items: [], gp: 0 };
  const split = (t: string) => t.split(/,(?![^(]*\))|\band\b|\bund\b/).map(x => x.trim()).filter(Boolean);
  const en = split(opt.text.en), de = split(opt.text.de ?? '');
  const items: Item[] = [];
  en.forEach((part, i) => {
    if (/^\d[\d,]*\s*GP$/i.test(part)) return;
    const m = part.match(/^(\d+|two|three|four|five|six|seven|eight|nine|ten|twenty)\s+(.*)$/i);
    const qty = m ? Number(m[1]) || NUM[m[1].toLowerCase()] : 1;
    const name = m ? m[2] : part;
    const hit = findRef(r, name);
    const note = name.match(/\((.*?)\)/)?.[1];
    const deName = de.length === en.length ? de[i].replace(/^(\d+|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwanzig)\s+/i, '') : name;
    if (hit) items.push({ ...itemFromRef(hit.kind, hit.e, lang, qty, src), ...(note ? { note } : {}), ...(/of your choice/.test(name) ? { note: lang === 'de' ? 'nach Wahl' : 'of your choice' } : {}) });
    else items.push({ uid: uidOf(), name: lang === 'de' ? deName : name, qty, src });
  });
  // only one armor is worn at a time
  let worn = false;
  for (const it of items) if (it.ref?.kind === 'armor' && r.armor.find(a => a.id === it.ref!.id)?.category !== 'shield') { it.equipped = !worn; worn = true; }
  return { items, gp: opt.gp };
}
/** the inventory: stored, or built from the chosen starting packages */
export function inventoryOf(r: Rules, ch: any, lang = 'de'): Item[] {
  if (ch.inventory) return ch.inventory;
  const cls = classOf(r, ch), bg = r.backgrounds.find(b => b.id === ch.background);
  return [
    ...packageItems(r, cls?.equipment.find(o => o.label === ch.equipment?.class), lang, 'class').items,
    ...packageItems(r, bg?.equipment.find(o => o.label === ch.equipment?.background), lang, 'background').items,
    ...(ch.equipment?.items ?? []).filter(Boolean).map((n: string) => ({ uid: uidOf(), name: n, qty: 1 })),
  ];
}
export const coinsOf = (r: Rules, ch: any) => ch.coins ?? {
  gp: (classOf(r, ch)?.equipment.find(o => o.label === ch.equipment?.class)?.gp ?? 0) + (r.backgrounds.find(b => b.id === ch.background)?.equipment.find(o => o.label === ch.equipment?.background)?.gp ?? 0),
};

/** is the character proficient with this weapon (class weapon text, e.g. «Simple weapons and Martial weapons that have the Finesse or Light property») */
function weaponProf(cls: any, w: Weapon) {
  const t: string = cls?.weapons?.en ?? '';
  if (w.category === 'simple') return /Simple/i.test(t);
  if (/Martial weapons that have/i.test(t)) return /Finesse/.test(t) && w.properties.includes('Finesse') || /Light/.test(t) && w.properties.includes('Light');
  return /Martial/i.test(t);
}

/** everything the sheet shows, derived from the choices */
export function derive(r: Rules, ch: any) {
  const cls = classOf(r, ch);
  const bg = r.backgrounds.find(b => b.id === ch.background);
  const sp = r.species.find(s => s.id === ch.species);
  const lvl = level(ch);
  const pb = profBonus(lvl);
  const sc = scores(ch);
  const m = Object.fromEntries(ABIL.map(a => [a, mod(sc[a])]));
  const saves = new Set(cls?.saves ?? []);
  const skills = new Set([...(bg?.skills ?? []), ...(ch.skills ?? [])]);
  const expertise = new Set(ch.expertise ?? []);
  const skillBonus = (id: string) => { const s = r.skills.find(x => x.id === id)!; return m[s.ability] + (skills.has(id) ? pb : 0) + (expertise.has(id) ? pb : 0); };
  // hit points: max die at level 1, then the fixed average (or the stored roll) per level, Constitution each level
  const hd = cls?.hitDie ?? 8;
  const rolls: number[] = ch.hp?.rolls ?? [];
  let hpMax = hd + m.con;
  for (let l = 2; l <= lvl; l++) hpMax += (rolls[l - 2] ?? hd / 2 + 1) + m.con;
  // HP bonuses per level: Dwarven Toughness (species), Tough (feat)
  if (sp?.id === 'Dwarf') hpMax += lvl;
  if ((ch.feats ?? []).includes('Tough') || bg?.feat?.id === 'Tough') hpMax += 2 * lvl;
  if (ch.hp?.max) hpMax = ch.hp.max;
  // armor class from worn armor and shield; without armor Barbarian and Monk have Unarmored Defense
  const inventory = inventoryOf(r, ch);
  const worn = inventory.filter(i => i.equipped && i.ref?.kind === 'armor').map(i => r.armor.find(a => a.id === i.ref!.id)!).filter(Boolean);
  const body = worn.find(a => a.category !== 'shield');
  const shield = worn.some(a => a.category === 'shield');
  const unarmored = cls?.id === 'Barbarian' ? 10 + m.dex + m.con : cls?.id === 'Monk' && !shield ? 10 + m.dex + m.wis : 10 + m.dex;
  const ac = ch.ac ?? (body ? body.ac + (body.dex ? Math.min(m.dex, body.dexMax ?? 99) : 0) : unarmored) + (shield ? 2 : 0);
  const acNote = ch.ac ? 'manuell' : [body ? nameOf(body, 'de') : 'ohne Rüstung', shield && 'Schild'].filter(Boolean).join(' + ');
  const stealthDis = !!body?.stealthDisadvantage;
  // attacks: weapons in the inventory (equipped first) + unarmed strike
  const mastery = (cls?.table ?? []).some(t => t.level <= lvl && t.features.some(f => /Weapon Mastery/i.test(f.name.en)));
  const attacks = inventory.filter(i => i.ref?.kind === 'weapon').sort((a, b) => Number(!!b.equipped) - Number(!!a.equipped)).map(i => {
    const w = r.weapons.find(x => x.id === i.ref!.id)!;
    if (!w) return null;
    const ab = w.properties.includes('Finesse') ? (m.dex > m.str ? 'dex' : 'str') : w.ranged ? 'dex' : 'str';
    const prof = weaponProf(cls, w);
    return { item: i, w, ability: ab, hit: m[ab] + (prof ? pb : 0), prof, dmg: `${w.damage}${m[ab] ? sign(m[ab]) : ''}`, versatile: w.versatile && `${w.versatile}${m[ab] ? sign(m[ab]) : ''}`,
      range: w.range ? `${w.range[0]}/${w.range[1]} ft` : w.properties.includes('Reach') ? '10 ft' : '5 ft', mastery: mastery ? w.mastery : '' };
  }).filter(Boolean) as any[];
  const unarmed = { hit: m.str + pb, dmg: Math.max(1, 1 + m.str) };
  // senses and resistances from species traits («Darkvision … 60 feet», «Resistance to Poison damage»)
  const traitText = (sp?.traits ?? []).map(t => t.html.en).join(' ');
  const dv = traitText.match(/Darkvision with a range of (\d+) feet/i)?.[1];
  const senses = [dv && `Dunkelsicht ${dv} ft`].filter(Boolean) as string[];
  const resist = [...new Set([...traitText.matchAll(/Resistance to ([A-Z][a-z]+) damage/g)].map(x => x[1]))];
  const row = cls?.table.find(t => t.level === lvl) ?? cls?.table[0];
  const castAbility = cls?.spellcasting?.ability;
  return {
    cls, bg, sp, lvl, pb, sc, m, saves, skills, expertise, skillBonus, hpMax, hd, ac, acNote, stealthDis, inventory, attacks, unarmed, senses, resist,
    initiative: m.dex, speed: sp?.speed ?? 30, passive: 10 + skillBonus('perception'),
    passiveInvestigation: 10 + skillBonus('investigation'), passiveInsight: 10 + skillBonus('insight'),
    xpNext: r.xp[lvl] ?? null, xpCur: r.xp[lvl - 1] ?? 0,
    row, slots: row?.slots ?? [],
    // highest spell level available: from the slot table, or the Warlock's Pact Magic slot level
    maxSpellLevel: row?.cols?.['Slot Level'] ? Number(row.cols['Slot Level']) : (row?.slots ?? []).reduce((m, n, i) => (n > 0 ? i + 1 : m), 0),
    pact: row?.cols?.['Slot Level'] ? { slots: Number(row.cols['Spell Slots']), level: Number(row.cols['Slot Level']) } : null,
    cantrips: Number(row?.cols?.Cantrips ?? 0) || 0,
    prepared: Number(row?.cols?.['Prepared Spells'] ?? 0) || 0,
    spell: castAbility ? { ability: castAbility, dc: 8 + pb + m[castAbility], attack: pb + m[castAbility] } : null,
    features: (cls?.table ?? []).filter(t => t.level <= lvl).flatMap(t => t.features.map(f => ({ ...f, level: t.level }))),
    subclass: cls?.subclasses.find(s => s.id === ch.classes?.[0]?.subclass),
  };
}

/** what is still missing before a character counts as complete */
export function missing(r: Rules, ch: any): string[] {
  const d = derive(r, ch);
  const out: string[] = [];
  if (!d.cls) out.push('Klasse');
  if (!d.bg) out.push('Hintergrund');
  if (!d.sp) out.push('Spezies');
  if (!ch.abilities?.base) out.push('Attributswerte');
  if (d.cls && (ch.skills ?? []).length < d.cls.skills.choose) out.push('Fertigkeiten');
  if (d.spell && ((ch.spells?.cantrips ?? []).length < d.cantrips || (ch.spells?.prepared ?? []).length < d.prepared)) out.push('Zauber');
  if (!ch.name?.trim()) out.push('Name');
  return out;
}

export function roll4d6() {
  const d = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => b - a);
  return d[0] + d[1] + d[2];
}
