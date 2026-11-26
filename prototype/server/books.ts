// Review #135: the rule books, browsable like D&D Beyond: shelf, chapters, pages with images.
// D&D books are read from the DnDScrapper markdown (DND_BOOKS, images are served from there, not copied),
// Mausritter from data/mausritter. A chapter is split into pages at its level-2 headings.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BOOKS_DIR = process.env.DND_BOOKS ?? path.join(os.homedir(), 'Data/Repositories/DnDScrapper');

type Def = { id: string; system: string; title: { de: string; en: string }; blurb: string; color: string; dir: (lang: string) => string; langs: string[]; cover?: string };
const dnd = (id: string, de: string, en: string, blurb: string, color: string, cover?: string): Def => ({
  id, system: 'D&D 2024', title: { de, en }, blurb, color, cover,
  dir: lang => path.join(BOOKS_DIR, 'books', id, lang, 'md'),
  langs: ['de', 'en'],
});
const DEFS: Def[] = [
  dnd('phb-2024', 'Spielerhandbuch', "Player's Handbook", 'Regeln, Klassen, Herkünfte, Talente, Ausrüstung und Zauber', '#9b2c2c', '01-013.opening-art.png'),
  dnd('dmg-2024', 'Spielleiterhandbuch', "Dungeon Master's Guide", 'Spielleiten, Abenteuer und Kampagnen, Schätze, Bastionen', '#2c4f7c', '00-003.zuggtmoy.png'),
  dnd('mm-2024', 'Monsterhandbuch', 'Monster Manual', 'Werteblöcke und Hintergründe aller Monster', '#3f6b35', '01-002.aboleth-and-cultist.png'),
  { id: 'mausritter', system: 'Mausritter', title: { de: 'Mausritter', en: 'Mausritter' }, blurb: 'Regelbuch (deutsche Ausgabe, eigene Zusammenfassung)', color: '#b98236', dir: () => path.join(ROOT, 'data/mausritter'), langs: ['de'] },
];

const exists = (p: string) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const langsOf = (d: Def) => d.langs.filter(l => exists(d.dir(l)));
const langFor = (d: Def, want?: string) => { const ls = langsOf(d); return ls.includes(want ?? 'de') ? want ?? 'de' : ls[0]; };

type Chapter = { id: string; title: string };
function chapters(d: Def, lang: string): Chapter[] {
  const dir = d.dir(lang);
  if (d.id === 'mausritter') {
    return fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort((a, b) => (a === 'README.md' ? -1 : b === 'README.md' ? 1 : a.localeCompare(b)))
      .map(f => ({ id: f.replace(/\.md$/, ''), title: f === 'README.md' ? 'Einführung' : (fs.readFileSync(path.join(dir, f), 'utf8').match(/^# (.+)$/m)?.[1] ?? f) }));
  }
  const idx = fs.readFileSync(path.join(dir, 'index.md'), 'utf8');
  return [...idx.matchAll(/^\d+\. \[([^\]]+)\]\(([^)]+)\.md\)/gm)].map(m => ({ id: m[2], title: m[1] })).filter(c => c.id !== 'credits');
}

export function bookList() {
  return DEFS.map(d => ({ d, langs: langsOf(d) })).filter(x => x.langs.length).map(({ d, langs }) => ({
    id: d.id, system: d.system, title: d.title, blurb: d.blurb, color: d.color, langs,
    cover: d.cover ? `/api/books/${d.id}/${langFor(d)}/images/${d.cover}` : undefined,
    chapters: chapters(d, langFor(d)),
  }));
}

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const strip = (s: string) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();

type Page = { title: string; id: string; subs: { id: string; title: string }[]; md: string; anchors: string[] };
type Parsed = { title: string; intro: string; pages: Page[] };
const cache = new Map<string, { mtime: number; parsed: Parsed }>();

/** split a chapter at its ## headings; headings get ids, so links and the outline can jump to them */
function parse(d: Def, lang: string, ch: string): Parsed | null {
  const file = path.join(d.dir(lang), ch + '.md');
  if (!fs.existsSync(file)) return null;
  const mtime = fs.statSync(file).mtimeMs;
  const hit = cache.get(file);
  if (hit && hit.mtime === mtime) return hit.parsed;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  let title = ch;
  const intro: string[] = [];
  const pages: Page[] = [];
  let cur: string[] = intro;
  let page: Page | null = null;
  const anchors = (l: string) => [...l.matchAll(/<a id="([^"]+)"><\/a>/g)].map(m => m[1]);
  for (const raw of lines) {
    if (/^> Source: </.test(raw) || /^<a id="comp-next-nav"><\/a>$/.test(raw.trim())) continue;
    const h = raw.match(/^(#{1,6}) (?:\[\]\([^#)]*#([^)]+)\))?(.*)$/);
    if (h) {
      const depth = h[1].length;
      const text = h[3].trim();
      const id = h[2] ?? slug(strip(text));
      if (depth === 1) { title = strip(text); continue; }
      if (depth === 2) {
        // anchors right before the heading belong to the new page
        const carry: string[] = [];
        while (cur.length && (!cur[cur.length - 1].trim() || /^<a id="[^"]+"><\/a>$/.test(cur[cur.length - 1].trim()))) carry.unshift(cur.pop()!);
        const moved = carry.flatMap(anchors);
        if (page) page.anchors = page.anchors.filter(a => !moved.includes(a));
        page = { title: strip(text), id, subs: [], md: '', anchors: [...moved, id] };
        pages.push(page);
        cur = carry;
        (page as any).lines = cur;
      } else if (depth === 3 && page) page.subs.push({ id, title: strip(text) });
      page?.anchors.push(id);
      cur.push(`<h${depth} id="${id}">${marked.parseInline(text, { async: false })}</h${depth}>`, '');
      continue;
    }
    if (page) page.anchors.push(...anchors(raw));
    cur.push(raw);
  }
  for (const p of pages) { p.md = ((p as any).lines as string[]).join('\n'); delete (p as any).lines; }
  // a short lead-in (a source note, an image) is no page of its own
  let lead = intro.join('\n');
  if (pages.length && lead.replace(/<[^>]+>|!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().length < 300) { pages[0].md = lead + '\n\n' + pages[0].md; pages[0].anchors.push(...anchors(lead)); lead = ''; }
  const parsed = { title, intro: lead, pages };
  cache.set(file, { mtime, parsed });
  return parsed;
}

// links to D&D Beyond become references (hover preview, side panel) or links inside the books
let refIds: Set<string> | null = null;
let refSlugs: Map<string, string> | null = null;
function refs() {
  if (!refIds) {
    const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/compendium.json'), 'utf8')) as { id: string; name: { en?: string } }[];
    refIds = new Set(all.map(e => e.id));
    refSlugs = new Map(all.map(e => [`${e.id.split(':')[0]}:${(e.name.en ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`, e.id]));
  }
  return { ids: refIds, slugs: refSlugs! };
}
const byAnchor = (a: string, kinds = ['rule', 'spell', 'monster', 'item']) => kinds.map(k => `${k}:${a}`).find(id => refs().ids.has(id));
const hasChapter = (book: string, ch: string) => { const d = DEFS.find(x => x.id === book); return !!d && langsOf(d).some(l => fs.existsSync(path.join(d.dir(l), ch + '.md'))); };
function beyond(url: string, text: string): string | null {
  const u = url.match(/dndbeyond\.com\/(spells|monsters|magic-items|equipment)\/\d+-([\w-]+)/);
  if (u) {
    const kind = { spells: 'spell', monsters: 'monster', 'magic-items': 'item', equipment: 'item' }[u[1]]!;
    const id = refs().slugs.get(`${kind}:${u[2]}`);
    return id ? `<a data-ref="${id}">${text}</a>` : text;
  }
  const s = url.match(/dndbeyond\.com\/sources\/dnd\/([\w-]+)\/([\w-]+)(?:#(\w+))?/);
  if (!s) return null;
  const [, src, ch, a] = s;
  const id = a && byAnchor(a, src === 'mm-2024' ? ['monster'] : undefined);
  if (id) return `<a data-ref="${id}">${text}</a>`;
  const book = src === 'free-rules' ? 'phb-2024' : src;
  if (src === 'mm-2024' && /^monsters-/.test(ch)) return `<a href="#${a ?? ''}" data-book="mm-2024" data-chapter="how-to-use-a-monster" data-anchor="${a ?? ''}">${text}</a>`;
  if (hasChapter(book, ch)) return `<a href="#${a ?? ''}" data-book="${book}" data-chapter="${ch}" data-anchor="${a ?? ''}">${text}</a>`;
  return text;
}

/** markdown of the book → html: images from the book folder, links between chapters become in-app links */
function render(d: Def, lang: string, ch: string, md: string) {
  const src = md
    .replace(/\[(!\[[^\]]*\]\([^)]*\))\]\([^)]*\)/g, '$1') // linked images → images
    .replace(/\]\(images\//g, `](/api/books/${d.id}/${lang}/images/`)
    .replace(/\]\(([\w-]+)\.md(?:#([^)]*))?\)/g, (_m, c, a) => `](book:${c}#${a ?? ''})`)
    .replace(/\]\(#([^)]*)\)/g, (_m, a) => `](book:${ch}#${a})`)
    .replace(/^\*\*\*$/gm, '');
  return (marked.parse(src, { async: false }) as string)
    .replace(/<a href="book:([\w-]+)#([^"]*)"/g, `<a href="#$2" data-book="${d.id}" data-chapter="$1" data-anchor="$2"`)
    .replace(/<a href="(https?:[^"]+)">([\s\S]*?)<\/a>/g, (m, url, text) => beyond(url, text) ?? m.replace('<a ', '<a target="_blank" rel="noopener" '))
    .replace(/<img /g, '<img loading="lazy" ');
}

/** one page of a chapter, found by number or by an anchor inside it */
export function bookPage(bookId: string, ch: string, opts: { lang?: string; page?: number; anchor?: string }) {
  const d = DEFS.find(x => x.id === bookId);
  if (!d) return null;
  const lang = langFor(d, opts.lang);
  const p = parse(d, lang, ch);
  if (!p) return null;
  let n = opts.page ?? (p.intro.trim() ? -1 : 0);
  if (opts.anchor) { const i = p.pages.findIndex(x => x.anchors.includes(opts.anchor!)); n = i >= 0 ? i : p.intro.includes(`"${opts.anchor}"`) || !p.pages.length ? -1 : n; }
  n = Math.max(p.intro.trim() ? -1 : 0, Math.min(n, p.pages.length - 1));
  const md = n === -1 ? p.intro : p.pages[n]?.md ?? '';
  const chs = chapters(d, lang);
  const ci = chs.findIndex(c => c.id === ch);
  return {
    book: { id: d.id, title: d.title, system: d.system, color: d.color, langs: langsOf(d) },
    lang, chapter: { id: ch, title: p.title }, page: n,
    hasIntro: !!p.intro.trim(),
    outline: p.pages.map(x => ({ id: x.id, title: x.title, subs: x.subs })),
    title: n === -1 ? p.title : p.pages[n].title,
    html: render(d, lang, ch, md),
    prevChapter: chs[ci - 1], nextChapter: chs[ci + 1],
  };
}

export function bookImage(bookId: string, lang: string, file: string) {
  const d = DEFS.find(x => x.id === bookId);
  if (!d || !langsOf(d).includes(lang) || file.includes('..')) return null;
  const p = path.join(d.dir(lang), 'images', file);
  return fs.existsSync(p) ? p : null;
}

/** full-text search over the headings of all books (for the shelf's search box) */
export function bookSearch(q: string, lang?: string) {
  const n = q.trim().toLowerCase();
  if (n.length < 2) return [];
  const out: { book: string; chapter: string; chapterTitle: string; anchor: string; title: string }[] = [];
  for (const d of DEFS) {
    if (!langsOf(d).length) continue;
    const l = langFor(d, lang);
    for (const c of chapters(d, l)) {
      const p = parse(d, l, c.id);
      for (const pg of p?.pages ?? []) for (const h of [{ id: pg.id, title: pg.title }, ...pg.subs]) {
        if (h.title.toLowerCase().includes(n)) out.push({ book: d.id, chapter: c.id, chapterTitle: c.title, anchor: h.id, title: h.title });
        if (out.length >= 60) return out;
      }
    }
  }
  return out;
}

/** review #137: where a compendium entry stands in the books (its id is kind:Anchor, the same anchor as in the book) */
const anchorIndex = new Map<string, Map<string, string>>();
function anchorsOf(d: Def) {
  let m = anchorIndex.get(d.id);
  if (m) return m;
  m = new Map();
  const l = langFor(d, 'en');
  for (const c of chapters(d, l)) {
    const p = parse(d, l, c.id);
    for (const pg of p?.pages ?? []) for (const a of pg.anchors) if (!m.has(a)) m.set(a, c.id);
    for (const a of (p?.intro ?? '').matchAll(/<a id="([^"]+)"><\/a>/g)) if (!m.has(a[1])) m.set(a[1], c.id);
  }
  anchorIndex.set(d.id, m);
  return m;
}
export function bookLocate(id: string) {
  const [kind, anchor] = id.split(':');
  if (!anchor) return null;
  const order = kind === 'monster' ? ['mm-2024', 'phb-2024', 'dmg-2024'] : kind === 'item' ? ['dmg-2024', 'phb-2024'] : kind === 'spell' || kind === 'rule' ? ['phb-2024', 'dmg-2024'] : [];
  for (const b of order) {
    const d = DEFS.find(x => x.id === b);
    if (!d || !langsOf(d).length) continue;
    const ch = anchorsOf(d).get(anchor);
    if (ch) return { book: b, chapter: ch, anchor, title: d.title };
  }
  return null;
}
