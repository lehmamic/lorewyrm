import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fmtNum, nm, plural, systemLabel, useApi, useApp, useT, useUrlState, entityPath, MAUSRITTER } from '../lib';
import { KIND_ICONS } from '../components/Icon';
import { Select } from '../components/Select';
import { BookOpen } from 'lucide-react';
import { Books } from './Books';

const KINDS = ['spell', 'monster', 'item', 'rule'] as const;
/** the compendium differs per rule system: tab labels, filters and the chips in the list */
const KIND_LABEL: Record<string, Partial<Record<string, string>>> = { [MAUSRITTER]: { spell: 'Zauber', monster: 'Kreaturen', item: 'Ausrüstung', rule: 'Regeln & Tabellen' } };
const MR_ORDER = ['rule', 'spell', 'monster', 'item'] as const;
/** rows rendered at most; the count says when the list is cut */
const MAX_ROWS = 400;

/** base: route prefix, so the same compendium serves the web app and the studio */
export function Compendium({ base = '/compendium', system, campaignName }: { base?: string; system?: string; campaignName?: string }) {
  const { kind = 'spell' } = useParams();
  const t = useT();
  const { lang, setPeek, peek, surface } = useApp();
  const sys = system ?? 'D&D 2024';
  const mr = sys === MAUSRITTER;
  const books = kind === 'books';
  const [list] = useApi<any[]>(books ? null : `/api/compendium?kind=${kind}&system=${encodeURIComponent(sys)}`);
  // search and facets live in the URL (deep-linkable); a tab change keeps the search but resets the facets
  const [q, setQ] = useUrlState('q', '');
  const [fa, setFa] = useUrlState('fa', '');
  const [fb, setFb] = useUrlState('fb', '');
  const f = { a: fa, b: fb };
  const facets: Record<string, (e: any) => string | undefined> = mr ? {
    spell: () => undefined,
    monster: e => e.meta.type,
    item: e => e.meta.type,
    rule: e => e.meta.tag ?? '–',
  } : {
    spell: e => (e.meta.level === 0 ? t('cantrip') : `${t('level')} ${e.meta.level}`),
    monster: e => e.meta.cr && `CR ${e.meta.cr}`,
    item: e => e.meta.rarity,
    rule: e => e.meta.tag ?? '–',
  };
  const second: Record<string, (e: any) => string[]> = mr ? {
    spell: () => [], monster: () => [], rule: () => [],
    item: e => [e.meta.cls ?? e.meta.cat].filter(Boolean),
  } : {
    spell: e => e.meta.classes ?? [],
    monster: e => [e.meta.type?.split(' ').slice(1).join(' ').replace(/\(.*\)/, '').trim()].filter(Boolean),
    item: e => [e.meta.type],
    rule: () => [],
  };
  const rows = useMemo(() => {
    const n = q.toLowerCase();
    return (list ?? [])
      .filter(e => !n || [e.name.de, e.name.en, nm(e.sub, lang)].some((x: string) => x?.toLowerCase().includes(n)))
      .filter(e => !f.a || facets[kind](e) === f.a)
      .filter(e => !f.b || second[kind](e).includes(f.b))
      .sort((a, b) => (mr && kind === 'spell' ? a.meta.roll - b.meta.roll : 0) || nm(a.name, lang).localeCompare(nm(b.name, lang), lang));
  }, [list, q, fa, fb, lang, kind]);
  const opts = (fn: (e: any) => any) => [...new Set((list ?? []).flatMap(e => [fn(e)].flat()).filter(Boolean))].sort((a: any, b: any) => String(a).localeCompare(String(b), undefined, { numeric: true }));

  return (
    <div className="page wide" style={{ maxWidth: 1100 }}>
      <div className="page-head"><div>{campaignName && <div className="muted small">{campaignName}</div>}<h1>{t('compendium')}</h1></div><span className="muted">{systemLabel(sys)} · {mr ? 'Deutsch, Zusammenfassung des Regelbuchs' : 'EN/DE'}</span></div>
      <nav className="tabs" aria-label="Kompendium-Bereiche">
        {(mr ? MR_ORDER : KINDS).map(k => { const I = KIND_ICONS[k]; return <Link key={k} to={base + '/' + k + (q ? '?q=' + encodeURIComponent(q) : '')} aria-current={k === kind ? 'page' : undefined} className={k === kind ? 'on' : ''}><I size={14} aria-hidden="true" /> {KIND_LABEL[sys]?.[k] ?? t(k)}</Link>; })}
        <Link to={base + '/books'} aria-current={books ? 'page' : undefined} className={books ? 'on' : ''}><BookOpen size={14} aria-hidden="true" /> Quellen</Link>
      </nav>
      {books ? <Books base={base + '/books'} system={sys} /> : <>
      <div className="toolbar">
        <input type="search" name="q" autoComplete="off" aria-label="Kompendium durchsuchen" placeholder={mr ? 'Suchen, z. B. Fackel…' : 'Suchen, z. B. Goblin…'} value={q} onChange={e => setQ(e.target.value)} />
        {opts(facets[kind]).length > 0 && <Select aria-label={mr ? 'Nach Typ filtern' : kind === 'spell' ? 'Nach Grad filtern' : kind === 'monster' ? 'Nach Herausforderungsgrad filtern' : kind === 'item' ? 'Nach Seltenheit filtern' : 'Nach Thema filtern'} value={fa} onChange={e => setFa(e.target.value)}><option value="">{t('all')}</option>{opts(facets[kind]).map((o: any) => <option key={o}>{o}</option>)}</Select>}
        {kind !== 'rule' && opts(second[kind]).length > 0 && <Select aria-label={mr ? 'Nach Kategorie filtern' : kind === 'spell' ? 'Nach Klasse filtern' : 'Nach Typ filtern'} value={fb} onChange={e => setFb(e.target.value)}><option value="">{t('all')}</option>{opts(second[kind]).map((o: any) => <option key={o}>{o}</option>)}</Select>}
        <span className="muted small num" aria-live="polite">{!list ? 'Lädt…' : rows.length > MAX_ROWS ? `${fmtNum(MAX_ROWS, lang)} von ${plural(rows.length, lang, ['Eintrag', 'Einträgen'])} angezeigt, Suche eingrenzen` : plural(rows.length, lang, ['Eintrag', 'Einträge'])}</span>
      </div>
      {!list ? <div className="muted" aria-busy="true">Lädt…</div>
        : rows.length === 0 ? <div className="empty-hint">Nichts gefunden{q ? ` zu «${q}»` : ''}. {(q || fa || fb) && <button type="button" className="link-btn" onClick={() => { setQ(''); setFa(''); setFb(''); }}>Suche und Filter zurücksetzen</button>}</div>
        : <table className="list comp-list">
        <tbody>
          {rows.slice(0, MAX_ROWS).map(e => (
            // the name is a real link (keyboard, ⌘-click); a click anywhere else on the row opens the side panel too
            <tr key={e.id} className={peek === e.id ? 'sel' : ''} onClick={ev => { if (!(ev.target as HTMLElement).closest('a, button')) setPeek(e.id); }}>
              <td><a className="comp-name" data-ref={e.id} href={entityPath(e.id, surface)}><b>{nm(e.name, lang)}</b></a>{e.name.en !== e.name.de && <div className="muted small">{lang === 'de' ? e.name.en : e.name.de}</div>}</td>
              <td className="muted">{nm(e.sub, lang)}</td>
              <td className="right">
                {mr ? <MrChips kind={kind} m={e.meta} /> : <>
                {kind === 'monster' && <span className="chips"><span>CR {e.meta.cr}</span><span>AC {e.meta.ac}</span><span>HP {e.meta.hp}</span></span>}
                {kind === 'spell' && <span className="chips">{e.meta.concentration && <span title="Konzentration">Konz.</span>}{e.meta.ritual && <span>Ritual</span>}</span>}
                {kind === 'item' && <span className={'rarity r-' + (e.meta.rarity ?? '').replace(' ', '')}>{e.meta.rarity}</span>}
                </>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>}
      </>}
    </div>
  );
}

/** Mausritter: the values a table needs at a glance */
function MrChips({ kind, m }: { kind: string; m: any }) {
  if (kind === 'monster') return <span className="chips">{m.warband && <span title="Kriegsbundgröße">Kriegsbund</span>}<span>TP {m.hp}</span><span>STÄ {m.str}</span><span>GES {m.dex}</span><span>WIL {m.wil}</span>{m.armour > 0 && <span>Rüstung {m.armour}</span>}</span>;
  if (kind === 'item') return <span className="chips">{m.dmg && <span>{m.dmg}</span>}{m.armour && <span>{m.armour} VTD</span>}{m.shape && m.shape !== 'one' && <span title="belegt zwei Inventarplätze">2 Plätze</span>}{m.price !== undefined && <span>{m.price} Kerne</span>}</span>;
  if (kind === 'spell') return <span className="chips"><span title="Zufallszauber: 2W8">2W8 · {m.roll}</span></span>;
  return null;
}
