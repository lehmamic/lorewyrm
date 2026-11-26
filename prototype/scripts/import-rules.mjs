#!/usr/bin/env node
// Builds data/rules.json for character creation from the PHB 2024 markdown in dnd-books (EN + DE).
// EN and DE are paired by their anchor ids (e.g. `#Noble`, `#Level1Rage`), which are identical in both languages.
// usage: DND_BOOKS=~/Data/Repositories/DnDScrapper node scripts/import-rules.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { marked } from 'marked';

const BOOKS = process.env.DND_BOOKS ?? path.join(os.homedir(), 'Data/Repositories/DnDScrapper');
const MD = lang => path.join(BOOKS, 'books/phb-2024', lang, 'md');
const read = (lang, f) => fs.readFileSync(path.join(MD(lang), f), 'utf8').split('\n');
const OUT = path.resolve('data/rules.json');
const warnings = [];
const warn = m => warnings.push(m);

// ---------- markdown helpers ----------
/** headings look like `### [](file.md#Anchor)Title` */
const HEAD = /^(#{1,6}) \[\]\([^#)]*#([^)]+)\)(.*)$/;
function headings(lines) {
  const out = [];
  lines.forEach((l, i) => { const m = l.match(HEAD); if (m) out.push({ i, depth: m[1].length, id: m[2], title: m[3].trim() }); });
  return out;
}
/** lines after heading h up to (not incl.) the next heading with depth <= maxDepth */
function section(lines, hs, h, maxDepth = h.depth) {
  const next = hs.find(x => x.i > h.i && x.depth <= maxDepth);
  return lines.slice(h.i + 1, next ? next.i : lines.length);
}
const plainLinks = s => s
  .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '')       // linked images
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')                     // images
  .replace(/\[\]\([^)]*\)/g, '')                            // empty heading anchors
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');                 // links → text
const text = s => plainLinks(s).replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
/** clean a block of markdown and render it; drops anchors, image/credit lines and separators */
function html(lines) {
  const md = lines
    .filter(l => !/^<a id="[^"]*"><\/a>$/.test(l.trim()) && !/!\[/.test(l) && l.trim() !== '***')
    .map(plainLinks)
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return md ? marked.parse(md, { async: false }) : '';
}
/** rows of the first markdown table in lines (cells trimmed), skipping the --- separator */
function table(lines, from = 0) {
  const rows = [];
  let i = lines.findIndex((l, k) => k >= from && l.trim().startsWith('|'));
  if (i < 0) return { rows, end: from };
  for (; i < lines.length && lines[i].trim().startsWith('|'); i++) {
    const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    if (cells.every(c => /^-+$/.test(c))) continue;
    rows.push(cells);
  }
  return { rows, end: i };
}
const byId = (hs, id) => hs.find(h => h.id === id);
/** German feature headings read «3. Stufe: Name» or «Stufe 3: Name» */
const deFeatureName = t => t.replace(/^(?:Stufe \d+|\d+\.\s*Stufe):\s*/, '');

// ---------- abilities & skills ----------
const ABILITIES = [
  ['str', 'Strength', 'Stärke'], ['dex', 'Dexterity', 'Geschicklichkeit'], ['con', 'Constitution', 'Konstitution'],
  ['int', 'Intelligence', 'Intelligenz'], ['wis', 'Wisdom', 'Weisheit'], ['cha', 'Charisma', 'Charisma'],
];
const abilityOf = name => ABILITIES.find(a => a[1].toLowerCase() === name.toLowerCase().trim() || a[2].toLowerCase() === name.toLowerCase().trim())?.[0];
const abilityList = s => text(s).split(/,| and | or | und | oder /).map(x => abilityOf(x)).filter(Boolean);

// German 2024 PHB names as fallback; overwritten by names paired from the books' own skill lists below
const SKILLS = [
  ['acrobatics', 'dex', 'Acrobatics', 'Akrobatik'], ['animal-handling', 'wis', 'Animal Handling', 'Mit Tieren umgehen'],
  ['arcana', 'int', 'Arcana', 'Arkane Kunde'], ['athletics', 'str', 'Athletics', 'Athletik'], ['deception', 'cha', 'Deception', 'Täuschen'],
  ['history', 'int', 'History', 'Geschichte'], ['insight', 'wis', 'Insight', 'Motiv erkennen'], ['intimidation', 'cha', 'Intimidation', 'Einschüchtern'],
  ['investigation', 'int', 'Investigation', 'Nachforschungen'], ['medicine', 'wis', 'Medicine', 'Heilkunde'], ['nature', 'int', 'Nature', 'Naturkunde'],
  ['perception', 'wis', 'Perception', 'Wahrnehmung'], ['performance', 'cha', 'Performance', 'Auftreten'], ['persuasion', 'cha', 'Persuasion', 'Überzeugen'],
  ['religion', 'int', 'Religion', 'Religion'], ['sleight-of-hand', 'dex', 'Sleight of Hand', 'Fingerfertigkeit'], ['stealth', 'dex', 'Stealth', 'Heimlichkeit'],
  ['survival', 'wis', 'Survival', 'Überlebenskunst'],
].map(([id, ability, en, de]) => ({ id, ability, name: { en, de } }));
const skillByEn = n => SKILLS.find(s => s.name.en.toLowerCase() === n.toLowerCase().trim())?.id;
/** the skill names inside a cell, in order (link texts) */
const linkTexts = s => [...s.matchAll(/\[([^\]]+)\]\([^)]*\)/g)].map(m => m[1].trim());
function pairSkills(enCell, deCell) {
  const en = linkTexts(enCell), de = linkTexts(deCell);
  if (en.length !== de.length) return;
  en.forEach((n, i) => { const s = SKILLS.find(x => x.name.en === n); if (s && de[i]) s.name.de = de[i]; });
}

// ---------- equipment options "(A) ...; or (B) 50 GP" ----------
function equipment(enCell, deCell) {
  const split = cell => {
    const parts = [...plainLinks(cell).matchAll(/\(([A-Z])\)\s*(.*?)(?=(?:;?\s*(?:or|oder)\s*)?\([A-Z]\)|$)/g)];
    return parts.map(m => ({ label: m[1], text: m[2].replace(/[;,]?\s*$/, '').replace(/[*_]/g, '').trim() }));
  };
  const en = split(enCell), de = split(deCell);
  return en.map((o, i) => ({ label: o.label, text: { en: o.text, de: de[i]?.text ?? '' }, gp: Number((o.text.match(/([\d,]+)\s*GP\s*$/) ?? o.text.match(/([\d,]+)\s*GP/) ?? [, '0'])[1].replace(/,/g, '')) }));
}

// ---------- classes ----------
function parseClasses() {
  // the source has one subclass spell table at heading level 4 (Oath of the Ancients Spells); demote such headings to 5
  const demote = lines => lines.map(l => (/^#### \[\]\([^)]*\)(?!Level \d)[^#]* Spells$/.test(l) ? '#' + l : l));
  const L = { en: demote(read('en', 'character-classes.md')), de: demote(read('de', 'character-classes.md')) };
  const H = { en: headings(L.en), de: headings(L.de) };
  const classHeads = H.en.filter(h => h.depth === 2 && byId(H.en, `Core${h.id}Traits`));
  return classHeads.map(ch => {
    const id = ch.id;
    const deHead = byId(H.de, id);
    const core = {};
    for (const lang of ['en', 'de']) {
      const h = byId(H[lang], `Core${id}Traits`);
      core[lang] = table(section(L[lang], H[lang], h)).rows;
    }
    const enRows = core.en, deRows = core.de;
    const row = label => { const i = enRows.findIndex(r => r[0].toLowerCase().startsWith(label)); return i < 0 ? null : { en: enRows[i][1], de: deRows[i]?.[1] ?? '' }; };
    const primary = row('primary ability'), hd = row('hit point die'), saves = row('saving throw'), skills = row('skill proficiencies'),
      weapons = row('weapon proficiencies'), armor = row('armor training'), tools = row('tool proficiencies'), equip = row('starting equipment');
    if (skills) pairSkills(skills.en, skills.de);
    const anySkills = skills && /any\s+(\d+)/i.exec(text(skills.en));
    const chooseN = skills && (/Choose (\d+)/i.exec(skills.en)?.[1] ?? anySkills?.[1]);
    const skillFrom = anySkills ? SKILLS.map(s => s.id) : linkTexts(skills?.en ?? '').map(skillByEn).filter(Boolean);

    // features table
    const tables = {};
    for (const lang of ['en', 'de']) {
      const h = byId(H[lang], `${id}Features`);
      tables[lang] = h ? table(section(L[lang], H[lang], h)).rows : [];
    }
    const headerIdx = tables.en.findIndex(r => r[0] === 'Level');
    const header = tables.en[headerIdx] ?? [];
    const slotCols = header.map((c, i) => (/^\d$/.test(c) ? i : -1)).filter(i => i >= 0);
    const fixed = new Set(['Level', 'Proficiency Bonus', 'Class Features']);
    const colIdx = header.map((c, i) => (!fixed.has(c) && !/^\d$/.test(c) ? i : -1)).filter(i => i >= 0);
    const deBody = tables.de.filter(r => /^\d+$/.test(r[0]));
    const tbl = tables.en.slice(headerIdx + 1).filter(r => /^\d+$/.test(r[0])).map((r, k) => {
      const deRow = deBody.find(x => x[0] === r[0]) ?? deBody[k] ?? [];
      const ids = [...r[2].matchAll(/\[([^\]]+)\]\([^#)]*#([^)]+)\)/g)];
      const deNames = Object.fromEntries([...(deRow[2] ?? '').matchAll(/\[([^\]]+)\]\([^#)]*#([^)]+)\)/g)].map(m => [m[2], m[1]]));
      const features = ids.map(m => ({ id: m[2], name: { en: m[1], de: deNames[m[2]] ?? m[1] } }));
      const bare = text(r[2].replace(/\[[^\]]+\]\([^)]*\)/g, '')).replace(/^[,\s—-]+|[,\s—-]+$/g, '');
      if (bare && bare !== '—') features.push(...bare.split(/,\s*/).filter(x => x && x !== '—').map(n => ({ id: '', name: { en: n, de: n } })));
      return {
        level: Number(r[0]), pb: Number(r[1].replace('+', '')), features,
        cols: Object.fromEntries(colIdx.map(i => [header[i], r[i] ?? ''])),
        slots: slotCols.length ? slotCols.map(i => (/^\d+$/.test(r[i]) ? Number(r[i]) : 0)) : [],
      };
    });
    if (tbl.length !== 20) warn(`${id}: features table has ${tbl.length} rows`);

    // class features ("#### Level N: Name") up to the subclasses section
    const subH = byId(H.en, `${id}Subclasses`);
    const enFeat = H.en.filter(h => h.depth === 4 && h.i > ch.i && (!subH || h.i < subH.i) && /^Level \d+:/.test(h.title));
    const features = {};
    let spellcasting;
    for (const h of enFeat) {
      const dh = byId(H.de, h.id);
      const enBody = section(L.en, H.en, h);
      features[h.id] = {
        name: { en: h.title.replace(/^Level \d+:\s*/, ''), de: dh ? deFeatureName(dh.title) : '' },
        level: Number(h.title.match(/^Level (\d+)/)[1]),
        html: { en: html(enBody), de: dh ? html(section(L.de, H.de, dh)) : '' },
      };
      const sc = enBody.join('\n').match(/Spellcasting Ability\.\*\*\*\s*(\w+) is (?:your|the) spellcasting ability/);
      if (sc && !spellcasting) spellcasting = { ability: abilityOf(sc[1]) };
    }

    // subclasses
    const subclasses = [];
    if (subH) {
      const nextClass = H.en.find(h => h.i > subH.i && h.depth <= 2);
      const subs = H.en.filter(h => h.depth === 4 && h.i > subH.i && (!nextClass || h.i < nextClass.i));
      for (const sh of subs) {
        const dsh = byId(H.de, sh.id);
        const body = section(L.en, H.en, sh);
        const firstFeat = body.findIndex(l => /^##### /.test(l));
        const intro = firstFeat < 0 ? body : body.slice(0, firstFeat);
        let deIntro = [];
        if (dsh) { const b = section(L.de, H.de, dsh); const f = b.findIndex(l => /^##### /.test(l)); deIntro = f < 0 ? b : b.slice(0, f); }
        const feats = H.en.filter(h => h.depth === 5 && h.i > sh.i && h.i < sh.i + 1 + body.length && /^Level \d+:/.test(h.title)).map(fh => {
          const dfh = byId(H.de, fh.id);
          return {
            id: fh.id, level: Number(fh.title.match(/^Level (\d+)/)[1]),
            name: { en: fh.title.replace(/^Level \d+:\s*/, ''), de: dfh ? deFeatureName(dfh.title) : '' },
            html: { en: html(section(L.en, H.en, fh)), de: dfh ? html(section(L.de, H.de, dfh)) : '' },
          };
        });
        subclasses.push({ id: sh.id, name: { en: sh.title, de: dsh?.title ?? sh.title }, html: { en: html(intro), de: html(deIntro) }, features: feats });
      }
    }

    const c = {
      id, name: { en: ch.title, de: deHead?.title ?? ch.title },
      primary: primary ? abilityList(primary.en) : [],
      hitDie: Number(hd?.en.match(/D(\d+)/i)?.[1] ?? 0),
      saves: saves ? abilityList(saves.en) : [],
      skills: { choose: Number(chooseN ?? 0), from: skillFrom },
      weapons: { en: text(weapons?.en ?? ''), de: text(weapons?.de ?? '') },
      armor: { en: text(armor?.en ?? ''), de: text(armor?.de ?? '') },
      ...(tools ? { tools: { en: text(tools.en), de: text(tools.de) } } : {}),
      equipment: equip ? equipment(equip.en, equip.de) : [],
      ...(spellcasting ? { spellcasting } : {}),
      columns: colIdx.map(i => header[i]),
      table: tbl, features, subclasses,
    };
    if (!c.hitDie) warn(`${id}: no hit die`);
    if (c.saves.length !== 2) warn(`${id}: saves ${c.saves}`);
    if (!c.skills.choose || !c.skills.from.length) warn(`${id}: skills not parsed`);
    if (!c.equipment.length) warn(`${id}: equipment not parsed`);
    if (!c.name.de) warn(`${id}: no German name`);
    return c;
  });
}

// ---------- origins: backgrounds & species ----------
function parseOrigins() {
  const L = { en: read('en', 'character-origins.md'), de: read('de', 'character-origins.md') };
  const H = { en: headings(L.en), de: headings(L.de) };
  const bgSec = byId(H.en, 'BackgroundDescriptions'), spSec = byId(H.en, 'SpeciesDescriptions');

  // backgrounds: five bold fields in fixed order, then the description
  const fields = lines => lines.filter(l => /^\*\*[^*]+:\*\*/.test(l)).map(l => l.replace(/^\*\*[^*]+:\*\*\s*/, ''));
  const backgrounds = H.en.filter(h => h.depth === 3 && h.i > bgSec.i && h.i < spSec.i).map(h => {
    const dh = byId(H.de, h.id);
    const en = section(L.en, H.en, h), de = dh ? section(L.de, H.de, dh) : [];
    const [abil, feat, skills, tool, equip] = fields(en);
    const deF = fields(de);
    const featId = feat?.match(/feats\.md#([^)]+)\)/)?.[1] ?? '';
    const desc = l => l.filter(x => !/^\*\*[^*]+:\*\*/.test(x));
    const skillIds = linkTexts(skills ?? '').map(skillByEn);
    if (skills && deF[2]) pairSkills(skills, deF[2]);
    const b = {
      id: h.id, name: { en: h.title, de: dh?.title ?? h.title },
      abilities: abilityList(abil ?? ''),
      feat: { id: featId, name: { en: text(feat ?? '').replace(/\s*\(see chapter 5\)\s*$/i, ''), de: text(deF[1] ?? '').replace(/\s*\(siehe Kapitel 5\)\s*$/i, '') } },
      skills: skillIds.filter(Boolean),
      tool: { en: text(tool ?? ''), de: text(deF[3] ?? '') },
      equipment: equipment(equip ?? '', deF[4] ?? ''),
      html: { en: html(desc(en)), de: html(desc(de)) },
    };
    if (b.abilities.length !== 3) warn(`background ${h.id}: abilities ${b.abilities}`);
    if (b.skills.length !== 2 || skillIds.includes(undefined)) warn(`background ${h.id}: skills ${linkTexts(skills ?? '')}`);
    if (!featId) warn(`background ${h.id}: no feat`);
    return b;
  });

  // species: intro, then "#### XTraits" with type, size, speed and ***Trait.*** paragraphs
  const species = H.en.filter(h => h.depth === 3 && h.i > spSec.i).map(h => {
    const dh = byId(H.de, h.id);
    const trH = byId(H.en, `${h.id}Traits`), dtrH = byId(H.de, `${h.id}Traits`);
    const intro = lang => { const hh = lang === 'en' ? h : dh; if (!hh) return []; const b = section(L[lang], H[lang], hh, 3); const t = b.findIndex(l => HEAD.test(l)); return t < 0 ? b : b.slice(0, t); };
    const traitBlock = (lang, th) => (th ? section(L[lang], H[lang], th, 3) : []);
    const en = traitBlock('en', trH), de = traitBlock('de', dtrH);
    const field = (lines, i) => lines.filter(l => /^\*\*[^*]+:\*\*/.test(l))[i]?.replace(/^\*\*[^*]+:\*\*\s*/, '') ?? '';
    const traits = lines => {
      const out = [];
      let cur = null;
      for (const l of lines) {
        // EN writes ***Name.***, DE writes ***Name:***
        const m = l.match(/^\*\*\*([^*]+?)[.:]\*\*\*\s*(.*)$/);
        if (m) { cur = { name: m[1].trim(), lines: [l.replace(/^\*\*\*[^*]+?[.:]\*\*\*\s*/, '')] }; out.push(cur); }
        else if (cur) cur.lines.push(l);
      }
      return out.map(t => ({ name: t.name, html: html(t.lines) }));
    };
    const enT = traits(en), deT = traits(de);
    const speedEn = text(field(en, 2));
    const s = {
      id: h.id, name: { en: h.title, de: dh?.title ?? h.title },
      creatureType: { en: text(field(en, 0)), de: text(field(de, 0)) },
      size: { en: text(field(en, 1)), de: text(field(de, 1)) },
      speed: Number(speedEn.match(/(\d+)\s*feet/)?.[1] ?? 0),
      html: { en: html(intro('en')), de: html(intro('de')) },
      traits: enT.map((t, i) => ({ name: { en: t.name, de: deT[i]?.name ?? '' }, html: { en: t.html, de: deT[i]?.html ?? '' } })),
    };
    if (!s.speed) warn(`species ${h.id}: speed «${speedEn}»`);
    if (!s.traits.length) warn(`species ${h.id}: no traits`);
    if (enT.length !== deT.length) warn(`species ${h.id}: ${enT.length} EN vs ${deT.length} DE traits`);
    return s;
  });
  return { backgrounds, species };
}

// ---------- feats ----------
function parseFeats() {
  const L = { en: read('en', 'feats.md'), de: read('de', 'feats.md') };
  const H = { en: headings(L.en), de: headings(L.de) };
  const cats = [['OriginFeats', 'origin'], ['GeneralFeats', 'general'], ['FightingStyleFeats', 'fighting-style'], ['EpicBoonFeats', 'epic-boon']];
  const out = [];
  for (const [secId, category] of cats) {
    const sec = byId(H.en, secId);
    const next = H.en.find(h => h.i > sec.i && h.depth <= 2);
    for (const h of H.en.filter(x => x.depth === 3 && x.i > sec.i && (!next || x.i < next.i))) {
      const dh = byId(H.de, h.id);
      const body = (lang, hh) => section(L[lang], H[lang], hh, 3);
      const en = body('en', h), de = dh ? body('de', dh) : [];
      const catLine = lines => lines.find(l => /^\*[^*].*\*$/.test(l.trim())) ?? '';
      const prereq = l => l.match(/\((?:Prerequisite|Voraussetzung):\s*([^)]*)\)/)?.[1]?.trim();
      const pe = prereq(catLine(en)), pd = prereq(catLine(de));
      const rest = lines => { const c = lines.indexOf(catLine(lines)); return c < 0 ? lines : lines.slice(c + 1); };
      out.push({
        id: h.id, name: { en: h.title, de: dh?.title ?? h.title }, category,
        ...(pe ? { prerequisite: { en: pe, de: pd ?? '' } } : {}),
        ...(en.some(l => /^\*\*\*Repeatable\.\*\*\*/.test(l)) ? { repeatable: true } : {}),
        html: { en: html(rest(en)), de: html(rest(de)) },
      });
    }
  }
  return out;
}

// ---------- creating a character: point buy & XP ----------
function parseCreation() {
  const L = read('en', 'creating-a-character.md');
  const H = headings(L);
  const pc = table(section(L, H, byId(H, 'AbilityScorePointCosts'))).rows.filter(r => /^\d+$/.test(r[0]));
  const costs = Object.fromEntries(pc.map(r => [r[0], Number(r[1])]));
  const budget = Number(L.join('\n').match(/You have (\d+) points to spend/)?.[1] ?? 0);
  const adv = table(section(L, H, byId(H, 'CharacterAdvancement'))).rows.filter(r => /^\d+$/.test(r[0]));
  const xp = adv.map(r => Number(r[1].replace(/,/g, '')));
  if (budget !== 27) warn(`point buy budget ${budget}`);
  if (xp.length !== 20) warn(`xp table has ${xp.length} rows`);
  return { pointBuy: { budget, costs }, xp };
}


// ---------- equipment: weapons, armor, tools, gear (EN/DE paired by D&D Beyond equipment URL or anchor) ----------
const slugId = s => text(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lb = s => { const m = text(s).replace('½', '.5').match(/([\d.]+)\s*lb/); return m ? Number(m[1]) : 0; };
const gpOf = s => { const m = text(s).replace(/,/g, '').match(/([\d.]+)\s*(GP|SP|CP|PP|EP)/i); if (!m) return 0; return Number(m[1]) * ({ gp: 1, sp: 0.1, cp: 0.01, pp: 10, ep: 0.5 })[m[2].toLowerCase()]; };
const firstLink = s => s.match(/\[([^\]]+)\]\(([^)]*)\)/);
function parseEquipment() {
  const L = { en: read('en', 'equipment.md'), de: read('de', 'equipment.md') };
  const H = { en: headings(L.en), de: headings(L.de) };
  const rowsOf = (lang, id) => table(section(L[lang], H[lang], byId(H[lang], id))).rows;
  /** name of the same row in German, keyed by link url */
  const deByUrl = id => { const m = new Map(); for (const r of rowsOf('de', id)) { const l = firstLink(r[0]); if (l) m.set(l[2], { name: l[1], row: r }); } return m; };
  const propNames = {};
  const props = cell => {
    const out = [];
    for (const m of cell.matchAll(/\[([^\]]+)\]\([^)]*#([A-Za-z-]+)\)(?:\s*\(([^)]*)\))?/g)) out.push({ id: m[2].replace('-', ''), name: m[1], note: m[3] });
    return out;
  };
  // weapons
  const deW = deByUrl('WeaponsTable');
  const weapons = []; let cat = '';
  for (const r of rowsOf('en', 'WeaponsTable')) {
    if (/^\*.*\*$/.test(r[0])) { cat = text(r[0]); continue; }
    const l = firstLink(r[0]); if (!l) continue;
    const de = deW.get(l[2]); if (!de) warn(`weapon ${l[1]}: no German row`);
    const dmg = text(r[1]).match(/^(\S+)\s+(.*)$/) ?? [];
    const dDmg = de ? text(de.row[1]).match(/^(\S+)\s+(.*)$/) ?? [] : [];
    const pe = props(r[2]), pd = de ? props(de.row[2]) : [];
    const me = props(r[3]), md = de ? props(de.row[3]) : [];
    for (const p of [...pe, ...me]) propNames[p.id] = { en: p.name, de: propNames[p.id]?.de ?? p.name };
    for (const p of [...pd, ...md]) if (propNames[p.id]) propNames[p.id].de = p.name;
    const range = pe.map(p => p.note?.match(/Range (\d+)\/(\d+)/)).find(Boolean);
    const versatile = pe.find(p => p.id === 'Versatile')?.note;
    weapons.push({
      id: slugId(l[1]), name: { en: l[1], de: de?.name ?? l[1] },
      category: /Martial/.test(cat) ? 'martial' : 'simple', ranged: /Ranged/.test(cat),
      damage: dmg[1] ?? '', damageType: { en: dmg[2] ?? '', de: dDmg[2] ?? dmg[2] ?? '' },
      properties: pe.map(p => p.id), ...(range ? { range: [Number(range[1]), Number(range[2])] } : {}), ...(versatile ? { versatile } : {}),
      mastery: me[0]?.id ?? '', weight: lb(r[4]), gp: gpOf(r[5]),
    });
  }
  // property and mastery descriptions
  const propHtml = {};
  for (const id of Object.keys(propNames)) {
    const he = byId(H.en, id) ?? byId(H.en, id.replace('TwoHanded', 'Two-Handed')), hd = byId(H.de, he?.id ?? id);
    if (he) propHtml[id] = { en: html(section(L.en, H.en, he)), de: hd ? html(section(L.de, H.de, hd)) : '' };
  }
  const weaponProperties = Object.entries(propNames).map(([id, name]) => ({ id, name, mastery: ['Cleave', 'Graze', 'Nick', 'Push', 'Sap', 'Slow', 'Topple', 'Vex'].includes(id), html: propHtml[id] ?? { en: '', de: '' } }));
  // armor
  const deA = deByUrl('ArmorTable');
  const armor = []; cat = '';
  for (const r of rowsOf('en', 'ArmorTable')) {
    if (/^\*.*\*$/.test(r[0])) { cat = text(r[0]); continue; }
    const l = firstLink(r[0]); if (!l) continue;
    const de = deA.get(l[2]);
    const ac = text(r[1]);
    armor.push({
      id: slugId(l[1]), name: { en: l[1], de: de?.name ?? l[1] },
      category: /^Light/.test(cat) ? 'light' : /^Medium/.test(cat) ? 'medium' : /^Heavy/.test(cat) ? 'heavy' : 'shield',
      ac: Number(ac.match(/\d+/)?.[0] ?? 0), dex: /Dex/.test(ac), ...(/max (\d)/.test(ac) ? { dexMax: Number(ac.match(/max (\d)/)[1]) } : {}),
      ...(/Str (\d+)/.test(r[2]) ? { strength: Number(r[2].match(/Str (\d+)/)[1]) } : {}),
      stealthDisadvantage: /Disadvantage/.test(r[3]), weight: lb(r[4]), gp: gpOf(r[5]),
    });
  }
  // tools: level-4 headings in the Tools chapter
  const tools = [];
  const t0 = byId(H.en, 'Tools'), t1 = byId(H.en, 'AdventuringGear');
  for (const h of H.en.filter(h => h.depth === 4 && h.i > t0.i && h.i < t1.i)) {
    const body = section(L.en, H.en, h, 4), hd = byId(H.de, h.id);
    const title = text(h.title).replace(/\s*\((?:[\d,.]+ GP|Varies)\)\s*$/, '');
    tools.push({ id: slugId(title), name: { en: title, de: hd ? text(hd.title).replace(/\s*\((?:[\d,.]+ GM|variiert|Variiert|unterschiedlich)\)\s*$/i, '') : title },
      weight: lb(body.join(' ').match(/Weight:\*\*\s*([^*\n]+)/)?.[1] ?? ''), gp: gpOf(h.title),
      html: { en: html(body), de: hd ? html(section(L.de, H.de, hd, 4)) : '' } });
  }
  // adventuring gear table; descriptions under the anchor the row links to
  const gear = [];
  const deG = new Map(rowsOf('de', 'AdventuringGearTable').map(r => [firstLink(r[0])?.[2], firstLink(r[0])?.[1]]));
  for (const r of rowsOf('en', 'AdventuringGearTable')) {
    const l = firstLink(r[0]); if (!l) continue;
    const anchor = l[2].split('#')[1];
    const he = byId(H.en, anchor), hd = byId(H.de, anchor);
    gear.push({ id: slugId(l[1]), name: { en: l[1], de: deG.get(l[2]) ?? l[1] }, weight: lb(r[1]), gp: gpOf(r[2]),
      ...(/Pack$/.test(l[1]) ? { pack: true } : {}),
      html: { en: he ? html(section(L.en, H.en, he)) : '', de: hd ? html(section(L.de, H.de, hd)) : '' } });
  }
  if (weapons.length < 38) warn(`weapons: ${weapons.length}`);
  if (armor.length !== 13) warn(`armor: ${armor.length}`);
  return { weapons, weaponProperties, armor, tools, gear };
}

// ---------- conditions (rules glossary) ----------
function parseConditions() {
  const L = { en: read('en', 'rules-glossary.md'), de: read('de', 'rules-glossary.md') };
  const H = { en: headings(L.en), de: headings(L.de) };
  return H.en.filter(h => /\[Condition\]/.test(h.title)).map(h => {
    const hd = byId(H.de, h.id);
    return { id: h.id.replace(/Condition$/, '').toLowerCase(), name: { en: h.title.replace(/\s*\[Condition\]/, ''), de: hd ? hd.title.replace(/\s*\[Zustand\]/, '') : h.title },
      html: { en: html(section(L.en, H.en, h)), de: hd ? html(section(L.de, H.de, hd)) : '' } };
  });
}

// ---------- run ----------
const classes = parseClasses();
const { backgrounds, species } = parseOrigins();
const feats = parseFeats();
const { pointBuy, xp } = parseCreation();
const equipmentData = parseEquipment();
const conditions = parseConditions();
for (const b of backgrounds) if (b.feat.id && !feats.some(f => f.id === b.feat.id)) warn(`background ${b.id}: feat ${b.feat.id} not in feats`);

const rules = {
  abilities: ABILITIES.map(([id, en, de]) => ({ id, name: { en, de } })),
  skills: SKILLS,
  standardArray: [15, 14, 13, 12, 10, 8],
  pointBuy, xp, classes, species, backgrounds, feats, ...equipmentData, conditions,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(rules));

const subs = classes.reduce((n, c) => n + c.subclasses.length, 0);
console.log(`rules: ${classes.length} classes, ${subs} subclasses, ${species.length} species, ${backgrounds.length} backgrounds, ${feats.length} feats (${feats.filter(f => f.category === 'origin').length} origin), xp ${xp.length}, point buy ${pointBuy.budget}`);
console.log(`equipment: ${equipmentData.weapons.length} weapons, ${equipmentData.armor.length} armor, ${equipmentData.tools.length} tools, ${equipmentData.gear.length} gear, ${conditions.length} conditions`);
console.log(`→ ${OUT} (${(fs.statSync(OUT).size / 1024 / 1024).toFixed(1)} MB)`);
if (classes.length !== 12) warn(`expected 12 classes, got ${classes.length}`);
if (subs !== 48) warn(`expected 48 subclasses, got ${subs}`);
if (species.length !== 10) warn(`expected 10 species, got ${species.length}`);
if (backgrounds.length !== 16) warn(`expected 16 backgrounds, got ${backgrounds.length}`);
for (const w of warnings) console.warn('warning:', w);
