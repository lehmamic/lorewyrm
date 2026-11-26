// Mausritter on the server: stat blocks, the values a mouse brings into a fight, and the encounter rule of thumb.
// No imports from store.ts (it imports this file); what is needed from there is passed in.
import { marked } from 'marked';

export type MausAttack = { die: number; name: string };
/** what the encounter math reads from a mouse or a creature */
export type MausFighter = { hp: number; str: number; dex: number; wil: number; armour: number; die: number; warband?: boolean };
/** a custom Mausritter stat block (item kind «statblock», sb.system «Mausritter») */
export type MausSb = { system: 'Mausritter'; hp?: number; str?: number; dex?: number; wil?: number; armour?: number; attacks?: string; crit?: string; wants?: string; traits?: string; variants?: string; warband?: boolean; first?: boolean; from?: string };

const esc = (x: any) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** «W10 Biss, W6 Zunge» → [{die:10,name:'Biss'},…]; text without a die is kept as a special attack */
export function parseAttacks(text = ''): MausAttack[] {
  return text.split(/,\s*(?=W\d)|\s+oder\s+|;\s*/).map(a => a.trim()).filter(Boolean)
    .map(a => { const m = a.match(/W(\d+)\s*(.*)/); return m ? { die: Number(m[1]), name: m[2].trim() || 'Angriff' } : { die: 0, name: a }; });
}
export const mausTypeline = (sb: MausSb) => [sb.warband && 'Kriegsbundgröße', sb.attacks, `${sb.hp ?? 0} TP · STÄ ${sb.str ?? 0}`].filter(Boolean).join(' · ');
export function mausStatblockMeta(sb: MausSb) {
  return { hp: Number(sb.hp ?? 3), str: Number(sb.str ?? 9), dex: Number(sb.dex ?? 9), wil: Number(sb.wil ?? 9), armour: Number(sb.armour ?? 0), attacks: parseAttacks(sb.attacks), crit: sb.crit ?? '', warband: !!sb.warband, first: !!sb.first, type: sb.warband ? 'Kriegsbundgröße' : 'Kreatur', system: 'Mausritter' };
}
/** same html shape as the imported Mausritter creatures (scripts/import-mausritter.mjs) */
export function mausStatblockHtml(name: string, sb: MausSb, id?: string) {
  const m = mausStatblockMeta(sb);
  const stat = (v: number, l: string) => `<div><b>${v}</b><span>${l}</span></div>`;
  const line = (l: string, v?: string) => (v?.trim() ? `<p><strong>${l}</strong> ${esc(v)}</p>` : '');
  const md = (v?: string) => (v?.trim() ? marked.parse(v, { async: false }) as string : '');
  return `<div class="stat-block mr-statblock custom-statblock"><h4>${id ? `<a data-ref="${esc(id)}">${esc(name)}</a>` : esc(name)}</h4>`
    + `<p class="mr-sb-type">${sb.warband ? 'Kriegsbundgröße · ' : ''}Kreatur</p>`
    + `<div class="mr-stats">${stat(m.hp, 'TP')}${stat(m.str, 'STÄ')}${stat(m.dex, 'GES')}${stat(m.wil, 'WIL')}${stat(m.armour, 'Rüstung')}</div>`
    + line('Angriff', m.attacks.map(a => (a.die ? `W${a.die} ${a.name}` : a.name)).join(', '))
    + line('Kritischer Schaden', sb.crit) + (sb.first ? '<p><strong>Initiative</strong> handelt immer zuerst (außer überrascht)</p>' : '')
    + (sb.traits?.trim() ? `<div class="mr-traits">${md(sb.traits)}</div>` : '') + line('Will', sb.wants)
    + (sb.variants?.trim() ? `<div class="mr-variants">${md(sb.variants)}</div>` : '') + '</div>';
}

// ---------- a mouse in a fight ----------
const dieOf = (dmg?: string) => Math.max(0, ...String(dmg ?? '').split('/').map(x => Number(x.replace(/\D/g, '')) || 0));
/** values of a Mausritter character for the encounter math: current HP and STR, the best weapon in the paws, worn armour */
export function mausFighter(ch: any): MausFighter {
  const mr = ch.mr ?? {};
  const inv: any[] = mr.inventory ?? [];
  const inPaw = inv.filter(i => i.type === 'weapon' && ['main', 'off'].includes(i.slot));
  const weapons = inPaw.length ? inPaw : inv.filter(i => i.type === 'weapon' && i.slot && i.slot !== 'grit');
  // a medium weapon (W6/W8) does W8 when held with both paws, i.e. the other paw is free
  const otherPawFree = (w: any) => !inv.some(o => o !== w && o.slot === (w.slot === 'main' ? 'off' : 'main'));
  const die = Math.max(6, ...weapons.map(w => (String(w.dmg ?? '').includes('/') ? (otherPawFree(w) ? dieOf(w.dmg) : 6) : dieOf(w.dmg) || 6)));
  const armour = inv.filter(i => i.type === 'armour' && i.slot && i.slot !== 'grit').reduce((n, a) => n + (a.armour ?? 1), 0);
  const v = (k: string, d: number) => Number(mr[k]?.cur ?? mr[k]?.max ?? d);
  return { hp: v('hp', 4), str: v('str', 9), dex: v('dex', 9), wil: v('wil', 9), armour, die };
}
/** a player without a sheet: typical values by level (HP roughly the hit dice) */
const typical = (level: number): MausFighter => ({ hp: [4, 6, 9, 12][Math.min(4, Math.max(1, level)) - 1] + Math.max(0, level - 4), str: 9, dex: 9, wil: 9, armour: 0, die: 6 });

/**
 * Rule of thumb, not from the rulebook (Mausritter has no encounter budget; reaction rolls and morale decide a lot).
 * Attacks always hit, so damage per round is the average weapon die minus the target's armour.
 * A side holds out for its HP plus half its STR (STR damage brings saves and critical damage quickly).
 * Threat = rounds the party needs to beat the enemies ÷ rounds the enemies need to beat the party.
 * Creatures of warband size ignore the damage of single mice and do enhanced damage (W12): only a warband stands against them.
 */
export function mausDifficulty(enc: { combatants: { side: string; statblock: string | null; name: string }[] }, party: { level: number; mr?: MausFighter; name?: string }[], get: (id: string) => any) {
  const avg = (die: number) => (die ? (die + 1) / 2 : 0);
  const foes = enc.combatants.filter(c => c.side === 'enemy').map(c => {
    const m = c.statblock ? get(c.statblock)?.meta : null;
    const die = Math.max(0, ...((m?.attacks ?? []) as MausAttack[]).map(a => a.die));
    return { name: c.name, hp: Number(m?.hp ?? 3), str: Number(m?.str ?? 9), armour: Number(m?.armour ?? 0), die: die || 6, warband: !!m?.warband, wil: Number(m?.wil ?? 9) };
  });
  const allies = enc.combatants.filter(c => c.side === 'ally').map(c => { const m = c.statblock ? get(c.statblock)?.meta : null; return { hp: Number(m?.hp ?? 3), str: Number(m?.str ?? 9), armour: Number(m?.armour ?? 0), die: Math.max(6, ...((m?.attacks ?? []) as MausAttack[]).map(a => a.die)) }; });
  const mice = [...party.map(p => p.mr ?? typical(p.level)), ...allies];
  const notes: string[] = [];
  const base = { system: 'Mausritter', xp: 0, budget: { low: 0, moderate: 0, high: 0 }, levels: party.map(p => p.level), notes };
  if (!foes.length || !mice.length) return { ...base, rating: 'none', threat: 0, partyRounds: 0, enemyRounds: 0 };
  const warband = foes.filter(f => f.warband);
  const avgArmour = (xs: { armour: number }[]) => xs.reduce((n, x) => n + x.armour, 0) / xs.length;
  const foeArmour = avgArmour(foes), miceArmour = avgArmour(mice);
  const partyDmg = warband.length === foes.length ? 0 : mice.reduce((n, m) => n + Math.max(0.5, avg(m.die) - foeArmour), 0);
  const foeDmg = foes.reduce((n, f) => n + Math.max(0.5, (f.warband ? avg(12) : avg(f.die)) - miceArmour), 0);
  const foeTough = foes.filter(f => !f.warband || warband.length === foes.length).reduce((n, f) => n + f.hp + f.str / 2, 0);
  const miceTough = mice.reduce((n, m) => n + m.hp + m.str / 2, 0);
  const partyRounds = partyDmg ? foeTough / partyDmg : Infinity;
  const enemyRounds = miceTough / foeDmg;
  const threat = partyRounds / enemyRounds;
  const rating = !isFinite(threat) ? 'over' : threat <= 0.25 ? 'trivial' : threat <= 0.5 ? 'low' : threat <= 1 ? 'moderate' : threat <= 1.5 ? 'high' : 'over';
  if (warband.length) notes.push(`${warband.map(f => f.name).join(', ')}: Kriegsbundgröße. Schaden einzelner Mäuse wird ignoriert, ihre Angriffe sind verstärkt (W12). Nur ein Kriegsbund, List oder Flucht helfen.`);
  const tough = foes.filter(f => f.armour >= 2);
  if (tough.length) notes.push(`Rüstung ${Math.max(...tough.map(f => f.armour))} bei ${tough.map(f => f.name).join(', ')}: W6-Waffen machen im Schnitt kaum Schaden.`);
  if (foes.some(f => /geist/i.test(f.name))) notes.push('Geister sind nur durch Silber oder magische Waffen verletzbar.');
  notes.push('Moral: Gegner machen eine WIL-Probe, wenn sie klar unterlegen sind, erstmals Attributsschaden nehmen oder Verbündete fallen sehen; misslingt sie, fliehen sie.');
  return { ...base, rating, threat: Math.round(threat * 100) / 100, partyRounds: Math.round(partyRounds * 10) / 10, enemyRounds: Math.round(enemyRounds * 10) / 10 };
}
