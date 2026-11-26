import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Dot } from 'lucide-react';
import { nm, useApi, useApp, useUrlState, ARTICLE_STATUS, statusTip, type Lang } from '../lib';
import { EntityView } from '../components/Entity';

const articlePath = (wid: string | undefined, a: any) => `/worlds/${wid}/wiki/` + (a.id === 'world:index' ? '' : a.id.slice(6));

/** one article in the wiki tree; module level so it keeps its identity (and focus) across renders */
function TreeNode({ a, depth, tree, id, lang, wid }: { a: any; depth: number; tree: Map<string | null, any[]>; id: string; lang: Lang; wid?: string }) {
  const kids = tree.get(a.id) ?? [];
  const active = id === a.id || id.startsWith(a.id + '/') || a.id === 'world:index';
  return (
    <li>
      <Link to={articlePath(wid, a)} aria-current={id === a.id ? 'page' : undefined} aria-expanded={kids.length ? active : undefined} className={'tree-item' + (id === a.id ? ' on' : '')} style={{ paddingLeft: 4 + depth * 14 }}>
        <span className="chev" aria-hidden="true">{kids.length ? (active ? <ChevronDown size={14} /> : <ChevronRight size={14} />) : <Dot size={14} />}</span><span className="grow">{nm(a.name, lang)}</span>
        {!a.name.en && <span className="muted xs">nur DE</span>}
        {a.meta.status && <span className={'dot tip tip-left s-' + a.meta.status} data-tip={statusTip(a.meta.status)} role="img" aria-label={ARTICLE_STATUS[a.meta.status] ?? a.meta.status} />}
      </Link>
      {kids.length > 0 && active && <ul>{kids.map(k => <TreeNode key={k.id} a={k} depth={depth + 1} tree={tree} id={id} lang={lang} wid={wid} />)}</ul>}
    </li>
  );
}

export function WorldWiki() {
  const { '*': rest, wid } = useParams();
  const id = rest ? 'world:' + rest : 'world:index';
  const { lang } = useApp();
  const [list] = useApi<any[]>('/api/world?worldId=' + encodeURIComponent('w:' + wid));
  const [q, setQ] = useUrlState('q', '');
  const tree = useMemo(() => {
    const kids = new Map<string | null, any[]>();
    for (const a of list ?? []) { const p = a.id === 'world:index' ? null : a.parent; kids.set(p, [...(kids.get(p) ?? []), a]); }
    for (const v of kids.values()) v.sort((a, b) => nm(a.name, lang).localeCompare(nm(b.name, lang)));
    return kids;
  }, [list, lang]);
  const filtered = q ? (list ?? []).filter(a => [a.name.de, a.name.en, ...(a.aliases?.de ?? [])].some((x: string) => x?.toLowerCase().includes(q.toLowerCase()))) : null;
  const root = (list ?? []).find(a => a.id === 'world:index');
  return (
    <div className="split">
      <nav className="side" aria-label="Welt-Artikel">
        <input type="search" name="q" autoComplete="off" placeholder="Artikel filtern, z. B. Hafen…" aria-label="Artikel filtern" value={q} onChange={e => setQ(e.target.value)} />
        {!list ? <div className="muted xs" aria-busy="true">Lädt…</div>
          : filtered ? (filtered.length
            ? <ul>{filtered.map(a => <li key={a.id}><Link className={'tree-item' + (id === a.id ? ' on' : '')} aria-current={id === a.id ? 'page' : undefined} to={articlePath(wid, a)}>{nm(a.name, lang)}</Link></li>)}</ul>
            : <div className="muted xs">Kein Artikel passt zu «{q}». <button type="button" className="link-btn" onClick={() => setQ('')}>Filter leeren</button></div>)
          : root && <ul className="tree"><TreeNode a={root} depth={0} tree={tree} id={id} lang={lang} wid={wid} /></ul>}
      </nav>
      <main className="page"><EntityView id={id} /></main>
    </div>
  );
}
