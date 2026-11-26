import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, ExternalLink, Lock, Pencil, Plus, Printer, User } from 'lucide-react';
import { api, ARTICLE_STATUS, byOrder, catLabel, entityPath, fetchEntity, nm, statusTip, useApi, useApp, useBusy, useT } from '../lib';
import { KindIcon } from './Icon';
import { Rich, md, sbLine } from './Rich';
import { DocCategoryCard, DocEncounters, DocNpcs, ItemEditor, lootList, OpenTodos } from './Editor';
import { SceneGraph, scenesOf } from './SceneGraph';

/** review #137: from a compendium entry back to its place in the book */
function InBook({ id }: { id: string }) {
  const { surface, setPeek, lang } = useApp();
  const [loc] = useApi<{ book: string; chapter: string; anchor: string; title: { de: string; en: string } } | null>('/api/books/locate?id=' + encodeURIComponent(id));
  if (!loc) return null;
  const base = surface === 'studio' ? '/studio/compendium/books' : '/compendium/books';
  return <Link className="btn small" to={`${base}/${loc.book}/${loc.chapter}?a=${loc.anchor}`} onClick={() => setPeek(null)} title={`Im ${lang === 'en' ? loc.title.en : loc.title.de} lesen`}><BookOpen size={13} /> Im Buch</Link>;
}

/** run: shown while running a session; transitions and encounters are shown by the run view itself */
export function EntityView({ id, compact, run, startEditing }: { id: string; compact?: boolean; run?: boolean; startEditing?: boolean }) {
  const { role, lang, index, setContext, rev, surface, worlds, user, setPeek } = useApp();
  const nav = useNavigate();
  const started = useRef(false); // open the editor once when asked to, not again after saving
  const t = useT();
  const [e, setE] = useState<any>(undefined);
  const [editing, setEditing] = useState(false);
  useEffect(() => { setE(undefined); setEditing(false); fetchEntity(id, role).then(x => { setE(x); if (startEditing && !compact && !started.current) { started.current = true; setEditing(true); } }); }, [id, role, rev]);
  useEffect(() => { if (e && !compact) setContext(`${e.kind} «${nm(e.name, lang)}» (${e.id})`); }, [e, compact, lang]);
  if (e === undefined) return <div className="muted pad" aria-busy="true">Lädt…</div>;
  if (!e) return <div className="pad" role="alert">Dieser Eintrag ist nicht sichtbar, wurde gelöscht oder existiert nicht. Prüfe den Link oder such den Eintrag über die Suche; Einträge der Spielleitung sieht nur die Spielleitung.</div>;
  // manual CRUD lives in the Studio; the web app only reads
  // review #84: a session log is edited only by its author (players too), everything else in the campaign by the DM
  const canEdit = surface === 'studio' && (e.kind === 'doc' && e.category === 'log' ? e.author === user : ['npc', 'doc'].includes(e.kind) ? role === 'dm' : e.kind === 'world' && ['owner', 'contributor'].includes(worlds.find(w => w.id === e.worldId)?.myRole));
  if (editing) return <ItemEditor id={e.id} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />;
  const html = e.html?.[lang] ?? e.html?.de ?? e.html?.en;
  const missing = e.kind !== 'npc' && e.html && !e.html[lang] && Object.values(e.html).some(Boolean);
  const children = e.kind === 'world' ? index.filter(i => i.kind === 'world' && i.id !== e.id && i.id.startsWith(e.id === 'world:index' ? 'world:' : e.id + '/') && i.id.split('/').length === (e.id === 'world:index' ? 1 : e.id.split('/').length + 1)) : [];
  return (
    <article data-id={e.id} className={'entity k-' + e.kind + (compact ? ' compact' : '')}>
      <header className="entity-head">
        <div className="crumb">
          <KindIcon kind={e.kind} /> {t((e.kind === 'world' ? 'world' : e.kind) as any) ?? e.kind}
          {e.kind === 'doc' ? <> · {catLabel(e.category)}</> : (e.category ?? e.meta?.category) && <> · {catLabel(e.category ?? e.meta?.category)}</>}
          {e.kind !== 'world' && e.meta?.status && <span className={'status s-' + e.meta.status}>{ARTICLE_STATUS[e.meta.status] ?? e.meta.status}</span>}
        </div>
        <h1>{nm(e.name, lang)}</h1>
        {lang === 'de' && e.name.en && e.name.en !== e.name.de && <div className="muted">EN: {e.name.en}</div>}
        {lang === 'en' && e.name.de && e.name.de !== e.name.en && <div className="muted">DE: {e.name.de}</div>}
        {e.description?.[lang] && <p className="lead">{e.description[lang]}</p>}
        <div className="entity-actions">
          {/* reviews #111, #112: from the side panel, editing and opening happen in the article's own view; the panel closes */}
          {canEdit && (compact
            ? <button type="button" className="btn small primary" onClick={() => { const p = entityPath(e.id, surface, e.worldId); setPeek(null); nav(p + (p.includes('?') ? '&' : '?') + 'edit=1'); }}><Pencil size={13} /> Bearbeiten</button>
            : <button type="button" className="btn small primary" onClick={() => setEditing(true)}><Pencil size={13} /> Bearbeiten</button>)}
          {compact && <Link className="btn small" to={entityPath(e.id, surface, e.worldId)} onClick={() => setPeek(null)}><ExternalLink size={13} /> {t('open')}</Link>}
          {['spell', 'monster', 'item', 'npc'].includes(e.kind) && <button type="button" className="btn small" onClick={() => printCard(e.id)}><Printer size={13} /> {t('print')}</button>}
          {['spell', 'monster', 'item', 'rule'].includes(e.kind) && <InBook id={e.id} />}
        </div>
      </header>
      {missing && <div className="note">Keine {lang === 'en' ? 'englische' : 'deutsche'} Fassung, zeige die andere Sprache.</div>}
      {e.kind === 'npc' ? <Npc e={e} compact={compact} canEdit={canEdit} />
        : (e.kind === 'doc' || e.kind === 'world') && !run ? <DocLinks e={e.kind === 'world' ? { ...e, category: e.category ?? e.meta?.category, status: e.status ?? e.meta?.status, parent: e.parent === 'world:index' ? null : e.parent } : e} html={html} compact={compact} canEdit={canEdit} />
        : <Rich html={html} selfId={e.id} className={e.kind === 'monster' || e.kind === 'statblock' ? 'statblock' : ''} />}
      {children.length > 0 && e.kind !== 'world' && (
        <section><div className="section-title">Unterartikel</div><div className="cards">{children.map(c => <a key={c.id} className="card link" data-ref={c.id} data-nav href={entityPath(c.id, surface)}><b>{nm(c.name, lang)}</b><span className="muted">{nm(c.sub, lang)}</span></a>)}</div></section>
      )}
    </article>
  );
}

/**
 * Campaign article: the text (and for a plot its scene graph) on the left, its metadata on the right,
 * like in the editor. The small preview (compact) stacks everything in one column.
 */
function DocLinks({ e, html, compact, canEdit }: { e: any; html?: string; compact?: boolean; canEdit: boolean }) {
  const { lang, byId, setPeek, bump, userName, surface } = useApp();
  // review #94: world articles get the same side panel; their siblings come from the world instead of the campaign
  const isWorld = e.kind === 'world';
  const [rawDocs, reload] = useApi<any[]>(isWorld ? `/api/items?kind=world&worldId=${encodeURIComponent(e.worldId)}` : e.campaignId ? `/api/items?kind=doc&campaignId=${encodeURIComponent(e.campaignId)}` : null);
  const docs = useMemo(() => (isWorld ? (rawDocs ?? []).map(d => ({ ...d, category: d.category ?? d.meta?.category, parent: d.parent === 'world:index' ? null : d.parent })) : rawDocs), [rawDocs, isWorld]);
  const [sessions] = useApi<any>(e.category === 'plot' && !compact ? '/api/sessions' : null);
  const [adding, setAdding] = useState<string | null>(null);
  const [busy, run] = useBusy();
  const isPlot = !isWorld && e.category === 'plot', isScene = !isWorld && e.category === 'scene';
  const parent = e.parent ? (docs ?? []).find(d => d.id === e.parent) ?? byId.get(e.parent) : null;
  const scenes = useMemo(() => (isPlot ? scenesOf(e.id, docs ?? []) : []), [isPlot, e.id, docs]);
  const external = useMemo(() => { const ids = new Set(scenes.map(x => x.id)); return (docs ?? []).filter(d => !ids.has(d.id) && scenes.some(x => (x.next ?? []).some((t: any) => t.to === d.id))); }, [scenes, docs]);
  const played = useMemo(() => new Set<string>((sessions?.sessions ?? []).flatMap((x: any) => (x.path ?? []).map((p: any) => p.scene).filter(Boolean))), [sessions]);
  const children = (docs ?? []).filter(d => d.parent === e.id && (!isPlot || d.category !== 'scene')).sort(byOrder());
  const incoming = isScene ? (docs ?? []).flatMap(d => (d.next ?? []).filter((t: any) => t.to === e.id).slice(0, 1).map((t: any) => ({ id: d.id, when: t.when }))) : [];
  const docName = (id: string) => nm((docs ?? []).find(d => d.id === id)?.name ?? byId.get(id)?.name, lang) || id.split('/').pop();
  const setNext = (sid: string, next: any[]) => run(async () => { await api('/api/items', { method: 'PUT', json: { id: sid, next } }); reload(); bump(); }, 'Übergang nicht gespeichert');
  const addScene = () => { if (!adding?.trim()) return; run(async () => { await api('/api/items', { json: { kind: 'doc', category: 'scene', parent: e.id, campaignId: e.campaignId, name: adding.trim(), body: '' } }); setAdding(null); reload(); }, 'Szene nicht angelegt'); };
  const ref = (id: string, label: any, sub?: any) => <a key={id} className="link-row" data-ref={id} data-nav href={entityPath(id, surface)}><span className="grow" style={{ minWidth: 0 }}>{sub && <span className="muted xs ellipsis" style={{ display: 'block' }}>{sub}</span>}<b className="ellipsis" style={{ display: 'block' }}>{label}</b></span></a>;
  const withEncounters = !isWorld && canEdit && !compact && ['plot', 'scene', 'settlement', 'building', 'geography'].includes(e.category);

  const graph = isPlot && (scenes.length > 0 || canEdit) && (
    <section>
      <div className="section-title row">Szenen · {scenes.length}<span className="grow" />
        {canEdit && !compact && (adding === null
          ? <button type="button" className="btn tiny" onClick={() => setAdding('')}><Plus size={12} /> Szene</button>
          : <form className="row" style={{ gap: 6 }} onSubmit={x => { x.preventDefault(); addScene(); }}><input autoFocus name="scene-title" autoComplete="off" value={adding} placeholder="z. B. Hinterhalt am Fluss…" aria-label="Titel der neuen Szene" onChange={x => setAdding(x.target.value)} onKeyDown={x => x.key === 'Escape' && setAdding(null)} /><button className="btn tiny primary" disabled={!adding.trim() || busy} aria-busy={busy}>{busy ? 'Legt an…' : 'Anlegen'}</button></form>)}
      </div>
      {compact || scenes.length === 0
        ? <div className="cards">{scenes.map(c => <a key={c.id} className="card link" data-ref={c.id} data-nav href={entityPath(c.id, surface)}><b>{nm(c.name, lang)}</b></a>)}{scenes.length === 0 && <span className="muted small">Noch keine Szenen. Leg die erste an und zieh danach Pfeile zu den möglichen Folgeszenen.</span>}</div>
        : <>
            <SceneGraph scenes={scenes} external={external} played={played} onOpen={setPeek} onChange={canEdit ? setNext : undefined} height={Math.min(640, 140 + scenes.length * 52)} />
            <div className="graph-legend muted xs">
              <span><span className="snode-dot s-played" /> gespielt</span><span><span className="snode-dot s-open" /> offen</span>{external.length > 0 && <span><span className="snode-dot s-external" /> anderer Plot</span>}
              {canEdit && <span className="grow" style={{ textAlign: 'right' }}>Pfeil vom unteren Punkt einer Szene zur nächsten ziehen. Pfeil anklicken: Bedingung ändern oder entfernen.</span>}
            </div>
          </>}
    </section>
  );

  const meta = (
    <>
      <div className="meta-sep">Einordnung</div>
      <DocCategoryCard category={e.category} />
      {isWorld && e.status && <div className="meta-kv"><span className="muted xs">Status</span><span className="tip tip-left" data-tip={statusTip(e.status)}><span className={'dot s-' + e.status} /> {ARTICLE_STATUS[e.status] ?? e.status}</span></div>}
      {e.category === 'log' && <div className="meta-kv"><span className="muted xs">Von</span><span>{userName(e.author)}{e.logKind === 'dm' ? ' (Spielleitung)' : ''}</span></div>}
      {e.category !== 'log' && <div className="meta-kv"><span className="muted xs">Gehört zu</span>{parent ? <a data-ref={parent.id} data-nav href={entityPath(parent.id, surface)}>{nm(parent.name, lang)}</a> : <span className="muted">oberste Ebene</span>}</div>}
      {isScene && <>
        <div className="meta-sep">Kommt von</div>
        {incoming.length ? incoming.map(x => ref(x.id, docName(x.id), x.when || 'Danach')) : <span className="field-hint">Keine Szene führt hierher. Hier kann eine Session beginnen.</span>}
        <div className="meta-sep">Wie geht es weiter?</div>
        {(e.next ?? []).length ? e.next.map((t: any) => ref(t.to, <><ArrowRight size={12} /> {docName(t.to)}</>, t.when || 'Danach')) : <span className="field-hint">Keine Folgeszenen. {canEdit ? 'Im Editor oder im Graph des Plots ergänzen.' : ''}</span>}
      </>}
      {!isWorld && (isPlot || isScene) && <DocNpcs doc={e} isPlot={isPlot} canEdit={canEdit && !compact} onChange={bump} />}
      {withEncounters && <DocEncounters docId={e.id} isPlot={isPlot} />}
      {canEdit && !compact && e.category !== 'log' && <OpenTodos items={e.open ?? []} onChange={open => run(async () => { await api('/api/items', { method: 'PUT', json: { id: e.id, open } }); bump(); }, 'Offene Punkte nicht gespeichert')} />}
      {/* review #87: navigation to sub-articles last; the tree on the left does the same */}
      {children.length > 0 && <>
        <div className="meta-sep">Unterartikel · {children.length}</div>
        {children.map(c => ref(c.id, nm(c.name, lang), catLabel(c.category)))}
      </>}
    </>
  );

  if (compact) return <><Rich html={html} selfId={e.id} />{graph}<div className="doc-meta-inline">{meta}</div></>;
  return (
    <>
      {/* the text column is as wide as the text, so the metadata sits right next to it; the graph needs the full width below */}
      <div className="doc-editor doc-read">
        <div className="doc-main"><Rich html={html} selfId={e.id} /></div>
        <aside className="doc-meta" aria-label="Metadaten">{meta}</aside>
      </div>
      {graph && <div className="doc-read-graph">{graph}</div>}
    </>
  );
}

/** review #106: an NPC is laid out like every other article: the text in the middle, its metadata in the side panel */
function Npc({ e, compact, canEdit }: { e: any; compact?: boolean; canEdit?: boolean }) {
  const t = useT();
  const { lang, role, byId, bump, campaignId, surface } = useApp();
  const [, run] = useBusy();
  // reviews #117, #118: plots and scenes this NPC is assigned to
  const [docs] = useApi<any[]>(e.campaignId ? `/api/items?kind=doc&campaignId=${encodeURIComponent(e.campaignId ?? campaignId)}` : null);
  const appears = (docs ?? []).filter(d => (d.npcs ?? []).includes(e.id));
  const field = (k: string, label: any) => e[k] ? <section className="npc-section"><h3>{t(label)}</h3><Rich html={md(String(e[k]))} selfId={e.id} /></section> : null;
  const loot = lootList(e.loot);
  const sb = e.statblockEntity;
  const main = (
    <>
      {e.html?.de && <Rich html={e.html.de} selfId={e.id} />}
      {field('appearance', 'appearance')}
      {field('background', 'background')}
      {field('motivation', 'motivation')}
      {field('relations', 'relations')}
      {role === 'dm' && e.secret && <section className="npc-section secret"><h3><Lock size={13} /> {t('secret')}</h3><Rich html={md(e.secret)} selfId={e.id} /></section>}
      {field('rumors', 'rumors')}
      {sb && !compact && <section className="npc-section"><h3>{t('statblock')}: {nm(sb.name, lang)}</h3><Rich html={sb.html[lang] ?? sb.html.en ?? sb.html.de} className="statblock" /></section>}
    </>
  );
  const meta = (
    <>
      <div className="meta-sep">Einordnung</div>
      <div className="type-row on cat-card"><span className="type-icon"><User size={15} /></span><span className="grow"><b>NSC</b><span className="muted xs">{e.role || 'Ohne Rolle'}</span></span></div>
      <div className="meta-kv"><span className="muted xs">Fraktion</span>{e.groupRef ? <a data-ref={e.groupRef} href={entityPath(e.groupRef, surface)}>{e.group}</a> : <span className={e.group ? '' : 'muted'}>{e.group || '–'}</span>}</div>
      <div className="meta-kv"><span className="muted xs">{t('location')}</span>{e.locationRef ? <a data-ref={e.locationRef} href={entityPath(e.locationRef, surface)}>{e.location}</a> : <span className={e.location ? '' : 'muted'}>{e.location || '–'}</span>}</div>
      <div className="meta-sep">{t('statblock')}</div>
      {sb ? <a className="link-row" data-ref={sb.id} href={entityPath(sb.id, surface)}><span className="grow"><span className="muted xs" style={{ display: 'block' }}>{sbLine(sb.meta)}</span><b>{nm(sb.name, lang)}</b></span></a>
        : <span className="field-hint">{e.statblockText ?? 'Noch keiner zugewiesen.'}</span>}
      {loot.length > 0 && <>
        <div className="meta-sep">{t('loot')} · {loot.length}</div>
        <div className="npc-loot">{loot.map(v => byId.get(v) ? <a key={v} className="chip-sel ref" data-ref={v} href={entityPath(v, surface)}>{nm(byId.get(v)!.name, lang)}</a> : <span key={v} className="chip-sel">{v}</span>)}</div>
      </>}
      {appears.length > 0 && <>
        <div className="meta-sep">Kommt vor in · {appears.length}</div>
        {appears.map(d => <a key={d.id} className="link-row" data-ref={d.id} data-nav href={entityPath(d.id, surface)}><span className="grow"><span className="muted xs" style={{ display: 'block' }}>{catLabel(d.category)}</span><b>{nm(d.name, lang)}</b></span></a>)}
      </>}
      {canEdit && !compact && <OpenTodos items={e.open ?? []} onChange={open => run(async () => { await api('/api/items', { method: 'PUT', json: { id: e.id, open } }); bump(); }, 'Offene Punkte nicht gespeichert')} />}
    </>
  );
  if (compact) return <div className="npc">{main}<div className="doc-meta-inline">{meta}</div></div>;
  return (
    <div className="doc-editor doc-read npc">
      <div className="doc-main">{main}</div>
      <aside className="doc-meta" aria-label="Metadaten">{meta}</aside>
    </div>
  );
}

function printCard(id: string) {
  const el = document.querySelector(`.entity[data-id="${CSS.escape(id)}"]`);
  el?.classList.add('printing');
  document.body.dataset.print = id;
  setTimeout(() => { window.print(); delete document.body.dataset.print; el?.classList.remove('printing'); }, 50);
}
