// Mausritter: builds data/mausritter.json from the rulebook summaries in data/mausritter/*.md.
//   compendium: entries in the same shape as the D&D compendium (kind rule, spell, monster, item), tagged system «Mausritter»
//   rules:      structured data for character creation, the sheet, stat blocks and encounters
// Run: npm run import:mausritter
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'data/mausritter');
const OUT = path.join(ROOT, 'data/mausritter.json');
const SYSTEM = 'Mausritter';

const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const html = src => marked.parse(src, { async: false });
const strip = s => s.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
const files = fs.readdirSync(SRC).filter(f => /^\d\d-.*\.md$/.test(f)).sort();
const read = f => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '');

/** sections of a file: every ### heading (with the ## it sits in); text right under a ## becomes its own section */
function sections(src) {
  const out = [];
  let h2 = '', cur = null;
  const flush = () => { if (cur && cur.body.trim()) out.push({ ...cur, body: cur.body.trim() }); };
  for (const line of src.split('\n')) {
    if (/^# /.test(line) || /^> /.test(line)) continue;
    const m2 = line.match(/^## (.*)/), m3 = line.match(/^### (.*)/);
    if (m2) { flush(); h2 = m2[1].trim(); cur = { h2, title: h2, body: '' }; continue; }
    if (m3) { flush(); cur = { h2, title: m3[1].trim(), body: '' }; continue; }
    if (cur) cur.body += line + '\n';
  }
  flush();
  return out;
}
/** rows of the first markdown table in a text, as arrays of trimmed cells */
function table(src) {
  const rows = src.split('\n').filter(l => /^\|.*\|\s*$/.test(l.trim()));
  return rows.slice(2).map(r => r.trim().slice(1, -1).split('|').map(c => c.trim()));
}
const title = f => read(f).match(/^# (.*)/m)?.[1].trim() ?? f;
const sec = (f, t) => sections(read(f)).find(s => s.title === t || s.title.startsWith(t));

const compendium = [];
const put = (kind, name, body, meta = {}, typeline = '') => {
  const id = `${kind}:mr-${slug(meta.idHint ?? name)}`;
  if (compendium.some(e => e.id === id)) return compendium.find(e => e.id === id);
  delete meta.idHint;
  const e = { id, kind, system: SYSTEM, name: { de: name, en: name }, html: { de: body, en: body }, meta, ...(typeline ? { typeline: { de: typeline, en: typeline } } : {}) };
  compendium.push(e);
  return e;
};

// ---------------- spells (04, table «Liste der Zauber») ----------------
const spells = table(sec('04-magie.md', 'Liste der Zauber').body).map(([roll, name, effect, recharge]) => {
  const body = `<div class="mr-card mr-spell"><h3><a data-ref="spell:mr-${slug(name)}">★ ${name}</a></h3>`
    + `<p><em>Zaubertafel · 3 Anwendungen · 2W8: ${roll}</em></p>`
    + `<p><strong>Effekt.</strong> ${effect.replace(/\[(SUMME|WÜRFEL)\]/g, '<b>[$1]</b>')}</p>`
    + `<p><strong>Aufladen.</strong> ${recharge}</p>`
    + `<p class="muted">Wirken: Tafel in den Pfoten halten, Macht wählen (höchstens freie Anwendungen), Macht × W6 würfeln, für jede 4–6 eine Anwendung markieren. Jede 6: W6 WIL-Schaden, danach WIL-Probe, sonst Entkräftet.</p></div>`;
  const e = put('spell', name, body, { roll: Number(roll), price: 'W6 × 100 Kerne' }, `Zauber · 2W8 ${roll}`);
  return { id: e.id, name, roll: Number(roll), effect, recharge };
});

// ---------------- creatures (08) ----------------
const creatures = [];
const parseAttacks = t => t.split(/,\s*(?=W\d)|\s+oder\s+/).map(a => a.trim()).map(a => { const m = a.match(/W(\d+)\s+(.*)/); return m ? { die: Number(m[1]), name: m[2].trim() } : { die: 0, name: a }; }).filter(a => a.name);
for (const s of sections(read('08-kreaturen.md'))) {
  const first = s.body.split('\n').find(l => l.trim());
  if (!first || !/\d+ TP/.test(first)) {
    if (s.title.startsWith('Geisterkräfte')) { const g = creatures.find(c => c.name === 'Geist'); if (g) g.extra = `#### ${s.title}\n\n${s.body}`; }
    continue;
  }
  const line = strip(first);
  const parts = line.split(' · ').map(x => x.trim());
  const num = re => Number(line.match(re)?.[1] ?? 0);
  const seg = re => parts.find(p => re.test(p))?.replace(re, '').trim() ?? '';
  const attacks = parseAttacks(seg(/^Angriffe?:\s*/));
  const c = {
    name: s.title, hp: num(/(\d+) TP/), str: num(/STÄ (\d+)/), dex: num(/GES (\d+)/), wil: num(/WIL (\d+)/), armour: num(/Rüstung (\d+)/),
    attacks, crit: seg(/^Krit\. Schaden:\s*/), wants: seg(/^Will:\s*/), warband: /Kriegsbundgröße/.test(line),
    traits: parts.filter(p => !/TP,|^Angriffe?:|^Krit\. Schaden:|^Will:|^Kriegsbundgröße$/.test(p) && !/^\d+ TP/.test(p)),
    variants: s.body.split('\n').slice(s.body.split('\n').indexOf(first) + 1).join('\n').trim(),
  };
  c.first = c.traits.some(t => /handelt immer zuerst/.test(t));
  creatures.push(c);
}
export function creatureHtml(c, id) {
  const stat = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const line = (l, v) => (v ? `<p><strong>${l}</strong> ${v}</p>` : '');
  return `<div class="stat-block mr-statblock"><h3><a data-ref="${id}">${c.name}</a></h3>`
    + `<p class="mr-sb-type">${c.warband ? 'Kriegsbundgröße · ' : ''}Kreatur</p>`
    + `<div class="mr-stats">${stat(c.hp, 'TP')}${stat(c.str, 'STÄ')}${stat(c.dex, 'GES')}${stat(c.wil, 'WIL')}${stat(c.armour, 'Rüstung')}</div>`
    + line('Angriff', c.attacks.map(a => (a.die ? `W${a.die} ${a.name}` : a.name)).join(', '))
    + line('Kritischer Schaden', c.crit) + (c.traits.length ? line('Besonderheiten', c.traits.join(' · ')) : '') + line('Will', c.wants)
    + (c.variants ? `<div class="mr-variants">${html(c.variants)}</div>` : '') + (c.extra ? html(c.extra) : '') + '</div>';
}
const metaOf = c => ({ hp: c.hp, str: c.str, dex: c.dex, wil: c.wil, armour: c.armour, attacks: c.attacks, crit: c.crit, warband: c.warband, first: c.first || undefined, type: c.warband ? 'Kriegsbundgröße' : 'Kreatur' });
for (const c of creatures) {
  const id = `monster:mr-${slug(c.name)}`;
  put('monster', c.name, creatureHtml(c, id), metaOf(c), [c.warband && 'Kriegsbundgröße', c.attacks.map(a => (a.die ? `W${a.die} ${a.name}` : a.name)).join(', '), c.wants && `will: ${c.wants}`].filter(Boolean).join(' · '));
}

// ---------------- items (02: cards and price lists, 13: magic swords) ----------------
const CLASS_PRICE = { 'Improvisiert': 1, 'Leicht': 10, 'Mittelschwer': 20, 'Schwer': 40, 'Leicht, Fernkampf': 10, 'Schwer, Fernkampf': 40, 'Geschosse': 0 };
const items = [];
const addItem = it => { const ex = items.find(x => x.name === it.name); if (ex) Object.assign(ex, Object.fromEntries(Object.entries(it).filter(([, v]) => v !== undefined && v !== ''))); else items.push(it); };
const cards = table(sec('02-inventar-und-ausruestung.md', 'Gegenstandskarten').body);
for (const [name, uses, val, cls, slots] of cards) {
  if (/^\(|^★/.test(name)) continue; // blank cards
  const shape = /hoch/.test(slots) ? 'tall' : /breit/.test(slots) ? 'wide' : 'one';
  const armour = /VTD/.test(val) ? Number(val.match(/\d+/)[0]) : undefined;
  const type = armour ? 'armour' : /W\d/.test(val) ? 'weapon' : cls === 'Geschosse' ? 'ammo' : /Fackel|Laterne/.test(name) ? 'light' : name === 'Rationen' ? 'ration' : name === 'Kernbeutel' ? 'purse' : 'gear';
  addItem({ name, type, uses: Number(uses) || 3, dmg: /W\d/.test(val) ? val : undefined, armour, cls: cls !== '–' ? cls : undefined, shape, ranged: /Fernkampf/.test(cls) || undefined,
    price: armour ? (armour && shape === 'wide' ? 150 : 500) : CLASS_PRICE[cls] ?? undefined });
}
addItem({ name: 'Pfeile', price: 5 }); addItem({ name: 'Steine', price: 1 });
addItem({ name: 'Fackeln', price: 10 }); addItem({ name: 'Laterne', price: 50 }); addItem({ name: 'Rationen', price: 5 });
addItem({ name: 'Elektr. Laterne', price: 200, note: 'Mit Batterien aufladbar.' });
for (const t of ['Werkzeuge (Mäuse)', 'Werkzeuge (Menschen)', 'Lichtquellen', 'Bekleidung']) {
  const s = sec('02-inventar-und-ausruestung.md', t);
  const cat = s.title.replace(/\s+—.*/, '');
  for (const [name, price] of table(s.body)) {
    const n0 = name.replace(/ \(6 Anwendungen\)/, '');
    const n = cat === 'Bekleidung' && /^(Ärmlich|Normal|Reich)$/.test(n0) ? `Kleidung, ${n0.toLowerCase()}` : n0;
    if (n === 'Elektrische Laterne') continue;
    addItem({ name: n === 'Fackeln' ? 'Fackeln' : n, type: items.find(x => x.name === n)?.type ?? (/Laterne|Fackel|Öl/.test(n) ? 'light' : 'gear'), uses: 3, shape: 'one', price: Number(price.replace(/\D/g, '')) || undefined, cat });
  }
}
const swords = table(sec('13-schaetze.md', 'Magische Schwerter (W10)').body).map(([n, name, effect]) => ({ n: Number(n), name, effect }));
const curses = table(sec('13-schaetze.md', 'W6 Fluch').body).map(([n, curse, lift]) => ({ n: Number(n), curse, lift }));
const TYPE_LABEL = { weapon: 'Waffe', armour: 'Rüstung', ammo: 'Munition', light: 'Lichtquelle', ration: 'Verpflegung', purse: 'Kernbeutel', gear: 'Ausrüstung', sword: 'Magisches Schwert' };
const itemHtml = (it, id) => `<div class="mr-card mr-item"><h3><a data-ref="${id}">${it.name}</a></h3>`
  + `<p><em>${[TYPE_LABEL[it.type] ?? 'Ausrüstung', it.cls, it.cat].filter(Boolean).join(' · ')}</em></p>`
  + `<div class="mr-card-row"><span class="mr-uses">${'○'.repeat(it.uses ?? 3)}</span>${it.dmg ? `<span class="mr-die">${it.dmg}</span>` : ''}${it.armour ? `<span class="mr-die">${it.armour} VTD</span>` : ''}</div>`
  + `<p>${[it.price !== undefined && `<strong>Preis</strong> ${it.price} Kerne`, `<strong>Plätze</strong> ${it.shape === 'one' ? 1 : `2 (${it.shape === 'tall' ? 'hoch' : 'breit'})`}`].filter(Boolean).join(' · ')}</p>`
  + (it.effect ? `<p><strong>Kraft.</strong> ${it.effect}</p><p class="muted">Eine Anwendung wird nur bei einer gewürfelten 6 markiert. Mit 1 auf W6 verflucht.</p>` : '')
  + (it.type === 'weapon' ? `<p class="muted">Nach jedem Kampf W6: bei 4–6 eine Anwendung markieren. Reparatur 10 % der Kosten pro Anwendung.</p>` : '')
  + (it.note ? `<p>${it.note}</p>` : '') + '</div>';
for (const it of items) {
  const e = put('item', it.name, '', { type: TYPE_LABEL[it.type] ?? 'Ausrüstung', kind: it.type, price: it.price, uses: it.uses, dmg: it.dmg, armour: it.armour, cls: it.cls, shape: it.shape });
  e.html = { de: itemHtml(it, e.id), en: itemHtml(it, e.id) };
  e.typeline = { de: [TYPE_LABEL[it.type] ?? 'Ausrüstung', it.cls, it.dmg, it.price !== undefined && `${it.price} Kerne`].filter(Boolean).join(' · ') };
  e.typeline.en = e.typeline.de;
  it.id = e.id;
}
for (const s of swords) {
  const it = { name: `Magisches Schwert: ${s.name}`, type: 'sword', uses: 3, dmg: 'W6/W8', cls: 'Mittelschwer', shape: 'one', effect: s.effect };
  const e = put('item', it.name, '', { type: 'Magisches Schwert', kind: 'weapon', uses: 3, dmg: it.dmg, cls: it.cls, shape: 'one', magic: true });
  e.html = { de: itemHtml(it, e.id), en: itemHtml(it, e.id) };
  e.typeline = { de: `Magisches Schwert · W10 ${s.n}`, en: `Magisches Schwert · W10 ${s.n}` };
}

// ---------------- conditions (15) ----------------
const conditions = table(sec('15-zustaende.md', 'Zustandskarten').body).filter(r => !/blanko/.test(r[0])).map(([name, effect, recovery]) => ({
  id: slug(name), name, effect: effect.startsWith('–') ? '' : effect, recovery: recovery.replace(/^Nach /, 'nach '),
  rest: /kurzer/.test(recovery) ? 'short' : /langer/.test(recovery) ? 'long' : /kompletter/.test(recovery) ? 'full' : /Mahlzeit/.test(recovery) ? 'meal' : 'other',
}));
// «Betäubt» is used by the spell «Licht» but has no card; kept free-form

// ---------------- rules as compendium entries ----------------
const SKIP = new Set(['Liste der Zauber', 'Gegenstandskarten', 'Zustandskarten']);
for (const f of files) {
  const tag = title(f).replace(/^Regeln: .*/, 'Regeln').replace(/:.*/, '');
  for (const s of sections(read(f))) {
    if (SKIP.has(s.title.replace(/ \(.*/, '')) || SKIP.has(s.title)) continue;
    if (f.startsWith('08-') && creatures.some(c => c.name === s.title || s.title.startsWith('Geisterkräfte'))) continue;
    if (f.startsWith('04-') && s.title.startsWith('Liste der Zauber')) continue;
    if (s.title === s.h2 && s.body.length < 40) continue;
    const name = s.title.replace(/\s*\((Foto gedreht|Tabelle|paraphrasiert)\)/g, '').replace(/\s+—\s+.*$/, '');
    const e = put('rule', name, `<h3>${name}</h3>${html(s.body)}`, { tag, idHint: `${f.slice(0, 2)}-${name}` }, `${tag}${s.title !== s.h2 ? ' · ' + s.h2.replace(/^\d+\.\s*/, '') : ''}`);
    e.meta.tag = tag;
  }
}
for (const c of conditions) put('rule', c.name, `<div class="mr-card mr-cond"><h3>${c.name}</h3><p><em>Zustand · belegt einen Inventarplatz</em></p>${c.effect ? `<p>${c.effect}</p>` : ''}<p><strong>Erholung.</strong> ${c.recovery}</p></div>`, { tag: 'Zustand', idHint: 'zustand-' + c.name }, 'Zustand');

// ---------------- character creation data ----------------
/** a background item text → an inventory item («Dolch (leicht, W6)», «Schild & Lederwams (leichte Rüstung)», «Zauber: Heilung») */
function bgItem(text) {
  const t = text.trim();
  const spell = t.match(/^Zauber:\s*(.*)/);
  if (spell) { const sp = spells.find(x => x.name === spell[1].trim().replace('Verständigung', 'Verständnis')); return { name: `★ ${spell[1].trim()}`, type: 'spell', ref: sp?.id, uses: 3, shape: 'one' }; }
  const hire = t.match(/^Mietling:\s*(.*)/);
  if (hire) return { name: hire[1].trim(), type: 'hireling' };
  if (/leichte Rüstung/.test(t)) return { name: 'Leichte Rüstung', label: t.replace(/ \(.*/, ''), type: 'armour', armour: 1, uses: 3, shape: 'wide', ref: items.find(i => i.name === 'Leichte Rüstung')?.id };
  if (/schwere Rüstung/.test(t)) return { name: t.replace(/ \(.*/, ''), type: 'armour', armour: 1, uses: 3, shape: 'tall', ref: items.find(i => i.name === 'Schwere Rüstung')?.id };
  const w = t.match(/^(.*?) \((leicht|mittelschwer|schwer), (W[\d/W]+)\)/);
  if (w) return { name: w[1], type: 'weapon', dmg: w[3], cls: w[2][0].toUpperCase() + w[2].slice(1), uses: 3, shape: w[2] === 'schwer' ? 'tall' : 'one', ref: items.find(i => i.name === w[1])?.id };
  const ref = items.find(i => i.name === t || i.name === t.replace(/, .*/, ''));
  return { name: t, type: ref?.type === 'light' ? 'light' : 'gear', uses: 3, shape: 'one', ref: ref?.id };
}
const backgrounds = table(sec('01-charaktererschaffung.md', 'Hintergründe').body).map(([hp, pips, name, a, b]) => ({ hp: Number(hp), pips: Number(pips), name, a: bgItem(a), b: bgItem(b) }));
const birthsigns = table(sec('01-charaktererschaffung.md', 'Geburtszeichen').body).map(([n, sign, trait]) => ({ n: Number(n), sign, trait }));
const coat = table(sec('01-charaktererschaffung.md', 'Fell').body);
const lookRows = table(sec('01-charaktererschaffung.md', 'Körperliches Merkmal').body);
const looks = lookRows.flatMap(([n1, t1, n2, t2]) => [{ n: Number(n1), text: t1 }, { n: Number(n2), text: t2 }]).sort((a, b) => a.n - b.n);
const names = table(sec('14-nuetzliche-tabellen.md', 'Geburtsnamen').body).flatMap(r => [r[1], r[3], r[5], r[7]]).filter(Boolean);
const matronyms = table(sec('14-nuetzliche-tabellen.md', 'Matronym').body).flatMap(r => [r[1], r[3]]).filter(Boolean);
// «5+: +5000 je Stufe» becomes level 5 at 11000; the sheet adds 5000 per level beyond
const levels = table(sec('03-regeln.md', 'Stufen').body).map(([lvl, hd, grit, xp], i, all) => ({ level: Number(lvl) || 5, hd: Number(hd.match(/^(\d)/)[1]), grit: Number(grit), xp: /^\+/.test(xp) ? Number(all[i - 1][3].replace(/\D/g, '')) + Number(xp.replace(/\D/g, '')) : Number(xp.replace(/\D/g, '')) || 0 }));
const weaponChoices = items.filter(i => i.type === 'weapon').map(i => ({ id: i.id, name: i.name, dmg: i.dmg, cls: i.cls, shape: i.shape, price: i.price, ranged: !!i.ranged }));
const gear = items.map(i => ({ id: i.id, name: i.name, type: i.type, uses: i.uses ?? 3, dmg: i.dmg, armour: i.armour, cls: i.cls, shape: i.shape ?? 'one', price: i.price, cat: i.cat }));
const hirelings = table(sec('05-mietlinge-kriegsbuende.md', 'Mietlinge anwerben').body).map(([name, count, wage]) => ({ name, count, wage }));
const reaction = table(sec('07-spielleitung.md', 'Einstellung').body).map(([roll, label, q]) => ({ roll, label, q }));

const rules = {
  system: SYSTEM,
  abilities: [{ id: 'str', short: 'STÄ', name: 'Stärke', hint: 'Körperliche Kraft, Zähigkeit' }, { id: 'dex', short: 'GES', name: 'Geschicklichkeit', hint: 'Schnelligkeit, Beweglichkeit' }, { id: 'wil', short: 'WIL', name: 'Willenskraft', hint: 'Geisteskraft, Charisma' }],
  backgrounds, birthsigns, coatColors: coat.map(r => r[1]), coatPatterns: coat.map(r => r[3]), looks, names, matronyms,
  levels, weapons: weaponChoices, gear, conditions, spells, swords, curses, hirelings, reaction, creatures: creatures.map(c => ({ id: `monster:mr-${slug(c.name)}`, ...metaOf(c), name: c.name })),
  /** inventory layout of the sheet (p. 8): two paws, two body slots, six pack slots */
  slots: [
    { id: 'main', label: 'Hauptpfote', r: 0, c: 0 }, { id: 'off', label: 'Nebenpfote', r: 1, c: 0 },
    { id: 'body1', label: 'Körper', r: 0, c: 1 }, { id: 'body2', label: 'Körper', r: 1, c: 1 },
    { id: 'pack1', label: '1', r: 0, c: 2 }, { id: 'pack2', label: '2', r: 0, c: 3 }, { id: 'pack3', label: '3', r: 0, c: 4 },
    { id: 'pack4', label: '4', r: 1, c: 2 }, { id: 'pack5', label: '5', r: 1, c: 3 }, { id: 'pack6', label: '6', r: 1, c: 4 },
  ],
};

fs.writeFileSync(OUT, JSON.stringify({ compendium, rules }, null, 1));
const count = k => compendium.filter(e => e.kind === k).length;
console.log(`mausritter.json: ${count('rule')} Regeln, ${count('spell')} Zauber, ${count('monster')} Kreaturen, ${count('item')} Gegenstände; ${backgrounds.length} Hintergründe, ${conditions.length} Zustände`);
