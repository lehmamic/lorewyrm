import { useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ReactFlow, Background, BackgroundVariant, Controls, MarkerType, Handle, Position, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import { ChevronRight, FileText, Lock, MapPin, Network, ScrollText, Sparkles, Swords, User } from 'lucide-react';
import { useApi, useApp, useT } from '../lib';

function layout(nodes: Node[], edges: Edge[]) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 40, ranksep: 60 });
  g.setDefaultEdgeLabel(() => ({}));
  nodes.forEach(n => g.setNode(n.id, { width: (n.data as any).w ?? 200, height: 80 }));
  edges.forEach(e => g.setEdge(e.source, e.target));
  dagre.layout(g);
  return nodes.map(n => { const p = g.node(n.id); return { ...n, position: { x: p.x - p.width / 2, y: p.y - p.height / 2 } }; });
}

function Card({ data }: { data: any }) {
  const vertical = data.dir === 'TB';
  return (
    <div className={'gnode g-' + data.type} style={{ width: data.w ?? 200 }}>
      <Handle type="target" position={vertical ? Position.Top : Position.Left} />
      <div className="gnode-type"><i />{data.label2}</div>
      <div className="gnode-title">{data.title}</div>
      {data.sub && <div className="gnode-sub">{data.sub}</div>}
      {data.badges?.length > 0 && <div className="chips">{data.badges.map((b: any, i: number) => <span key={i}>{b}</span>)}</div>}
      <Handle type="source" position={vertical ? Position.Bottom : Position.Right} />
    </div>
  );
}
const nodeTypes = { card: Card };
const TYPE_COLOR: Record<string, string> = { campaign: 'var(--npc)', arc: 'var(--spell)', phase: 'var(--accent)' };

export function Campaign({ base = '/plot', encBase = '/encounters' }: { base?: string; encBase?: string }) {
  const { phase } = useParams();
  const [data] = useApi<any>('/api/campaign');
  const { role } = useApp();
  if (role !== 'dm') return <div className="page"><h1>Kampagne</h1><p className="muted">Nur für den DM sichtbar. Spieler sehen Sessions, Welt und Kompendium.</p></div>;
  if (!data) return <div className="page muted" aria-busy="true">Lädt…</div>;
  if (!data.meta?.plot) return <NoPlot data={data} />;
  return phase ? <PhaseView data={data} phaseId={decodeURIComponent(phase)} base={base} encBase={encBase} /> : <Overview data={data} base={base} />;
}

function NoPlot({ data }: { data: any }) {
  const { askAgent } = useApp();
  const c = data.meta;
  return (
    <div className="page">
      <div className="page-head"><div><div className="muted small">{c.name}</div><h1>Plot & NSCs</h1></div></div>
      <div className="empty">
        <Network size={24} />
        <b>{c.kind === 'oneshot' ? 'One-Shot ohne Handlungsbogen' : 'Noch kein Handlungsbogen'}</b>
        <p className="small" style={{ maxWidth: 460, margin: 0 }}>{c.kind === 'oneshot' ? 'Für einen One-Shot reichen Szenen, NSCs und Begegnungen. Der Graph entsteht, sobald NSCs mit Beziehungen da sind.' : 'Arcs und Phasen bilden das Gerüst. NSCs, Orte, Quests und Begegnungen hängen sich an die Phasen und erscheinen hier als Graph.'}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" onClick={() => askAgent(`Lass uns ${c.kind === 'oneshot' ? 'die Szenen für den One-Shot' : 'den Handlungsbogen'} «${c.name}» skizzieren. Frag mich zuerst nach Grundidee, Antagonist und Ziel der Gruppe.`)}><Sparkles size={14} /> Mit Assistent skizzieren</button>
          <button className="btn" disabled>Arc anlegen</button>
        </div>
      </div>
    </div>
  );
}

function DocList({ ids, data, icon: I = FileText }: { ids: string[]; data: any; icon?: any }) {
  const { setPeek } = useApp();
  const name = (id: string) => (data.docs.find((d: any) => d.id === id)?.name.de ?? id).replace(/^Phase \d+(, (Teil \d+|Quest))?:?\s*/, '').replace(/^Quest:\s*/, '');
  return <>{ids.map(d => <button key={d} className="row-btn" data-ref={d}><I size={15} /> {name(d)}</button>)}</>;
}

function Overview({ data, base }: { data: any; base: string }) {
  const nav = useNavigate();
  const { setPeek } = useApp();
  const t = useT();
  const { nodes, edges } = useMemo(() => {
    const nodes: Node[] = [{ id: 'c', type: 'card', data: { type: 'campaign', label2: 'Kampagne', title: data.campaign.title, sub: 'Leveling via XP', w: 220 }, position: { x: 0, y: 0 }, style: { ['--gc' as any]: TYPE_COLOR.campaign } }];
    const edges: Edge[] = [];
    for (const arc of data.campaign.arcs) {
      nodes.push({ id: arc.id, type: 'card', data: { type: 'arc', label2: 'Arc', title: arc.title, w: 240 }, position: { x: 0, y: 0 }, style: { ['--gc' as any]: TYPE_COLOR.arc } });
      edges.push({ id: 'c-' + arc.id, source: 'c', target: arc.id });
      let prev = arc.id;
      for (const p of arc.phases) {
        const encs = data.encounters.filter((e: any) => e.phase === p.id).length;
        nodes.push({ id: p.id, type: 'card', data: { type: 'phase', label2: `Phase ${p.title.split(':')[0]}`, title: p.title.replace(/^\d+: /, ''), w: 210,
          badges: [p.parts.length && `${p.parts.length} Teile`, p.quests.length && `${p.quests.length} Quests`, p.npcs.length && `${p.npcs.length} NSCs`, encs && `${encs} Begegnungen`].filter(Boolean) }, position: { x: 0, y: 0 }, style: { ['--gc' as any]: TYPE_COLOR.phase } });
        edges.push({ id: prev + '-' + p.id, source: prev, target: p.id, markerEnd: { type: MarkerType.ArrowClosed }, animated: prev !== arc.id });
        prev = p.id;
      }
    }
    return { nodes: layout(nodes, edges), edges };
  }, [data]);
  return (
    <div className="page wide">
      <div className="page-head"><div><div className="muted small">Kampagne</div><h1>{data.campaign.title}</h1></div></div>
      <p className="muted small">Kampagne, Arc, Phase. Klick auf eine Phase öffnet den Drill-down mit NSCs, Beziehungen, Quests und Begegnungen.</p>
      <div className="graph" style={{ height: 280 }}>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView proOptions={{ hideAttribution: true }}
          onNodeClick={(_, n) => n.id.startsWith('phase:') && nav(base + '/' + encodeURIComponent(n.id))} nodesDraggable={false}>
          <Background variant={BackgroundVariant.Dots} gap={18} size={1.5} />
        </ReactFlow>
      </div>
      {/* keyboard and screen reader alternative to the graph: every phase as a link */}
      <nav className="phase-links" aria-label="Phasen">
        {data.campaign.arcs.map((a: any) => (
          <div key={a.id} className="phase-links-arc">
            <span className="muted xs">{a.title}</span>
            <ul>{a.phases.map((p: any) => <li key={p.id}><Link to={base + '/' + encodeURIComponent(p.id)}>Phase {p.title.split(':')[0]}: {p.title.replace(/^\d+: /, '')}</Link></li>)}</ul>
          </div>
        ))}
      </nav>
      <div className="cols">
        <section className="panel"><div className="section-title">Kampagnendokumente</div><DocList ids={data.campaign.docs} data={data} icon={ScrollText} /></section>
        {data.campaign.arcs.map((a: any) => <section key={a.id} className="panel"><div className="section-title">{a.title}</div><DocList ids={a.docs} data={data} /></section>)}
        <section className="panel">
          <div className="section-title">{t('npcs')} · {data.npcs.length}</div>
          {data.npcs.slice(0, 8).map((n: any) => <button key={n.id} className="row-btn" data-ref={n.id}><User size={15} /> {n.name.de} <span className="muted">{n.role}</span></button>)}
        </section>
      </div>
    </div>
  );
}

const GROUP_COLORS = ['var(--npc)', 'var(--accent)', 'var(--world)', 'var(--spell)', 'var(--rule)', 'var(--item)'];

function PhaseView({ data, phaseId, base, encBase }: { data: any; phaseId: string; base: string; encBase: string }) {
  const { setPeek, lang } = useApp();
  const t = useT();
  const arc = data.campaign.arcs.find((a: any) => a.phases.some((p: any) => p.id === phaseId));
  const phase = arc?.phases.find((p: any) => p.id === phaseId);
  const npcs = data.npcs.filter((n: any) => n.phase === phaseId);
  const encs = data.encounters.filter((e: any) => e.phase === phaseId);
  const docName = (id: string) => data.docs.find((d: any) => d.id === id)?.name.de?.replace(/^Phase \d+(, (Teil|Quest) \d*:?)?:?\s*/, '').replace(/^Quest:\s*/, '') ?? id;

  const { nodes, edges } = useMemo(() => {
    if (!phase) return { nodes: [], edges: [] };
    const groups = [...new Set(npcs.map((n: any) => n.group))] as string[];
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    const row = new Map<string, number>();
    groups.forEach((g, i) => nodes.push({ id: 'g:' + g, type: 'card', data: { type: 'group', label2: 'Gruppe', title: g, w: 190, dir: 'TB' }, position: { x: i * 240, y: 0 }, style: { ['--gc' as any]: GROUP_COLORS[i % 6] } }));
    for (const n of npcs) {
      const gi = groups.indexOf(n.group);
      const r = (row.get(n.group) ?? 0) + 1; row.set(n.group, r);
      nodes.push({ id: n.id, type: 'card', data: { type: 'npc', label2: n.role ?? 'NSC', title: n.name.de, sub: n.location?.split(/[,.]/)[0], w: 210, dir: 'TB',
        badges: [n.secret && <span className="row" style={{ gap: 3 }}><Lock size={10} />Geheimnis</span>, n.statblock && <span className="row" style={{ gap: 3 }}><Swords size={10} />Statblock</span>].filter(Boolean) },
        position: { x: gi * 240 - 10, y: 10 + r * 124 }, style: { ['--gc' as any]: GROUP_COLORS[gi % 6] } });
      edges.push({ id: 'g' + n.id, source: 'g:' + n.group, target: n.id, style: { strokeDasharray: '4 4', opacity: 0.5 } });
      for (const rel of n.relationIds ?? []) edges.push({ id: n.id + rel, source: n.id, target: rel, animated: true, markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--accent)' }, style: { stroke: 'var(--accent)', strokeWidth: 1.5 }, type: 'smoothstep' });
    }
    return { nodes, edges };
  }, [phaseId, data]);

  if (!phase) return <div className="page"><h1>Phase nicht gefunden</h1><p className="muted">Die Phase wurde umbenannt oder gelöscht. <Link to={base}>Zurück zur Kampagnenübersicht</Link></p></div>;
  return (
    <div className="page wide">
      <div className="crumb"><Link to={base}>{data.campaign.title}</Link><ChevronRight size={12} />{arc.title}<ChevronRight size={12} />Phase {phase.title.split(':')[0]}</div>
      <h1 style={{ marginTop: 6 }}>{phase.title.replace(/^\d+: /, '')}</h1>
      <div className="phase-grid">
        <div>
          <section className="panel" style={{ marginBottom: 12 }}><div className="section-title">{t('parts')}</div><DocList ids={phase.parts} data={data} /></section>
          {phase.quests.length > 0 && <section className="panel" style={{ marginBottom: 12 }}><div className="section-title">{t('quests')}</div><DocList ids={phase.quests} data={data} icon={ScrollText} /></section>}
          {phase.places.length > 0 && <section className="panel" style={{ marginBottom: 12 }}><div className="section-title">{t('places')}</div><DocList ids={phase.places} data={data} icon={MapPin} /></section>}
          {(() => { const known = new Set([...phase.parts, ...phase.quests, ...phase.places]); const extra = data.docs.filter((d: any) => d.phase === phaseId && !known.has(d.id)).map((d: any) => d.id);
            return extra.length > 0 && <section className="panel" style={{ marginBottom: 12 }}><div className="section-title">Eigene Dokumente</div><DocList ids={extra} data={data} /></section>; })()}
          <section className="panel"><div className="section-title">{t('encounters')}</div>
            {encs.length === 0 && <div className="muted small">Keine</div>}
            {encs.map((e: any) => <Link key={e.id} className="row-btn" to={encBase + '/' + encodeURIComponent(e.id)}><Swords size={15} aria-hidden="true" /> {e.title.replace(/^\d+\.\s*/, '')} <span className="muted">{e.count}</span></Link>)}
          </section>
        </div>
        <div>
          <div className="row"><div className="section-title" style={{ margin: 0 }}>{t('npcs')} & {t('relations')}</div><span className="grow" />
            <div className="legend"><span><i className="grp" /> Gruppe</span><span><i className="rel" /> Beziehung</span></div></div>
          {npcs.length === 0 ? <div className="empty" style={{ marginTop: 10 }}>Für diese Phase ist noch keine Besetzung erfasst.</div> : (
            <div className="graph" style={{ height: 'calc(100vh - 170px)', minHeight: 520 }}>
              <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView proOptions={{ hideAttribution: true }} onNodeClick={(_, n) => n.id.startsWith('npc:') && setPeek(n.id)}>
                <Background variant={BackgroundVariant.Dots} gap={18} size={1.5} />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
          )}
          {/* keyboard and screen reader alternative to the graph: every NSC as a reference (peek on Enter) */}
          {npcs.length > 0 && (
            <ul className="phase-npc-links" aria-label={`${t('npcs')} dieser Phase`}>
              {npcs.map((n: any) => <li key={n.id}><button type="button" className="row-btn" data-ref={n.id}><User size={14} aria-hidden="true" /> {n.name.de}{n.group && <span className="muted">{n.group}</span>}</button></li>)}
            </ul>
          )}
          <p className="muted xs">Beziehungen werden aus «Beziehungen» und «Verbirgt» der Besetzung erkannt. Klick (oder Enter in der Liste) öffnet das NSC-Blatt im Seitenpanel.{lang === 'en' && ' Campaign texts are German only.'}</p>
        </div>
      </div>
    </div>
  );
}
