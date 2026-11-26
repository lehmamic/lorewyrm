import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronsUpDown, Globe, Plus, X } from 'lucide-react';
import { cover, useApp } from '../lib';
import { EntityView } from './Entity';

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as any) && !(e.target as Element).closest?.('.review-ui')) onOutside(); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return ref;
}

/** Escape closes an open switcher and puts focus back on its button */
const escToClose = (open: boolean, setOpen: (b: boolean) => void, btn: React.RefObject<HTMLButtonElement | null>) => (e: React.KeyboardEvent) => {
  if (e.key !== 'Escape' || !open) return;
  e.preventDefault(); e.stopPropagation();
  setOpen(false); btn.current?.focus();
};

/** the active campaign, switchable, grouped by world; filter decides which campaigns are offered.
 *  compact: one line, fits the studio context bar (review #27) */
export function CampaignSwitcher({ only, base, compact }: { only?: 'dm'; base: string; compact?: boolean }) {
  const { campaigns, worlds, campaign, setCampaignId } = useApp();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const ref = useClickOutside(() => setOpen(false));
  const btn = useRef<HTMLButtonElement>(null);
  const list = campaigns.filter(c => !only || c.myRole === only);
  if (!campaign) return <div className="switcher"><div className="switcher-btn muted small">Keine Kampagne</div></div>;
  const world = worlds.find(w => w.id === campaign.worldId);
  return (
    <div className="switcher" ref={ref} onKeyDown={escToClose(open, setOpen, btn)}>
      <button ref={btn} type="button" className={'switcher-btn' + (compact ? ' compact' : '')} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Kampagne wählen, aktiv: ${campaign.name}`}>
        <span className={'cover-dot' + (compact ? ' sm' : '')} style={cover(campaign.hue, campaign.image)} aria-hidden />
        {compact
          ? <span className="grow ellipsis"><b>{campaign.name}</b><span className="muted xs switcher-sub">{world?.name ?? 'Ohne Welt'}</span></span>
          : <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis">{campaign.name}</b><span className="muted xs ellipsis">{world?.name ?? 'Ohne Welt'} · {campaign.myRole === 'dm' ? 'Spielleitung' : 'Spieler'}</span></span>}
        <ChevronsUpDown size={15} className="muted" aria-hidden />
      </button>
      {open && (
        <div className="switcher-menu">
          {[...worlds.filter(w => list.some(c => c.worldId === w.id)), ...(list.some(c => !worlds.some(w => w.id === c.worldId)) ? [{ id: undefined, name: 'Ohne Welt', none: true }] : [])].map((w: any) => (
            <div key={w.id ?? 'none'}>
              <div className="switcher-group"><Globe size={12} aria-hidden /> {w.name}{w.kind === 'published' && <span className="badge tiny">Setting</span>}</div>
              {list.filter(c => (w.none ? !worlds.some(x => x.id === c.worldId) : c.worldId === w.id)).map(c => (
                <button type="button" key={c.id} className="switcher-item" aria-current={c.id === campaign.id ? 'true' : undefined} onClick={() => { setCampaignId(c.id); setOpen(false); nav(base); }}>
                  <span className="cover-dot sm" style={cover(c.hue, c.image)} aria-hidden />
                  <span className="grow ellipsis">{c.name}</span>
                  <span className={'role-pill ' + c.myRole}>{c.myRole === 'dm' ? <><span aria-hidden>SL</span><span className="sr-only">Spielleitung</span></> : 'Spieler'}</span>
                  {c.id === campaign.id && <><Check size={14} aria-hidden /><span className="sr-only">(aktiv)</span></>}
                </button>
              ))}
            </div>
          ))}
          {/* review #129: like the world switcher, a new campaign can be started right here (in the studio) */}
          {compact && <><div className="switcher-sep" />
            <Link className="switcher-item" to="/studio/new/campaign" onClick={() => setOpen(false)}><Plus size={14} aria-hidden /> Neue Kampagne</Link></>}
          {!compact && only === 'dm' && <><div className="switcher-sep" />
            <Link className="switcher-item" to="/studio/new/campaign" onClick={() => setOpen(false)}><Plus size={14} aria-hidden /> Neue Kampagne</Link>
            <Link className="switcher-item" to="/studio/new/world" onClick={() => setOpen(false)}><Plus size={14} aria-hidden /> Neue Welt</Link></>}
        </div>
      )}
    </div>
  );
}

/** the world being written, in the same design as the campaign switcher (review #28) */
export function WorldSwitcher({ worldId, onSelect }: { worldId?: string; onSelect: (id: string) => void }) {
  const { worlds } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const btn = useRef<HTMLButtonElement>(null);
  const mine = worlds.filter(w => ['owner', 'contributor'].includes(w.myRole));
  const world = mine.find(w => w.id === worldId);
  if (!world) return null;
  return (
    <div className="switcher" ref={ref} onKeyDown={escToClose(open, setOpen, btn)}>
      <button ref={btn} type="button" className="switcher-btn compact" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Welt wählen, aktiv: ${world.name}`}>
        <span className="cover-dot sm" style={cover(world.hue, world.image)} aria-hidden />
        <span className="grow ellipsis"><b>{world.name}</b><span className="muted xs switcher-sub">{world.kind === 'own' ? 'Eigene Welt' : 'Setting'}</span></span>
        <ChevronsUpDown size={15} className="muted" aria-hidden />
      </button>
      {open && (
        <div className="switcher-menu">
          {[['own', 'Eigene Welten'], ['published', 'Offizielle Settings']].map(([k, l]) => mine.some(w => w.kind === k) && (
            <div key={k}>
              <div className="switcher-group"><Globe size={12} aria-hidden /> {l}</div>
              {mine.filter(w => w.kind === k).map(w => (
                <button type="button" key={w.id} className="switcher-item" aria-current={w.id === world.id ? 'true' : undefined} onClick={() => { onSelect(w.id); setOpen(false); btn.current?.focus(); }}>
                  <span className="cover-dot sm" style={cover(w.hue, w.image)} aria-hidden />
                  <span className="grow ellipsis">{w.name}</span>
                  <span className="badge tiny">{w.myRole === 'owner' ? 'Owner' : 'Contributor'}</span>
                  {w.id === world.id && <><Check size={14} aria-hidden /><span className="sr-only">(aktiv)</span></>}
                </button>
              ))}
            </div>
          ))}
          <div className="switcher-sep" />
          <Link className="switcher-item" to="/studio/new/world" onClick={() => setOpen(false)}><Plus size={14} aria-hidden /> Neue Welt</Link>
        </div>
      )}
    </div>
  );
}

export function Peek() {
  const ctx = useApp();
  return (
    <aside className="peek" aria-label={ctx.lang === 'de' ? 'Seitenpanel' : 'Side panel'}>
      <div className="peek-bar"><span className="muted xs upper" aria-hidden>{ctx.lang === 'de' ? 'Seitenpanel' : 'Side panel'}</span><span className="grow" /><button type="button" className="icon-btn" aria-label={ctx.lang === 'de' ? 'Seitenpanel schliessen' : 'Close side panel'} onClick={() => ctx.setPeek(null)}><X size={16} /></button></div>
      <EntityView id={ctx.peek!} compact />
    </aside>
  );
}

