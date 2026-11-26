// Review #135: the rule books to browse, like D&D Beyond: a shelf, a table of contents per book and a reader
// that shows one section per page with the book's images. References in the text open the side panel (RefLayer).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { api, systemLabel, useApi, useApp } from '../lib';

type Book = { id: string; system: string; title: { de: string; en: string }; blurb: string; color: string; langs: string[]; cover?: string; chapters: { id: string; title: string }[] };
type Page = {
  book: { id: string; title: { de: string; en: string }; system: string; color: string; langs: string[] };
  lang: string; chapter: { id: string; title: string }; page: number; hasIntro: boolean; title: string; html: string;
  outline: { id: string; title: string; subs: { id: string; title: string }[] }[];
  prevChapter?: { id: string; title: string }; nextChapter?: { id: string; title: string };
};

/** base: e.g. /studio/compendium/books; the rest of the path is book/chapter, the page and anchor come from the query */
export function Books({ base, system }: { base: string; system: string }) {
  const rest = useParams()['*'] ?? '';
  const [bookId, chapter] = rest.split('/').filter(Boolean);
  if (bookId && chapter) return <Reader base={base} bookId={bookId} chapter={chapter} />;
  if (bookId) return <OpenBook base={base} bookId={bookId} />;
  return <Shelf base={base} system={system} />;
}

// review #139: a book opens directly where it was last read (else at its first chapter), without a table of contents page
const posKey = (bookId: string) => 'book-pos:' + bookId;
const lastPos = (bookId: string) => { try { return localStorage.getItem(posKey(bookId)); } catch { return null; } };
const bookPath = (base: string, b: Book) => lastPos(b.id) ? `${base}/${lastPos(b.id)}` : `${base}/${b.id}/${b.chapters[0]?.id ?? ''}`;

const bookTitle = (t: { de: string; en: string }, lang: string) => (lang === 'en' ? t.en : t.de);

function Shelf({ base, system }: { base: string; system: string }) {
  const { lang } = useApp();
  const [books] = useApi<Book[]>('/api/books');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<any[]>([]);
  // the query the hits belong to: while the debounce or the request runs, show «Sucht…» instead of «Nichts gefunden»
  const [hitsFor, setHitsFor] = useState('');
  const sysIds = new Set((books ?? []).filter(b => b.system === system).map(b => b.id));
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); setHitsFor(''); return; }
    const t = setTimeout(() => api<any[]>(`/api/books/search?q=${encodeURIComponent(q)}&lang=${lang}`).then(h => { setHits(h); setHitsFor(q); }).catch(() => { setHits([]); setHitsFor(q); }), 200);
    return () => clearTimeout(t);
  }, [q, lang]);
  // review #138: only the books of the campaign's rule system
  const mine = (books ?? []).filter(b => b.system === system);
  const title = (id: string) => { const b = books?.find(x => x.id === id); return b ? bookTitle(b.title, lang) : id; };
  return (
    <>
      <div className="toolbar">
        <div className="book-search"><Search size={14} className="muted" aria-hidden="true" /><input type="search" name="q" autoComplete="off" aria-label="In den Quellen suchen" placeholder="In den Quellen suchen, z. B. Rast…" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      {q.trim().length >= 2 ? (
        <div className="book-hits" aria-live="polite" aria-busy={hitsFor !== q}>
          {hitsFor !== q ? <div className="muted">Sucht…</div> : !hits.some(h => sysIds.has(h.book)) && <div className="muted">Nichts gefunden zu «{q}». Versuche ein anderes Stichwort.</div>}
          {hitsFor === q && hits.filter(h => sysIds.has(h.book)).map(h => (
            <Link key={h.book + h.chapter + h.anchor} to={`${base}/${h.book}/${h.chapter}?a=${h.anchor}`} className="book-hit">
              <b>{h.title}</b><span className="muted small">{title(h.book)} · {h.chapterTitle}</span>
            </Link>
          ))}
        </div>
      ) : (
        <>
          {!books && <div className="muted">Bücher werden geladen…</div>}
          {books && !mine.length && <div className="empty-hint">Keine Quellen für {systemLabel(system)} gefunden. Die D&D-Bücher kommen aus dem DnDScrapper-Ordner (Umgebungsvariable <code>DND_BOOKS</code>).</div>}
          {mine.length > 0 && <Row base={base} books={mine} label={systemLabel(system)} />}
        </>
      )}
    </>
  );
}

function Row({ base, books, label }: { base: string; books: Book[]; label: string }) {
  const { lang } = useApp();
  return (
    <section className="shelf">
      <h3 className="section-title">{label}</h3>
      <div className="shelf-row">
        {books.map(b => (
          <Link key={b.id} to={bookPath(base, b)} className="book-card" style={{ '--book': b.color } as any}>
            <div className="book-cover">
              {b.cover ? <img src={b.cover} alt="" loading="lazy" width={180} height={240} /> : <BookOpen size={34} />}
              <span className="book-cover-title">{bookTitle(b.title, lang)}</span>
            </div>
            <div className="book-meta">
              <b>{bookTitle(b.title, lang)}</b>
              <span className="muted small">{b.blurb}</span>
              <span className="muted xs">{b.chapters.length} Kapitel · {b.langs.map(l => l.toUpperCase()).join('/')}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function OpenBook({ base, bookId }: { base: string; bookId: string }) {
  const [books] = useApi<Book[]>('/api/books');
  const b = books?.find(x => x.id === bookId);
  if (!books) return <div className="muted" aria-busy="true">Lädt…</div>;
  if (!b) return <div className="empty-hint">Quelle nicht gefunden. <Link to={base}>Alle Quellen</Link></div>;
  return <Navigate replace to={bookPath(base, b)} />;
}

function Reader({ base, bookId, chapter }: { base: string; bookId: string; chapter: string }) {
  const { lang } = useApp(); // review #136: the user's language; the server falls back when the book lacks it
  const nav = useNavigate();
  const loc = useLocation();
  const qs = new URLSearchParams(loc.search);
  const anchor = qs.get('a') ?? '';
  const page = qs.get('p');
  const [books] = useApi<Book[]>('/api/books');
  const url = `/api/books/${bookId}/${chapter}?lang=${lang}${anchor ? '&anchor=' + encodeURIComponent(anchor) : page !== null ? '&page=' + page : ''}`;
  const [p] = useApi<Page>(url);
  const body = useRef<HTMLDivElement>(null);
  const book = books?.find(x => x.id === bookId);
  const pathTo = (ch: string, o: { p?: number; a?: string } = {}, b = bookId) => `${base}/${b}/${ch}${o.a ? '?a=' + o.a : o.p !== undefined ? '?p=' + o.p : ''}`;
  const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // jump to the anchor, or to the top of a new page
  useLayoutEffect(() => {
    if (!p || p.chapter.id !== chapter) return;
    const el = anchor ? document.getElementById(anchor) : null;
    if (el) { el.scrollIntoView({ block: 'start' }); const h = el.tagName === 'A' ? el.parentElement?.nextElementSibling ?? el : el; h.classList.add('book-flash'); setTimeout(() => h.classList.remove('book-flash'), 1800); }
    else (body.current?.closest('.studio-main, main') ?? document.scrollingElement)?.scrollTo({ top: 0 });
  }, [p?.html, anchor]);

  // links inside the book get their real in-app address, so ⌘/Ctrl/middle-click open them in a new tab
  const bookLink = (a: HTMLElement) => pathTo(a.dataset.chapter!, { a: a.dataset.anchor || undefined }, a.dataset.book || bookId);
  useLayoutEffect(() => { body.current?.querySelectorAll<HTMLAnchorElement>('a[data-chapter]').forEach(a => a.setAttribute('href', bookLink(a))); }, [p?.html]);
  // a plain click stays in the reader without a reload; references (data-ref) are handled by the RefLayer
  const click = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a[data-chapter]') as HTMLElement | null;
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    nav(bookLink(a));
  };
  // remember where the book was read (review #137: coming back to the sources continues there)
  useEffect(() => { if (p && p.chapter.id === chapter) try { localStorage.setItem(posKey(bookId), `${bookId}/${chapter}?p=${p.page}`); } catch { /* private mode */ } }, [p?.page, chapter]);

  const first = p?.hasIntro ? -1 : 0;
  const prev = p && (p.page > first ? pathTo(chapter, { p: p.page - 1 }) : p.prevChapter ? pathTo(p.prevChapter.id) : null);
  const next = p && (p.page < p.outline.length - 1 ? pathTo(chapter, { p: p.page + 1 }) : p.nextChapter ? pathTo(p.nextChapter.id) : null);
  const curSubs = useMemo(() => (p && p.page >= 0 ? p.outline[p.page]?.subs ?? [] : []), [p]);

  return (
    <div className="reader" style={{ '--book': book?.color ?? p?.book.color } as any}>
      <aside className="reader-nav">
        <Link to={base} className="muted small reader-crumb"><ChevronLeft size={13} aria-hidden="true" /> Alle Quellen</Link>
        <span className="reader-book">{book ? bookTitle(book.title, lang) : p ? bookTitle(p.book.title, lang) : 'Lädt…'}</span>
        {p && p.lang !== lang && <span className="muted xs">Nur auf {p.lang === 'en' ? 'Englisch' : 'Deutsch'} vorhanden</span>}
        <nav className="reader-toc" aria-label="Inhaltsverzeichnis">
          {book?.chapters.map(c => (
            <div key={c.id} className={'toc-ch' + (c.id === chapter ? ' on' : '')}>
              <Link to={pathTo(c.id)} aria-current={c.id === chapter ? 'location' : undefined}>{c.title}</Link>
              {c.id === chapter && p && (
                <div className="toc-pages">
                  {p.hasIntro && <Link to={pathTo(chapter, { p: -1 })} className={p.page === -1 ? 'on' : ''} aria-current={p.page === -1 ? 'page' : undefined}>Einleitung</Link>}
                  {p.outline.map((o, i) => (
                    <Link key={o.id} to={pathTo(chapter, { p: i })} className={p.page === i ? 'on' : ''} aria-current={p.page === i ? 'page' : undefined}>{o.title}</Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </aside>
      <article className="reader-main" ref={body}>
        {!p ? <div className="muted" aria-busy="true">Seite wird geladen…</div> : (
          <>
            <div className="reader-head">
              <span className="muted small">{p.chapter.title}</span>
              {curSubs.length > 2 && (
                <div className="reader-jump">
                  {curSubs.slice(0, 40).map(s => <a key={s.id} href={'#' + s.id} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); }}>{s.title}</a>)}
                </div>
              )}
            </div>
            {p.page === -1 ? <h1 className="reader-title">{p.chapter.title}</h1> : <h1 className="sr-only">{p.chapter.title}: {p.outline[p.page]?.title ?? p.title}</h1>}
            <div className="book-text" onClick={click} dangerouslySetInnerHTML={{ __html: p.html }} />
            <div className="reader-pager">
              {prev ? <Link className="btn ghost" to={prev} rel="prev"><ChevronLeft size={15} aria-hidden="true" /> Zurück</Link> : <button type="button" className="btn ghost" disabled><ChevronLeft size={15} aria-hidden="true" /> Zurück</button>}
              <span className="muted small num">{p.page >= 0 ? `${p.page + 1} / ${p.outline.length}` : 'Einleitung'}</span>
              {next ? <Link className="btn ghost" to={next} rel="next">Weiter <ChevronRight size={15} aria-hidden="true" /></Link> : <button type="button" className="btn ghost" disabled>Weiter <ChevronRight size={15} aria-hidden="true" /></button>}
            </div>
          </>
        )}
      </article>
    </div>
  );
}
