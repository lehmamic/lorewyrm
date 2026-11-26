// Review #100: a bell in the header with a small notification center (polls, fixed dates, invitations …).
// What was seen is remembered per user in this browser; the server keeps no read state in the prototype.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import { fmtDate, useApi, useApp } from '../lib';

export function NotificationBell({ placement = 'down' }: { placement?: 'down' | 'right' }) {
  const { user, lang, rev, surface, campaignId, setCampaignId, campaigns } = useApp();
  const nav = useNavigate();
  const [list, reload] = useApi<any[]>('/api/notifications');
  const key = 'notif-seen:' + user;
  const [seen, setSeenS] = useState(() => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } });
  const setSeen = (v: string) => { setSeenS(v); try { localStorage.setItem(key, v); } catch { /* */ } };
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setInterval(reload, 30000); return () => clearInterval(t); }, []);
  useEffect(() => { reload(); }, [rev]);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const items = list ?? [];
  /** review #113: each notification links to where it happened, on the surface you are on, in its campaign */
  const pathOf = (n: any) => {
    const dm = campaigns.find(c => c.id === n.campaignId)?.myRole === 'dm';
    const q = n.sessionId ? '?s=' + encodeURIComponent(n.sessionId) : '';
    if (surface !== 'studio') return '/sessions' + q;
    if (n.page === 'members') return dm ? '/studio/members' : '/studio/sessions';
    return (dm ? '/studio/plan' : '/studio/sessions') + q;
  };
  const go = (n: any) => {
    if (n.campaignId && n.campaignId !== campaignId) setCampaignId(n.campaignId);
    setOpen(false);
    nav(pathOf(n));
  };
  const unread = items.filter(n => n.at > seen).length;
  return (
    <div className={'notif-bell ' + placement} ref={ref}>
      <button className="icon-btn" aria-label={unread ? `Benachrichtigungen, ${unread} neu` : 'Benachrichtigungen'} aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Bell size={17} />{unread > 0 && <span className="notif-count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="notif-pop" role="dialog" aria-label="Benachrichtigungen">
          <div className="row notif-pop-head"><b>Benachrichtigungen</b><span className="grow" />
            {unread > 0 && <button className="btn tiny ghost" onClick={() => setSeen(items[0]?.at ?? new Date().toISOString())}><CheckCheck size={12} /> Alle gelesen</button>}</div>
          <div className="notif-list">
            {items.length === 0 && <div className="muted small pad">Noch nichts. Terminumfragen, fixe Termine und Einladungen erscheinen hier.</div>}
            {items.map((n, i) => (
              <a key={i} href={pathOf(n)} className={'notif-item' + (n.at > seen ? ' new' : '')} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(n); }}>
                <span className="notif-dot" aria-hidden />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div>{n.text}</div>
                  <div className="muted xs">{n.campaignName ? `${n.campaignName} · ` : ''}{fmtDate(n.at, lang)}</div>
                </div>
                <ChevronRight size={14} className="notif-go" aria-hidden />
              </a>
            ))}
          </div>
          <div className="muted xs notif-foot">Gehen im echten Produkt auch per WhatsApp oder E-Mail raus (Einstellungen).</div>
        </div>
      )}
    </div>
  );
}
