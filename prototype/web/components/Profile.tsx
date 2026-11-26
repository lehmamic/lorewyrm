import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronsUpDown, LogOut, Moon, Settings, Sun, UserRound } from 'lucide-react';
import { useApp } from '../lib';

export const DEMO_USERS = ['michael', 'dana', 'anna', 'ivo', 'jana'];

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return <span className="avatar user" style={{ width: size, height: size, fontSize: size * 0.42, ['--h' as any]: hue }} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
}

/** standard account menu: who I am, profile and settings, appearance, sign out (here: switch the mock login) */
export function ProfileMenu({ placement = 'down', settingsPath, compact }: { placement?: 'up' | 'down'; settingsPath: string; compact?: boolean }) {
  const ctx = useApp();
  const { user, userName, theme, setTheme } = ctx;
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // which item gets focus when the menu opens: first (click, Enter, ↓) or last (↑)
  const focusOnOpen = useRef<'first' | 'last'>('first');
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as any) && !(e.target as Element).closest?.('.review-ui')) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  useEffect(() => {
    if (!open) return;
    const all = items();
    (focusOnOpen.current === 'last' ? all[all.length - 1] : all[0])?.focus();
  }, [open]);
  const name = userName(user);
  const closeMenu = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const openWith = (where: 'first' | 'last') => { focusOnOpen.current = where; setOpen(true); };
  // menu keyboard: ↑/↓ wrap, Home/End, Escape closes and returns focus, Tab closes
  const menuKey = (e: React.KeyboardEvent) => {
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const to = (n: number) => { e.preventDefault(); all[(n + all.length) % all.length]?.focus(); };
    if (e.key === 'ArrowDown') to(i + 1);
    else if (e.key === 'ArrowUp') to(i < 0 ? all.length - 1 : i - 1);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(all.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'Tab') closeMenu(false);
  };
  return (
    <div className={'profile ' + placement} ref={ref}>
      <button ref={btn} type="button" className={'profile-btn' + (compact ? ' compact' : '')} onClick={() => (open ? setOpen(false) : openWith('first'))} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? 'profile-menu' : undefined} aria-label="Profil und Einstellungen"
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openWith(e.key === 'ArrowUp' ? 'last' : 'first'); }
          else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        }}>
        <Avatar name={name} />
        {!compact && <><span className="grow" style={{ minWidth: 0 }}><b className="ellipsis">{name}</b><span className="muted xs ellipsis">{user}@example.org</span></span><ChevronsUpDown size={14} className="muted" /></>}
      </button>
      {open && (
        <div ref={menu} id="profile-menu" className="profile-menu" role="menu" aria-label={`Konto von ${name}`} onKeyDown={menuKey}>
          <div className="profile-head" role="presentation">
            <Avatar name={name} size={36} />
            <div><b>{name}</b><div className="muted xs">{user}@example.org</div></div>
          </div>
          <div className="menu-sep" role="separator" />
          <Link role="menuitem" tabIndex={-1} className="menu-item" to={settingsPath + '/profile'} onClick={() => setOpen(false)}><UserRound size={15} aria-hidden /> Profil</Link>
          <Link role="menuitem" tabIndex={-1} className="menu-item" to={settingsPath} onClick={() => setOpen(false)} aria-keyshortcuts="Meta+Comma"><Settings size={15} aria-hidden /> Einstellungen <kbd aria-hidden>⌘,</kbd></Link>
          <button type="button" role="menuitem" tabIndex={-1} className="menu-item" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />} {theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}</button>
          <div className="menu-sep" role="separator" />
          {/* the account comes from logging in and out (Keycloak), there is no account switcher (review #8) */}
          <button type="button" role="menuitem" tabIndex={-1} className="menu-item" onClick={() => { setOpen(false); ctx.logout(); nav(location.pathname.startsWith('/studio') ? '/studio' : '/'); }}><LogOut size={15} aria-hidden /> Abmelden</button>
        </div>
      )}
    </div>
  );
}

/** prototype stand-in for the Keycloak login page */
export function LoginScreen({ users, onLogin }: { users: { id: string; name: string }[]; onLogin: (id: string) => void }) {
  const list = users.filter(u => DEMO_USERS.includes(u.id));
  const roles: Record<string, string> = { michael: 'Leitet 2 Kampagnen, spielt 1, Owner von Elarion', dana: 'Spielerin, schreibt an Elarion mit', anna: 'Spielerin in Die Wiederkehr', ivo: 'Leitet den Faerûn-Oneshot', jana: 'Spielerin im Faerûn-Oneshot' };
  return (
    <div className="login">
      <div className="login-card">
        <span className="logo lg">DM</span>
        <h1>Bei DM Tool anmelden</h1>
        <p className="muted small">Die Anmeldung läuft über Keycloak. Im Prototyp wählst du ein Testkonto.</p>
        <div className="login-list">
          {list.map(u => (
            <button type="button" key={u.id} className="login-user" onClick={() => onLogin(u.id)}>
              <Avatar name={u.name} size={34} />
              <span className="grow"><b>{u.name}</b><span className="muted xs" style={{ display: 'block' }}>{roles[u.id]}</span></span>
              <ArrowRight size={15} className="muted" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
