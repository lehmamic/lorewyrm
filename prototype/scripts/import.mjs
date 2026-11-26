#!/usr/bin/env node
// Builds data/*.json from the dnd-books repo (compendium EN/DE) and the elarion repo (world + campaign).
// usage: DND_BOOKS=~/Data/Repositories/DnDScrapper ELARION=~/Data/Repositories/elarion node scripts/import.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parse } from 'node-html-parser';
import YAML from 'yaml';
import { marked } from 'marked';

const home = os.homedir();
const BOOKS = process.env.DND_BOOKS ?? path.join(home, 'Data/Repositories/DnDScrapper');
const ELARION = process.env.ELARION ?? path.join(home, 'Data/Repositories/elarion');
const OUT = path.resolve('data');
fs.mkdirSync(OUT, { recursive: true });

const chapter = (book, lang, name) => {
  const f = path.join(BOOKS, 'sources/dndbeyond', book, lang, 'chapters', name + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).html : '';
};
const chapters = (book, lang, re) => {
  const dir = path.join(BOOKS, 'sources/dndbeyond', book, lang, 'chapters');
  return fs.readdirSync(dir).filter(f => re.test(f)).sort().map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).html);
};
const text = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const isUuid = id => /^[0-9a-f]{8}-/.test(id);

// ---------- compendium ----------
/** entries: Map id -> { id, kind, name:{}, meta:{}, html:{}, ddb } */
const entries = new Map();
const ddbMap = new Map(); // "spells/123" -> "spell:Id"

function put(kind, id, lang, name, html, extra = {}) {
  const key = `${kind}:${id}`;
  const e = entries.get(key) ?? { id: key, kind, name: {}, html: {}, meta: {} };
  e.name[lang] = name;
  e.html[lang] = html;
  Object.assign(e.meta, extra.meta ?? {});
  if (extra.typeline) (e.typeline ??= {})[lang] = extra.typeline;
  entries.set(key, e);
  const m = html.match(/dndbeyond\.com\/(spells|monsters|magic-items)\/(\d+)/);
  if (m && lang === 'en') ddbMap.set(`${m[1]}/${m[2]}`, key);
}

function splitH3(html) {
  return html.split(/(?=<h3\b)/).slice(1).map(p => p.split(/<h2\b/)[0]);
}

for (const lang of ['en', 'de']) {
  // spells
  for (const part of splitH3(chapter('phb-2024', lang, 'spell-descriptions'))) {
    const id = part.match(/<h3[^>]*\sid="([^"]+)"/)?.[1];
    if (!id) continue;
    const name = text(part.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)[1]);
    const tl = text(part.match(/<p[^>]*>\s*<em>([\s\S]*?)<\/em>\s*<\/p>/)?.[1] ?? '');
    const meta = {};
    if (lang === 'en') {
      meta.level = /Cantrip/.test(tl) ? 0 : Number(tl.match(/Level (\d)/)?.[1] ?? -1);
      meta.school = tl.match(/(Abjuration|Conjuration|Divination|Enchantment|Evocation|Illusion|Necromancy|Transmutation)/)?.[1];
      meta.classes = (tl.match(/\(([^)]*)\)\s*$/)?.[1] ?? '').split(',').map(s => s.trim()).filter(Boolean);
      meta.concentration = /Duration:<\/strong>\s*(<a[^>]*>)?Concentration/.test(part);
      meta.ritual = /Casting Time:<\/strong>[^<]*Ritual/.test(part);
    }
    put('spell', id, lang, name, part, { meta, typeline: tl });
  }
  // magic items
  for (const part of splitH3(chapter('dmg-2024', lang, 'magic-items-a-z'))) {
    const id = part.match(/<h3[^>]*\sid="([^"]+)"/)?.[1];
    if (!id || isUuid(id)) continue;
    const name = text(part.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)[1]);
    const tl = text(part.match(/<p[^>]*>\s*<em>([\s\S]*?)<\/em>\s*<\/p>/)?.[1] ?? '');
    const meta = {};
    if (lang === 'en') {
      meta.rarity = tl.match(/(Common|Uncommon|Very Rare|Rare|Legendary|Artifact|Varies)/)?.[1];
      meta.attunement = /Attunement/.test(tl);
      meta.type = tl.split(/[,(]/)[0].trim();
    }
    put('item', id, lang, name, part, { meta, typeline: tl });
  }
  // rules glossary
  for (const part of splitH3(chapter('phb-2024', lang, 'rules-glossary'))) {
    const id = part.match(/<h3[^>]*\sid="([^"]+)"/)?.[1];
    if (!id || isUuid(id)) continue;
    const raw = text(part.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)[1]);
    const tag = raw.match(/\[([^\]]+)\]/)?.[1];
    const name = raw.replace(/\s*\[[^\]]+\]/, '');
    put('rule', id, lang, name, part, { meta: lang === 'en' ? { tag } : {}, typeline: tag ?? '' });
  }
  // monsters: every stat block of the monster manual
  for (const html of chapters('mm-2024', lang, /^(monsters-|animals)/)) {
    const root = parse(html);
    for (const sb of root.querySelectorAll('.stat-block')) {
      const h = sb.querySelector('h3, h4');
      if (!h) continue;
      const id = (h.getAttribute('id') ?? '').replace(/StatBlock$/, '');
      if (!id) continue;
      const name = text(h.innerHTML);
      const t = text(sb.innerHTML);
      const typeline = text(sb.querySelector('p')?.innerHTML ?? '');
      const meta = {};
      const cr = t.match(/(?:CR|HG) ([\d/]+) \((?:XP|EP) ([\d.,]+)/);
      if (lang === 'en') {
        meta.cr = cr?.[1];
        meta.xp = cr ? Number(cr[2].replace(/[.,]/g, '')) : 0;
        meta.ac = Number(t.match(/AC (\d+)/)?.[1] ?? 10);
        meta.hp = Number(t.match(/HP (\d+)/)?.[1] ?? 1);
        meta.init = Number(t.match(/Initiative ([+−-]\d+)/)?.[1]?.replace('−', '-') ?? 0);
        meta.type = typeline.split(',')[0];
      }
      put('monster', id, lang, name, sb.outerHTML, { meta, typeline });
    }
  }
}

// rewrite links: dndbeyond -> internal refs, strip noise
function clean(html) {
  return html
    .replace(/\sdata-(content-chunk-id|tooltip-href)="[^"]*"/g, '')
    .replace(/<a href="#[^"]*" aria-hidden="true"><\/a>/g, '')
    .replace(/<a id="[^"]*"><\/a>/g, '')
    .replace(/<img[^>]*>/g, '')
    .replace(/<a\b([^>]*)href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (all, a, href, b, inner) => {
      const m = href.match(/dndbeyond\.com\/(spells|monsters|magic-items)\/(\d+)/);
      if (m && ddbMap.has(`${m[1]}/${m[2]}`)) return `<a data-ref="${ddbMap.get(`${m[1]}/${m[2]}`)}">${inner}</a>`;
      const g = href.match(/rules-glossary#([A-Za-z]+)$/) ?? href.match(/^#([A-Za-z]+)$/);
      if (g && entries.has(`rule:${g[1]}`)) return `<a data-ref="rule:${g[1]}">${inner}</a>`;
      return `<span class="xref">${inner}</span>`;
    });
}
for (const e of entries.values()) for (const l of Object.keys(e.html)) e.html[l] = clean(e.html[l]);

const compendium = [...entries.values()].filter(e => e.name.en || e.name.de);
fs.writeFileSync(path.join(OUT, 'compendium.json'), JSON.stringify(compendium));
const count = k => compendium.filter(e => e.kind === k).length;
console.log(`compendium: ${count('spell')} spells, ${count('monster')} monsters, ${count('item')} items, ${count('rule')} rules`);

// XP budget per character (DMG 2024)
{
  const h = chapter('dmg-2024', 'en', 'creating-adventures');
  const t = h.slice(h.indexOf('id="XPBudgetperCharacter"'), h.indexOf('id="XPBudgetperCharacter"') + 6000);
  const rows = [...t.matchAll(/<tr>\s*<td>(\d+)<\/td>\s*<td>([\d,]+)<\/td>\s*<td>([\d,]+)<\/td>\s*<td>([\d,]+)<\/td>/g)]
    .map(r => r.slice(1).map(x => Number(x.replace(/,/g, ''))));
  fs.writeFileSync(path.join(OUT, 'xp-budget.json'), JSON.stringify(Object.fromEntries(rows.map(([l, lo, mo, hi]) => [l, { low: lo, moderate: mo, high: hi }]))));
}

// ---------- world (elarion wiki) ----------
const WORLD = path.join(ELARION, 'src/content/world');
const CAMP = path.join(ELARION, 'campaigns');

function frontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  return m ? [YAML.parse(m[1]) ?? {}, src.slice(m[0].length)] : [{}, src];
}
function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

/** markdown -> html with relative .md links turned into refs (resolver maps an absolute file path to a ref) */
function md(src, file, resolve) {
  const html = marked.parse(src, { async: false });
  return html.replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, (all, href, inner) => {
    if (/^https?:/.test(href)) return `<a href="${href}" target="_blank" rel="noreferrer">${inner}</a>`;
    const target = path.resolve(path.dirname(file), decodeURIComponent(href.split('#')[0]));
    const ref = resolve(target);
    return ref ? `<a data-ref="${ref}">${inner}</a>` : `<span class="xref">${inner}</span>`;
  });
}

const worldId = f => { const r = path.relative(WORLD, f).replace(/(\.en)?\.md$/, '').replace(/\/index$/, ''); return 'world:' + (r === '' ? 'index' : r); };
const world = new Map();
/** Elarion still uses a few old category keys; the prototype uses the world-builder keys */
const CATEGORY_ALIAS = { generic: 'general', character: 'person', naturallaw: 'natural-law', report: 'session-report' };
for (const f of walk(WORLD).filter(f => f.endsWith('.md') && !path.basename(f).startsWith('_'))) {
  const lang = f.endsWith('.en.md') ? 'en' : 'de';
  const [fm, body] = frontmatter(fs.readFileSync(f, 'utf8'));
  const id = worldId(f) || 'world:index';
  const a = world.get(id) ?? { id, kind: 'world', name: {}, html: {}, meta: {}, description: {}, aliases: {} };
  a.name[lang] = fm.title ?? path.basename(f, '.md');
  a.description[lang] = fm.description ?? '';
  a.aliases[lang] = fm.aliases ?? [];
  a.meta = { ...a.meta, category: CATEGORY_ALIAS[fm.category] ?? fm.category, status: fm.status, tags: fm.tags ?? [], path: path.relative(WORLD, f).replace(/(\.en)?\.md$/, '') };
  a.parent = id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : (id === 'world:index' ? null : 'world:index');
  a._src = { ...(a._src ?? {}), [lang]: [f, body] };
  world.set(id, a);
}
const resolveWorld = target => {
  const id = worldId(target.endsWith('.md') ? target : path.join(target, 'index.md')) || 'world:index';
  return world.has(id) ? id : null;
};
for (const a of world.values()) {
  for (const [lang, [f, body]] of Object.entries(a._src)) { a.html[lang] = md(body, f, resolveWorld); (a.md ??= {})[lang] = body; }
  delete a._src;
}
fs.writeFileSync(path.join(OUT, 'world.json'), JSON.stringify([...world.values()]));
console.log(`world: ${world.size} articles`);

// ---------- campaign ----------
const monstersByEn = new Map(compendium.filter(e => e.kind === 'monster').map(e => [e.name.en?.toLowerCase(), e.id]));
const itemsByEn = new Map(compendium.filter(e => e.kind === 'item').map(e => [e.name.en?.toLowerCase(), e.id]));
const docs = new Map(); // abs path -> doc
const docId = f => 'doc:' + path.relative(CAMP, f).replace(/\.md$/, '');
const resolveCamp = target => {
  if (target.startsWith(WORLD)) return resolveWorld(target);
  return fs.existsSync(target) && target.endsWith('.md') ? docId(target) : null;
};
const titleOf = src => src.match(/^# (.+)$/m)?.[1]?.trim();

function parseNpcs(src, phaseId) {
  const npcs = [];
  let group = '';
  for (const block of src.split(/\n(?=##+ )/)) {
    const h = block.match(/^(##+) (.+)/);
    if (!h) continue;
    if (h[1] === '##') { group = h[2].trim(); continue; }
    if (h[1] !== '###') continue;
    const fields = {};
    for (const m of block.matchAll(/^- \*\*([^:*]+):\*\*\s*(.+)$/gm)) fields[m[1].trim()] = m[2].trim();
    const role = block.match(/^\*([^*].*?)\*\s*$/m)?.[1];
    const name = h[2].trim();
    const sbName = (fields['Statblock'] ?? '').split('.')[0].trim();
    npcs.push({
      id: 'npc:' + name.toLowerCase().replace(/[^a-zäöüß0-9]+/g, '-').replace(/^-|-$/g, ''),
      kind: 'npc', name: { de: name, en: name }, group, role, phase: phaseId,
      location: fields['Ort'], appearance: fields['Aussehen'], background: fields['Hintergrund'],
      motivation: fields['Motivation'], relations: fields['Beziehungen'], secret: fields['Verbirgt'],
      rumors: fields['Gerüchte'], statblockText: fields['Statblock'],
      statblock: monstersByEn.get(sbName.toLowerCase()) ?? null, relationIds: [],
    });
  }
  return npcs;
}

function parseEncounters(src, docRef) {
  const encs = [];
  const lines = src.split('\n');
  let heading = '';
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^#{2,4} (.+)/);
    if (h) heading = h[1].trim();
    if (!/^\| (Gegner|Verbündeter) \| Statblock/.test(lines[i])) continue;
    const ally = lines[i].startsWith('| Verbündeter');
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j++) {
      const c = lines[j].split('|').slice(1, -1).map(s => s.trim());
      const name = c[0].replace(/\*\*/g, '');
      if (/kein Statblock/.test(c[1])) continue;
      const guess = [c[1].split(',')[0], name.replace(/\s+\d+$/, '')].map(s => s.trim().toLowerCase());
      const statblock = guess.map(g => monstersByEn.get(g)).find(Boolean) ?? null;
      const loot = c[3] && !/^keine?$/.test(c[3]) ? c[3].split(',').map(s => s.replace(/\*\*/g, '').trim()).filter(Boolean) : [];
      rows.push({ name, statblock, side: ally ? 'ally' : 'enemy', loot: loot.map(l => ({ text: l, ref: itemsByEn.get(l.toLowerCase()) ?? null })), note: c[4] ?? '' });
    }
    const prev = encs.find(e => e.title === heading && e.doc === docRef);
    if (prev) prev.combatants.push(...rows);
    else if (rows.length) encs.push({ id: 'enc:' + docRef.slice(4).replace(/\//g, '-') + '-' + encs.length, title: heading, doc: docRef, combatants: rows });
  }
  return encs;
}

const campaign = { id: 'campaign:elarion', title: '', docs: [], arcs: [] };
const npcs = [];
const encounters = [];
function readDoc(f, extra = {}) {
  const src = fs.readFileSync(f, 'utf8');
  const d = { id: docId(f), kind: 'doc', name: { de: titleOf(src) ?? path.basename(f, '.md') }, html: {}, type: extra.type ?? 'doc', file: path.relative(CAMP, f) };
  docs.set(f, { d, src });
  return d;
}
const kampagne = path.join(CAMP, 'kampagne.md');
campaign.title = titleOf(fs.readFileSync(kampagne, 'utf8')).replace(/^Kampagnenstruktur:\s*/, '');
campaign.docs.push(readDoc(kampagne, { type: 'overview' }).id, readDoc(path.join(CAMP, 'weltwissen-geheim.md'), { type: 'secret' }).id);
for (const arcDir of fs.readdirSync(CAMP).filter(d => d.startsWith('arc-')).sort()) {
  const ap = path.join(CAMP, arcDir);
  const over = path.join(ap, '00-uebersicht.md');
  const arc = { id: 'arc:' + arcDir, title: titleOf(fs.readFileSync(over, 'utf8')), docs: [], phases: [] };
  for (const f of fs.readdirSync(ap).filter(f => f.endsWith('.md')).sort()) arc.docs.push(readDoc(path.join(ap, f), { type: f.includes('plot') ? 'plot' : f.includes('stand') ? 'log' : 'overview' }).id);
  for (const ph of fs.readdirSync(ap).filter(d => d.startsWith('phase-')).sort()) {
    const pp = path.join(ap, ph);
    const phase = { id: 'phase:' + arcDir + '/' + ph, title: ph.replace(/^phase-\d+-/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), parts: [], quests: [], places: [], npcs: [] };
    for (const f of fs.readdirSync(pp).filter(f => f.endsWith('.md')).sort()) {
      const abs = path.join(pp, f);
      if (f === 'besetzung.md') {
        const list = parseNpcs(fs.readFileSync(abs, 'utf8'), phase.id);
        npcs.push(...list); phase.npcs.push(...list.map(n => n.id));
        readDoc(abs, { type: 'cast' });
        continue;
      }
      const type = f.startsWith('quest-') ? 'quest' : f.startsWith('ort-') ? 'place' : 'part';
      const d = readDoc(abs, { type });
      (type === 'quest' ? phase.quests : type === 'place' ? phase.places : phase.parts).push(d.id);
      const encs = parseEncounters(fs.readFileSync(abs, 'utf8'), d.id);
      encounters.push(...encs.map(e => ({ ...e, phase: phase.id })));
    }
    const t = phase.parts.length && docs.get(path.join(CAMP, phase.parts[0].slice(4) + '.md'))?.d.name.de;
    if (t) phase.title = t.replace(/^Phase \d+(, Teil \d+)?:\s*/, '');
    phase.title = `${ph.match(/phase-(\d+)/)[1].replace(/^0/, '')}: ${phase.title}`;
    arc.phases.push(phase);
  }
  campaign.arcs.push(arc);
}
// relationships between NPCs: other NPC names mentioned in "Beziehungen"/"Verbirgt"
for (const n of npcs) {
  const txt = `${n.relations ?? ''} ${n.secret ?? ''} ${n.motivation ?? ''}`;
  n.relationIds = npcs.filter(o => o !== n && (txt.includes(o.name.de) || txt.includes(o.name.de.split(' ')[0] + ' ') && o.name.de.split(' ')[0].length > 4)).map(o => o.id);
}
for (const { d, src } of docs.values()) { d.md = { de: src.replace(/^# .+\n/, '') }; d.html.de = md(d.md.de, path.join(CAMP, d.file), resolveCamp); }
fs.writeFileSync(path.join(OUT, 'campaign.json'), JSON.stringify({ campaign, docs: [...docs.values()].map(x => x.d), npcs, encounters }));
console.log(`campaign: ${campaign.arcs.length} arcs, ${docs.size} docs, ${npcs.length} npcs, ${encounters.length} encounters`);
