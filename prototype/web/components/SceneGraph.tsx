import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, type ReactFlowInstance, Background, BackgroundVariant, Controls, MarkerType, Handle, Position, type Node, type Edge, type Connection } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import { Check, Play, Trash2 } from 'lucide-react';
import { byOrder, nm, useApp } from '../lib';

export type Transition = { to: string; when?: string };
/** played: on the way so far, current: where the table is, option: a possible next scene, open: not played yet, external: outside this plot */
type NodeState = 'current' | 'played' | 'option' | 'open' | 'external';

const STATE_TEXT: Record<NodeState, string> = { current: ', aktuelle Szene', played: ', gespielt', option: ', Möglichkeit', open: ', offen', external: ', anderer Plot' };
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function SceneNode({ data }: { data: any }) {
  const st: NodeState = data.state;
  return (
    <div className={'snode s-' + st} title={data.title}>
      <Handle type="target" position={Position.Top} />
      <div className="snode-row">
        {st === 'current' ? <Play size={12} aria-hidden /> : st === 'played' ? <Check size={12} aria-hidden /> : st === 'option' ? <span className="snode-num" aria-hidden>{data.num}</span> : null}
        <span className="snode-title">{data.title}</span>
        {/* the state is shown by colour and icon; screen readers get it as text */}
        <span className="sr-only">{STATE_TEXT[st]}{st === 'option' ? ` ${data.num}` : ''}</span>
      </div>
      {data.sub && <div className="snode-sub">{data.sub}</div>}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
const nodeTypes = { scene: SceneNode };

function layout(nodes: Node[], edges: Edge[], w: number, h: number) {
  const g = new dagre.graphlib.Graph();
  const labels = edges.some(e => e.label);
  g.setGraph({ rankdir: 'TB', nodesep: labels ? 48 : 24, ranksep: labels ? 30 : 40, edgesep: 24 });
  g.setDefaultEdgeLabel(() => ({}));
  nodes.forEach(n => g.setNode(n.id, { width: w, height: h }));
  // labelled edges reserve room for their text, so conditions of branching edges do not overlap
  edges.forEach(e => g.setEdge(e.source, e.target, e.label ? { width: Math.min(220, String(e.label).length * 6.2 + 12), height: 18, labelpos: 'c' } : {}));
  dagre.layout(g);
  return nodes.map(n => { const p = g.node(n.id); return { ...n, position: { x: p.x - w / 2, y: p.y - h / 2 } }; });
}

/**
 * Scenes as a graph: each scene points to its possible next scenes, labelled with the condition.
 * Read-only while running a session (current, played way, options), editable in the plot view
 * (drag from a scene's lower dot to another scene, click an arrow to change or remove it).
 */
export function SceneGraph({ scenes, external = [], current, played, path = [], options = [], onOpen, onChange, height = 420, compact }: {
  scenes: any[]; external?: any[]; current?: string | null; played?: Set<string>; path?: string[]; options?: string[];
  onOpen?: (id: string) => void; onChange?: (sceneId: string, next: Transition[]) => void; height?: number; compact?: boolean;
}) {
  const { lang } = useApp();
  const [edgeSel, setEdgeSel] = useState<{ from: string; idx: number } | null>(null);
  const all = useMemo(() => [...scenes, ...external.filter(x => !scenes.some(s => s.id === x.id))], [scenes, external]);
  const byId = useMemo(() => new Map(all.map(s => [s.id, s])), [all]);
  const ext = useMemo(() => new Set(external.map(x => x.id)), [external]);
  // consecutive scene pairs of the way so far, to draw the way as a strong line
  const walked = useMemo(() => { const set = new Set<string>(); for (let i = 1; i < path.length; i++) set.add(path[i - 1] + '>' + path[i]); return set; }, [path]);

  const W = compact ? 160 : 200, H = compact ? 40 : 54;
  const { nodes, edges } = useMemo(() => {
    const state = (id: string): NodeState => id === current ? 'current' : options.includes(id) ? 'option' : played?.has(id) ? 'played' : ext.has(id) && !scenes.some(s => s.id === id) ? 'external' : 'open';
    const ns: Node[] = all.map(s => ({ id: s.id, type: 'scene', position: { x: 0, y: 0 }, data: { title: nm(s.name, lang), state: state(s.id), num: options.indexOf(s.id) + 1, sub: !compact && ext.has(s.id) && !scenes.some(x => x.id === s.id) ? 'anderer Plot' : undefined },
      // fixed size and handle positions: the layout assumes them, so React Flow needs no measuring (nodes and edges never vanish on re-render)
      width: W, height: H, handles: [
        { type: 'target' as const, position: Position.Top, x: W / 2 - 4, y: -4, width: 8, height: 8 },
        { type: 'source' as const, position: Position.Bottom, x: W / 2 - 4, y: H - 4, width: 8, height: 8 },
      ] }));
    const es: Edge[] = [];
    for (const s of all) (s.next ?? []).forEach((t: Transition, idx: number) => {
      if (!byId.has(t.to)) return;
      const onWay = walked.has(s.id + '>' + t.to);
      const live = s.id === current;
      const sel = edgeSel?.from === s.id && edgeSel?.idx === idx;
      es.push({
        id: `${s.id}>${t.to}#${idx}`, source: s.id, target: t.to, label: compact ? undefined : t.when || undefined,
        className: 'sedge' + (onWay ? ' walked' : '') + (live ? ' live' : '') + (sel ? ' sel' : ''), animated: live,
        markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 }, data: { from: s.id, idx },
      });
    });
    return { nodes: layout(ns, es, W, H), edges: es };
  }, [all, current, played, options, walked, compact, lang, edgeSel, byId, ext, scenes]);

  // large graphs would shrink to an unreadable size with fitView: keep a readable zoom,
  // start at the top (plot view) or center the current scene (running a session), pan to see the rest
  const rf = useRef<ReactFlowInstance | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const place = () => {
    const inst = rf.current, el = box.current;
    if (!inst || !el || !nodes.length) return;
    const xs = nodes.map(n => n.position.x), ys = nodes.map(n => n.position.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs) + W, minY = Math.min(...ys), maxY = Math.max(...ys) + H;
    const w = el.clientWidth, h = el.clientHeight;
    const readable = compact ? 0.7 : 0.75;
    if (Math.min(w / (maxX - minX + 60), h / (maxY - minY + 60)) >= readable) { inst.fitView({ padding: 0.15, maxZoom: 1 }); return; }
    const z = Math.max(readable, Math.min(1, w / (maxX - minX + 60)));
    const focus = current ? nodes.find(n => n.id === current) : undefined;
    if (focus) inst.setCenter(focus.position.x + W / 2, focus.position.y + H / 2, { zoom: z, duration: reducedMotion() ? 0 : 250 });
    else inst.setViewport({ x: w / 2 - ((minX + maxX) / 2) * z, y: 24 - minY * z, zoom: z });
  };
  useEffect(place, [current, nodes.length, compact]);

  const connect = (c: Connection) => {
    if (!onChange || !c.source || !c.target || c.source === c.target) return;
    const s = byId.get(c.source);
    if (!s || (s.next ?? []).some((t: Transition) => t.to === c.target)) return;
    onChange(s.id, [...(s.next ?? []), { to: c.target, when: '' }]);
    setEdgeSel({ from: s.id, idx: (s.next ?? []).length });
  };
  const selScene = edgeSel && byId.get(edgeSel.from);
  const selT: Transition | undefined = selScene?.next?.[edgeSel!.idx];

  return (
    <div ref={box} className={'scene-graph' + (compact ? ' compact' : '')} style={{ height }}
      onKeyDown={e => {
        // keyboard: Enter on a focused scene opens it, like a click
        const n = (e.target as HTMLElement).closest?.('.react-flow__node') as HTMLElement | null;
        if (e.key === 'Enter' && n?.dataset.id && onOpen) { e.preventDefault(); onOpen(n.dataset.id); }
      }}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onInit={i => { rf.current = i; place(); }} minZoom={0.3} maxZoom={1.5} panOnScroll zoomOnScroll={false}
        nodesDraggable={false} nodesConnectable={!!onChange} elementsSelectable proOptions={{ hideAttribution: true }}
        onNodeClick={(_, n) => onOpen?.(n.id)} onConnect={connect}
        onEdgeClick={(_, e) => onChange && setEdgeSel(e.data as any)} onPaneClick={() => setEdgeSel(null)}>
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
        {!compact && <Controls showInteractive={false} />}
      </ReactFlow>
      {onChange && selScene && selT && (
        <div className="edge-panel" role="group" aria-label="Übergang bearbeiten">
          <span className="muted xs ellipsis">{nm(selScene.name, lang)} → {nm(byId.get(selT.to)?.name, lang)}</span>
          <input autoFocus name="transition-when" autoComplete="off" placeholder="Wann? z. B. wenn sie dem Boten folgen…" aria-label={`Bedingung für ${nm(selScene.name, lang)} → ${nm(byId.get(selT.to)?.name, lang)}`} defaultValue={selT.when ?? ''} key={edgeSel!.from + edgeSel!.idx}
            onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEdgeSel(null); }}
            onBlur={e => { if (e.target.value !== (selT.when ?? '')) onChange(selScene.id, selScene.next.map((t: Transition, i: number) => (i === edgeSel!.idx ? { ...t, when: e.target.value } : t))); }} />
          <button type="button" className="icon-btn sm" aria-label="Übergang entfernen" title="Übergang entfernen" onClick={() => { onChange(selScene.id, selScene.next.filter((_: any, i: number) => i !== edgeSel!.idx)); setEdgeSel(null); }}><Trash2 size={13} /></button>
        </div>
      )}
    </div>
  );
}

/** scenes that belong to a plot, also through sub-plots */
export function scenesOf(plotId: string, docs: any[]): any[] {
  const out: any[] = [];
  const walk = (pid: string, depth: number) => {
    for (const d of docs.filter(x => x.parent === pid).sort(byOrder())) { if (d.category === 'scene') out.push(d); else if (d.category === 'plot' && depth < 4) walk(d.id, depth + 1); }
  };
  walk(plotId, 0);
  return out;
}

/** scenes of a session: planned scenes, the scenes of planned plots, and every scene on the way so far */
export function sessionScenes(s: any, docs: any[]): any[] {
  const byId = new Map(docs.map(d => [d.id, d]));
  const ids = new Set<string>();
  for (const id of s.scenes ?? []) { const d = byId.get(id); if (!d) continue; if (d.category === 'plot') scenesOf(id, docs).forEach(x => ids.add(x.id)); else ids.add(id); }
  for (const st of s.path ?? []) if (st.scene) ids.add(st.scene);
  return [...ids].map(id => byId.get(id)).filter(Boolean);
}

/** the scene to start with: the first planned scene that no other planned scene leads to */
export function startScene(list: any[]): string | null {
  const targets = new Set(list.flatMap(s => (s.next ?? []).map((t: Transition) => t.to)));
  return (list.find(s => !targets.has(s.id)) ?? list[0])?.id ?? null;
}
