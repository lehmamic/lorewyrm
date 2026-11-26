import { ARTICLE_CATEGORIES, CAMPAIGN_ONLY_CATEGORIES } from '../lib';
import { CATEGORY_ICONS, KindIcon } from '../components/Icon';

/** world-builder Lucide icon names, shown next to each category so the two stay in sync */
const LUCIDE_NAME: Record<string, string> = {
  general: 'file-text', geography: 'mountain', settlement: 'castle', building: 'building-2', country: 'flag', person: 'user-round',
  organisation: 'network', species: 'paw-print', culture: 'users', religion: 'church', deity: 'flame', myth: 'moon-star', tradition: 'hand-heart',
  language: 'languages', title: 'award', profession: 'hammer', military: 'swords', formation: 'shield', conflict: 'crosshair', item: 'gem',
  material: 'layers', vehicle: 'ship', technology: 'cog', spell: 'wand-sparkles', 'natural-law': 'atom', condition: 'heart-pulse', document: 'scroll',
  prose: 'book-open', plot: 'milestone', 'session-report': 'feather', scene: 'clapperboard', log: 'notebook-pen',
};

function Grid({ cats, kind }: { cats: Record<string, string>; kind: 'world' | 'doc' }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
      {Object.entries(cats).map(([k, label]) => {
        const I = CATEGORY_ICONS[k];
        return (
          <div key={k} className="panel" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
            <span className="type-icon" style={{ margin: 0 }} aria-hidden="true"><I size={16} /></span>
            <span className="grow" style={{ minWidth: 0 }}><b>{label}</b><span className="muted xs" style={{ display: 'block' }}><code>{k}</code> · {LUCIDE_NAME[k]}</span></span>
            <KindIcon kind={kind} category={k} size={13} />
          </div>
        );
      })}
    </div>
  );
}

/** demo page: every article category with its icon, as taken over from world-builder */
export function Categories() {
  return (
    <div className="page wide" style={{ maxWidth: 1200 }}>
      <div className="page-head"><div><div className="muted small">Demo</div><h1>Artikel-Kategorien</h1></div></div>
      <p className="muted small" style={{ marginTop: -8 }}>Schlüssel, Bezeichnungen, Reihenfolge und Icons wie in world-builder (<code>use-article-categories.ts</code>). Rechts das kleine Icon, wie es in Listen erscheint.</p>
      <div className="section-title" style={{ margin: '16px 0 8px' }}>World-builder · {Object.keys(ARTICLE_CATEGORIES).length}</div>
      <Grid cats={ARTICLE_CATEGORIES} kind="world" />
      <div className="section-title" style={{ margin: '20px 0 8px' }}>Nur in Kampagnen · neu, nicht in world-builder</div>
      <Grid cats={CAMPAIGN_ONLY_CATEGORIES} kind="doc" />
    </div>
  );
}
