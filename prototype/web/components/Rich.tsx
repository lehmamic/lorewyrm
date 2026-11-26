import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { marked } from 'marked';
import { entityPath, fetchEntity, fmtMod, fmtNum, nm, useApp, type IndexItem, type Lang } from '../lib';
import { KindIcon } from './Icon';

// ---------- markdown (review #69) ----------
const TASK = /^(\s*)(?:([-*+]|\d+[.)])\s+)?\[( |x|X)?\](?=\s)/gm;
/** GitHub-flavoured markdown; «[]» and «[ ]» at the start of a line become task list checkboxes */
export function md(src?: string) {
  const norm = (src ?? '').replace(TASK, (_m, ind, bullet, x) => `${ind}${bullet ?? '-'} [${/x/i.test(x ?? '') ? 'x' : ' '}]`);
  return marked.parse(norm, { async: false }) as string;
}
/** toggles the n-th task checkbox in the markdown source */
export function toggleTask(src: string, n: number, checked: boolean) {
  let i = -1;
  return src.replace(TASK, (m, ind, bullet) => (++i === n ? `${ind}${bullet ? bullet + ' ' : ''}[${checked ? 'x' : ' '}]` : m));
}

// ---------- auto-linking ----------
// Every known name (compendium, world, NPCs) in the current language becomes a link on its first mention.
const STOP = new Set(['Licht', 'Light', 'Hilfe', 'Aid', 'Wache', 'Guard', 'Ritter', 'Knight', 'Adliger', 'Noble', 'Gift', 'Poison', 'Aktion', 'Action', 'Ziel', 'Target', 'Stadt', 'Kult', 'Ruine']);
const PRIO: Record<string, number> = { npc: 0, world: 1, doc: 2, rule: 3, spell: 4, item: 5, monster: 6 };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchers = new Map<string, { re: RegExp; map: Map<string, string> }>();
function matcher(index: IndexItem[], lang: Lang, scope?: 'world') {
  const key = lang + index.length + (scope ?? '');
  // review #128: a world is independent of rule systems, so its texts link only to other world articles
  if (scope === 'world') index = index.filter(e => e.kind === 'world');
  if (matchers.has(key)) return matchers.get(key)!;
  const map = new Map<string, string>();
  const sorted = [...index].sort((a, b) => (PRIO[a.kind] ?? 9) - (PRIO[b.kind] ?? 9));
  for (const e of sorted) {
    const names = [e.name[lang], ...(e.aliases?.[lang] ?? [])];
    if (e.kind === 'npc') { const first = e.name.de?.split(' ')[0]; if (first && first.length > 4 && !first.startsWith('Der')) names.push(first); }
    for (const n of names) if (n && n.length >= 4 && !STOP.has(n) && !map.has(n) && e.kind !== 'doc') map.set(n, e.id);
  }
  const alts = [...map.keys()].sort((a, b) => b.length - a.length).map(esc);
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${alts.join('|')})(?:s|es|e|en|n)?(?![\\p{L}\\p{N}])`, 'gu');
  const m = { re, map };
  matchers.set(key, m);
  return m;
}

/** the surface of the current page, for hrefs built outside React (the Studio never links into the web app) */
const curSurface = () => (typeof location !== 'undefined' && location.pathname.startsWith('/studio') ? 'studio' : 'web');

export function autolink(html: string, index: IndexItem[], lang: Lang, selfId?: string, scope?: 'world', surface: string = curSurface()) {
  if (!html) return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const seen = new Set<string>(selfId ? [selfId] : []);
  // every reference gets a real href: keyboard reachable, ⌘/middle-click opens a new tab; RefLayer still opens the side panel on a plain click
  doc.querySelectorAll('[data-ref]').forEach(a => {
    seen.add(a.getAttribute('data-ref')!);
    if (a.tagName === 'A' && !a.hasAttribute('href')) a.setAttribute('href', entityPath(a.getAttribute('data-ref')!, surface));
  });
  if (!index.length) return doc.body.firstElementChild!.innerHTML;
  const { re, map } = matcher(index, lang, scope);
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const t of texts) {
    if (t.parentElement?.closest('a, h1, h2, h3, h4, [data-ref], blockquote strong, .mr-statblock strong, .mr-sb-type, .mr-stats')) continue;
    const s = t.data;
    re.lastIndex = 0;
    let m: RegExpExecArray | null, last = 0;
    const frag = doc.createDocumentFragment();
    let changed = false;
    while ((m = re.exec(s))) {
      const id = map.get(m[1]);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      frag.append(s.slice(last, m.index));
      const a = doc.createElement('a');
      a.setAttribute('data-ref', id);
      a.setAttribute('href', entityPath(id, surface));
      a.className = 'auto';
      a.textContent = m[0];
      frag.append(a);
      last = m.index + m[0].length;
      changed = true;
    }
    if (changed) { frag.append(s.slice(last)); t.replaceWith(frag); }
  }
  return doc.body.firstElementChild!.innerHTML;
}

// ---------- references (review #67, #68) ----------
// Every element with data-ref="<id>" is a reference: hover or keyboard focus shows the short version, click or Enter opens
// the side panel, Shift-click the full page, ⌘/Ctrl/middle-click a new tab (browser default, needs the href).
// One global layer handles all of them, so a reference only needs the attribute (RefLayer adds a missing href on <a>).
// Add `data-nav` to a reference that should navigate to its page on a plain click instead of opening the side panel.

/** a reference to a compendium, world or campaign entry; label defaults to the entry's name */
export function Ref({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  const { byId, lang, surface } = useApp();
  return <a data-ref={id} href={entityPath(id, surface)} className={'ref' + (className ? ' ' + className : '')}>{children ?? (nm(byId.get(id)?.name, lang) || id)}</a>;
}

type HoverPos = { id: string; left: number; top?: number; bottom?: number };
/** where the preview goes: below the reference if there is room, else above; never off the right edge */
function placeAt(a: HTMLElement): HoverPos {
  const r = a.getBoundingClientRect();
  const left = Math.max(8, Math.min(r.left, window.innerWidth - 400));
  return r.bottom + 320 < window.innerHeight ? { id: a.dataset.ref!, left, top: r.bottom + 6 } : { id: a.dataset.ref!, left, bottom: window.innerHeight - r.top + 6 };
}
const PREVIEW_ID = 'ref-preview';

export function RefLayer() {
  const { setPeek } = useApp();
  const nav = useNavigate();
  const [hover, setHover] = useState<HoverPos | null>(null);
  const timer = useRef<any>();
  const shown = useRef<HoverPos | null>(null);
  shown.current = hover;
  useEffect(() => {
    // references written as raw HTML elsewhere (books, server stat blocks, other pages) get their href here
    const fill = (root: Element | Document) => {
      const own = root instanceof Element && root.matches('a[data-ref]') ? [root] : [];
      for (const a of [...own, ...root.querySelectorAll('a[data-ref]')]) {
        const want = entityPath(a.getAttribute('data-ref')!, curSurface());
        if (!a.hasAttribute('href')) { a.setAttribute('href', want); a.setAttribute('data-auto-href', ''); }
        else if (a.hasAttribute('data-auto-href') && a.getAttribute('href') !== want) a.setAttribute('href', want);
      }
    };
    fill(document);
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === 'attributes') { if (m.target instanceof Element) fill(m.target); continue; }
        m.addedNodes.forEach(n => { if (n instanceof Element) fill(n); });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ref'] });

    const hide = (delay = 150) => { clearTimeout(timer.current); timer.current = setTimeout(() => setHover(null), delay); };
    const show = (a: HTMLElement, delay: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => setHover(placeAt(a)), delay); };
    const over = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest) return;
      clearTimeout(timer.current);
      if (t.closest('.preview')) return;
      const a = t.closest('[data-ref]') as HTMLElement | null;
      if (!a || document.body.classList.contains('reviewing')) return void hide();
      show(a, 220);
    };
    // keyboard: the preview also shows while a reference has keyboard focus
    const focusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest || t.closest('.preview')) return void clearTimeout(timer.current);
      const a = t.closest('[data-ref]') as HTMLElement | null;
      if (!a || document.body.classList.contains('reviewing')) return;
      let kb = true;
      try { kb = a.matches(':focus-visible'); } catch { /* old browsers */ }
      if (!kb) return;
      a.setAttribute('aria-describedby', PREVIEW_ID);
      show(a, 120);
    };
    const focusOut = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      const a = t.closest?.('[data-ref]') as HTMLElement | null;
      if (a?.getAttribute('aria-describedby') === PREVIEW_ID) a.removeAttribute('aria-describedby');
      const next = e.relatedTarget as HTMLElement | null;
      if (next?.closest?.('.preview, [data-ref]')) return;
      if (a || t.closest?.('.preview')) hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && shown.current) { e.stopPropagation(); clearTimeout(timer.current); setHover(null); return; }
      // Enter on a focusable reference that is not a link or a button (those fire a click themselves)
      if (e.key !== 'Enter' || e.defaultPrevented) return;
      const t = e.target as HTMLElement;
      if (!t.matches?.('[data-ref]') || t.matches('a[href], button, input, select, textarea')) return;
      e.preventDefault();
      t.click();
    };
    const click = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const a = t.closest?.('[data-ref]') as HTMLElement | null;
      // controls inside a reference (remove buttons on chips) and real links keep their own behaviour
      if (!a || e.defaultPrevented || e.button !== 0) return;
      const ctl = t.closest('button, input, select, textarea');
      if (ctl && ctl !== a && a.contains(ctl)) return;
      const href = a.getAttribute('href');
      // ⌘/Ctrl-click (and Alt-click) on a real link: the browser opens a new tab or downloads, as usual
      if (href && (e.metaKey || e.ctrlKey || e.altKey)) return void setHover(null);
      const full = e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('data-nav');
      e.preventDefault();
      clearTimeout(timer.current);
      setHover(null);
      // never leave the surface: links navigate inside the app; in the Studio they stay in the Studio
      const studio = location.pathname.startsWith('/studio');
      // review #110: inside the side panel a link opens the target in the panel; leaving the page is the «Öffnen» button
      if (a.closest('.peek') && !(e.shiftKey || e.metaKey || e.ctrlKey)) return void setPeek(a.dataset.ref!);
      if (!full) return void setPeek(a.dataset.ref!);
      if (href && href.startsWith('/')) nav(studio && href.startsWith('/e/') ? entityPath(a.dataset.ref!, 'studio') : href);
      else nav(entityPath(a.dataset.ref!, studio ? 'studio' : 'web'));
    };
    document.addEventListener('mouseover', over);
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
    document.addEventListener('keydown', key, true);
    document.addEventListener('click', click);
    return () => {
      mo.disconnect();
      document.removeEventListener('mouseover', over); document.removeEventListener('focusin', focusIn); document.removeEventListener('focusout', focusOut);
      document.removeEventListener('keydown', key, true); document.removeEventListener('click', click); clearTimeout(timer.current);
    };
  }, []);
  return hover ? <Preview {...hover} onEnter={() => clearTimeout(timer.current)} onLeave={() => setHover(null)} /> : null;
}

// ---------- rendering; hover and click on the links come from RefLayer ----------
export function Rich({ html, selfId, className, onTask, scope }: { html?: string; selfId?: string; className?: string; onTask?: (n: number, checked: boolean) => void; scope?: 'world' }) {
  const { index, lang } = useApp();
  const { surface } = useApp();
  const out = useMemo(() => {
    const linked = autolink(html ?? '', index, lang, selfId, scope ?? (selfId?.startsWith('world:') ? 'world' : undefined), surface);
    return onTask ? linked.replace(/ disabled=""(?=[^>]*type="checkbox")/g, '') : linked;
  }, [html, index, lang, selfId, !!onTask, scope, surface]);
  return (
    <div
      className={'rich ' + (className ?? '')}
      dangerouslySetInnerHTML={{ __html: out }}
      onClick={e => {
        // review #69: task list checkboxes can be ticked in the preview and write back to the markdown
        const box = (e.target as HTMLElement).closest('input[type=checkbox]') as HTMLInputElement | null;
        if (!box || !onTask) return;
        const all = [...(e.currentTarget as HTMLElement).querySelectorAll('input[type=checkbox]')];
        onTask(all.indexOf(box), box.checked);
      }}
    />
  );
}

/** the hover/focus card of a reference; position comes from RefLayer (measured once when it opens, not in render) */
export function Preview({ id, left, top, bottom, onEnter, onLeave }: { id: string; left: number; top?: number; bottom?: number; onEnter: () => void; onLeave: () => void }) {
  const { role, lang, byId } = useApp();
  const [e, setE] = useState<any>(null);
  useEffect(() => { setE(null); let live = true; fetchEntity(id, role).then(x => { if (live) setE(x); }); return () => { live = false; }; }, [id, role]);
  const item = byId.get(id);
  return (
    <div className="preview" id={PREVIEW_ID} role="tooltip" aria-busy={!e} style={{ left, top, bottom }} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <div className="preview-head">
        <KindIcon kind={e?.kind ?? item?.kind} />
        <b>{nm(e?.name ?? item?.name, lang)}</b>
      </div>
      {!e ? <div className="muted">Lädt…</div> : <Summary e={e} />}
      <div className="preview-foot muted">Klick oder Enter öffnet das Seitenpanel · Shift-Klick die ganze Seite · ⌘-Klick neuer Tab</div>
    </div>
  );
}

/** a compact version of any entity, used in previews */
export function Summary({ e }: { e: any }) {
  const { lang } = useApp();
  if ((e.kind === 'monster' || e.kind === 'statblock') && e.meta?.wil !== undefined) {
    const m = e.meta;
    return (
      <div className="summary">
        <div className="muted">{m.warband ? 'Kriegsbundgröße' : 'Kreatur'} · Mausritter</div>
        <div className="chips"><span>TP {m.hp}</span><span>STÄ {m.str}</span><span>GES {m.dex}</span><span>WIL {m.wil}</span>{m.armour > 0 && <span>Rüstung {m.armour}</span>}</div>
        {m.attacks?.length > 0 && <p><b>Angriff:</b> {m.attacks.map((a: any) => (a.die ? `W${a.die} ${a.name}` : a.name)).join(', ')}</p>}
        {m.crit && <p><b>Krit. Schaden:</b> {m.crit}</p>}
      </div>
    );
  }
  if (e.kind === 'monster') {
    const m = e.meta ?? {};
    return (
      <div className="summary">
        <div className="muted">{e.typeline?.[lang]}</div>
        <div className="chips"><span>AC {m.ac}</span><span>HP {m.hp}</span><span>CR {m.cr}</span><span>XP {typeof m.xp === 'number' ? fmtNum(m.xp, lang) : m.xp}</span><span>Init {typeof m.init === 'number' ? fmtMod(m.init, lang) : m.init}</span></div>
      </div>
    );
  }
  if (e.kind === 'npc') {
    return (
      <div className="summary">
        {e.role && <div className="muted"><i>{e.role}</i></div>}
        {e.location && <p><b>Ort:</b> {e.location}</p>}
        {e.motivation && <p><b>Motivation:</b> {e.motivation}</p>}
        {e.statblockEntity && <p><b>Statblock:</b> {nm(e.statblockEntity.name, lang)} ({sbLine(e.statblockEntity.meta)})</p>}
      </div>
    );
  }
  const html: string = e.html?.[lang] ?? e.html?.de ?? e.html?.en ?? '';
  const txt = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
  const name = nm(e.name, lang);
  const body = txt.replace(name, '').replace(/\s+/g, ' ').trim();
  return (
    <div className="summary">
      {(e.typeline?.[lang] || e.description?.[lang]) && <div className="muted"><i>{e.typeline?.[lang] ?? e.description?.[lang]}</i></div>}
      <p>{body.slice(0, 420)}{body.length > 420 ? '…' : ''}</p>
    </div>
  );
}

/** one line of stat block values, in the stat block's own system */
export const sbLine = (m: any = {}) => (m.wil !== undefined ? `TP ${m.hp} · STÄ ${m.str} · GES ${m.dex} · WIL ${m.wil}${m.armour ? ` · Rüstung ${m.armour}` : ''}` : `HG ${m.cr} · RK ${m.ac} · TP ${m.hp}`);
