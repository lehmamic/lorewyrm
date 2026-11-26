import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Globe, Library, Plus, Sparkles } from 'lucide-react';
import { api, cover, nm, plural, useApi, useApp } from '../lib';
import { Rich, md } from '../components/Rich';
import { MdEditor } from '../components/Editor';

const KIND_LABEL: Record<string, string> = { own: 'Eigene Welt', published: 'Offizielles Setting' };

/** all worlds with their campaigns */
export function Worlds() {
  const { worlds, campaigns, setCampaignId, lang } = useApp();
  return (
    <div className="page wide" style={{ maxWidth: 1200 }}>
      <div className="page-head"><div><div className="muted small">Bibliothek</div><h1>Welten</h1></div><span className="grow" />
        <Link className="btn" to="/studio/new/world"><Plus size={15} /> Neue Welt</Link>
        <Link className="btn primary" to="/studio/new/campaign"><Plus size={15} /> Neue Kampagne</Link>
      </div>
      <p className="muted small" style={{ marginTop: -8 }}>Eine Welt kann mehrere Kampagnen haben, jede mit eigener Gruppe. Offizielle Settings wie Faerûn sind nur der Rahmen, ohne eigene Weltbeschreibung.</p>
      <div className="world-grid">
        {worlds.map(w => (
          <article key={w.id} className="world-card">
            <Link className="cover" style={cover(w.hue, w.image)} to={'/worlds/' + w.id.slice(2)}>
              <span className="badge glass">{w.kind === 'own' ? <Globe size={12} aria-hidden="true" /> : <Library size={12} aria-hidden="true" />} {KIND_LABEL[w.kind]}</span>
              <h2>{w.name}</h2>
              {w.setting && <div className="cover-sub">{w.setting}</div>}
            </Link>
            <div className="world-body">
              <p className="small muted clamp">{w.description || 'Noch keine Beschreibung.'}</p>
              <div className="section-title" style={{ margin: '4px 0 6px' }}>Kampagnen · {w.campaigns.length}</div>
              {w.campaigns.map((c: any) => (
                <Link key={c.id} className="row-btn" to="/" onClick={() => setCampaignId(c.id)}>
                  <span className="cover-dot sm" style={cover(c.hue, c.image)} aria-hidden="true" /> {c.name}
                  <span className="muted">{c.kind === 'oneshot' ? 'One-Shot' : c.status === 'planning' ? 'Planung' : 'Aktiv'}</span>
                </Link>
              ))}
              <Link className="row-btn add" to={'/studio/new/campaign?world=' + encodeURIComponent(w.id)}><Plus size={15} aria-hidden="true" /> Kampagne in {w.name}</Link>
            </div>
          </article>
        ))}
        <Link to="/studio/new/world" className="world-card new"><Plus size={22} /><b>Neue Welt</b><span className="muted small">Eigene Welt mit Wiki oder offizielles Setting</span></Link>
      </div>
      <p className="muted xs">{plural(campaigns.length, lang, ['Kampagne', 'Kampagnen'])} in {plural(worlds.length, lang, ['Welt', 'Welten'])}</p>
    </div>
  );
}

/** one world: what it is, its wiki (if own) and its campaigns */
export function WorldOverview() {
  const { wid } = useParams();
  const { worlds, setCampaignId, askAgent, reloadMeta, lang } = useApp();
  const w = worlds.find(x => x.id === 'w:' + wid);
  const [articles] = useApi<any[]>(w?.articles ? '/api/world?worldId=' + encodeURIComponent(w.id) : null);
  const [notes, setNotes] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'' | 'saving' | 'saved' | 'error'>('');
  if (!w) return worlds.length
    ? <div className="page"><h1>Welt nicht gefunden</h1><p className="muted">Die Welt gibt es nicht mehr, oder du bist dort kein Mitglied. <Link to="/worlds">Alle Welten</Link></p></div>
    : <div className="page muted" aria-busy="true">Lädt…</div>;
  const saveNotes = async () => {
    if (notes === null || notes === (w.notes ?? '')) return;
    setSaveState('saving');
    try { await api('/api/worlds', { method: 'PUT', json: { id: w.id, notes } }); reloadMeta(); setSaveState('saved'); }
    catch { setSaveState('error'); }
  };
  const top = (articles ?? []).filter(a => a.parent === 'world:index');
  return (
    <div className="page wide" style={{ maxWidth: 1100 }}>
      <div className="banner cover" style={cover(w.hue, w.image)}>
        <span className="badge glass">{w.kind === 'own' ? <Globe size={12} /> : <Library size={12} />} {KIND_LABEL[w.kind]}</span>
        <h1>{w.name}</h1>
        {w.setting && <div className="cover-sub">{w.setting}</div>}
      </div>
      <div className="overview-grid">
        <div>
          <section className="panel">
            <div className="section-title" style={{ marginTop: 0 }}>Über diese Welt</div>
            {w.description ? <Rich html={md(w.description)} scope="world" /> : <p className="muted" style={{ marginTop: 0 }}>Noch keine Beschreibung.</p>}
            {w.kind === 'published' && (
              <>
                <div className="note">Offizielles Setting: Das Tool führt keine eigene Weltbeschreibung. Orte und Figuren kommen aus den Quellenbüchern; eigene Ergänzungen gehören in die Notizen oder in die Kampagne.</div>
                <div className="field">
                  {/* caption only: MdEditor is a composite widget and names its textarea itself (label prop) */}
                  <span className="field-caption"><span aria-hidden="true">Notizen zum Setting</span>
                    <span className="muted xs save-state" aria-live="polite">{saveState === 'saving' ? 'Speichert…' : saveState === 'saved' ? 'Gespeichert' : saveState === 'error' ? 'Nicht gespeichert. Klick ins Feld und wieder hinaus, um es nochmals zu versuchen.' : ''}</span></span>
                  <MdEditor compact rows={4} label="Notizen zum Setting" placeholder="z. B. welche Region, welches Jahr, welche Bücher am Tisch liegen…" value={notes ?? w.notes ?? ''} onChange={v => { setNotes(v); if (saveState) setSaveState(''); }}
                    onBlur={saveNotes} />
                </div>
              </>
            )}
          </section>
          {w.articles > 0 && (
            <section className="panel" style={{ marginTop: 14 }}>
              <div className="row"><div className="section-title" style={{ margin: 0 }}>Wiki · {w.articles} Artikel</div><span className="grow" /><Link className="btn small" to={`/worlds/${wid}/wiki/`}><BookOpen size={14} /> Wiki öffnen</Link></div>
              <div className="cards">
                {top.map(a => <Link key={a.id} className="card link" to={`/worlds/${wid}/wiki/${a.id.slice(6)}`}><b>{nm(a.name, lang)}</b><span className="muted xs clamp">{nm(a.description, lang)}</span></Link>)}
              </div>
            </section>
          )}
          {w.kind === 'own' && !w.articles && (
            <section className="panel empty-panel" style={{ marginTop: 14 }}>
              <BookOpen size={20} />
              <b>Noch kein Wiki</b>
              <p className="muted small">Fang mit den Grundpfeilern an: Regionen, Völker, Götter. Oder importiere bestehende Markdown-Artikel.</p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button className="btn primary" onClick={() => askAgent(`Lass uns die Welt «${w.name}» anlegen. Frag mich zuerst nach den Grundpfeilern (Ton, Regionen, Völker, Götter, Konflikte), bevor du irgendetwas vorschlägst. Erfinde nichts, was ich nicht bestätigt habe.`)}><Sparkles size={14} aria-hidden="true" /> Mit Assistent aufbauen</button>
                <button className="btn" disabled>Markdown importieren</button>
              </div>
            </section>
          )}
        </div>
        <aside>
          <section className="panel">
            <div className="row"><div className="section-title" style={{ margin: 0 }}>Kampagnen</div><span className="grow" /><Link className="icon-btn" aria-label={`Neue Kampagne in ${w.name}`} to={'/studio/new/campaign?world=' + encodeURIComponent(w.id)}><Plus size={15} aria-hidden="true" /></Link></div>
            {w.campaigns.length === 0 && <div className="muted small">Noch keine.</div>}
            {w.campaigns.map((c: any) => (
              <Link key={c.id} className="campaign-row" to="/" onClick={() => setCampaignId(c.id)}>
                <span className="cover-dot" style={cover(c.hue, c.image)} />
                <span className="grow"><b>{c.name}</b><span className="muted xs" style={{ display: 'block' }}>{c.kind === 'oneshot' ? 'One-Shot' : 'Kampagne'} · {c.status === 'planning' ? 'Planung' : 'Aktiv'}</span></span>
                <ArrowRight size={15} className="muted" aria-hidden="true" />
              </Link>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
