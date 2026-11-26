// Member management for campaigns (DMs, players, their characters) and worlds (owner, contributors).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Globe, Lock, Mail, Trash2, UserPlus } from 'lucide-react';
import { api, confirmAction, useApi, useApp } from '../lib';
import { Avatar } from '../components/Profile';
import { Select } from '../components/Select';

export const STATUS: Record<string, string> = { draft: 'Entwurf', active: 'Aktiv', dead: 'Tot', retired: 'Ruhestand' };
export const charLine = (ch: any) => (ch.system === 'Mausritter' ? [ch.mr?.background, `Stufe ${ch.level ?? 1}`].filter(Boolean).join(' · ') : [ch.classes?.map((k: any) => `${k.id} ${k.level}`).join(' / '), ch.species].filter(Boolean).join(' · ')) || 'Noch nicht ausgearbeitet';

function InviteForm({ roles, onInvite }: { roles: [string, string][]; onInvite: (member: string, role: string) => Promise<void> }) {
  const [member, setMember] = useState('');
  const [role, setRole] = useState(roles[0][0]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="invite-form" onSubmit={async e => {
      e.preventDefault(); if (busy || !member.trim()) return;
      setErr(''); setBusy(true);
      try { await onInvite(member.trim(), role); setMember(''); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
    }}>
      <Mail size={15} className="muted" aria-hidden="true" />
      <input name="member" type="text" autoComplete="off" spellCheck={false} value={member} onChange={e => setMember(e.target.value)} placeholder="Name oder E-Mail, z. B. anna@example.org…" aria-label="Name oder E-Mail" />
      {roles.length > 1 && <Select value={role} onChange={e => setRole(e.target.value)} aria-label="Rolle">{roles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}
      <button type="submit" className="btn primary small" disabled={!member.trim() || busy} aria-busy={busy}><UserPlus size={14} aria-hidden="true" /> {busy ? 'Lädt ein…' : 'Einladen'}</button>
      <span role="alert">{err && <span className="error">{err === 'already a member' ? 'Ist schon Mitglied.' : `Einladen fehlgeschlagen: ${err}. Prüfe Name oder E-Mail und versuche es nochmals.`}</span>}</span>
    </form>
  );
}

/** one campaign member; module level so the row keeps its identity (and focus) across renders */
function CampaignMemberRow({ id, role, invited, chars, confirm, setConfirm, act }: {
  id: string; role: 'dm' | 'player'; invited?: boolean; chars: any[] | null; confirm: string | null; setConfirm: (id: string | null) => void; act: (body: any) => Promise<void>;
}) {
  const { userName, user } = useApp();
  const mine = (chars ?? []).filter(c => c.owner === id && !c.npcId);
  const changeRole = async (next: string) => {
    if (next === role) return;
    const label = next === 'dm' ? 'Spielleitung' : 'Spieler';
    if (!(await confirmAction({ title: `${userName(id)} zu ${label} machen?`, text: next === 'dm' ? 'Die Spielleitung sieht alle Geheimnisse und Vorbereitungen der Kampagne.' : 'Verliert den Zugriff auf Geheimnisse und Vorbereitung der Kampagne.', confirm: 'Rolle ändern' }))) return;
    await act({ action: 'role', member: id, role: next });
  };
  return (
    <div className="member">
      <Avatar name={userName(id)} size={34} />
      <div className="member-main">
        <div className="row" style={{ gap: 8 }}><b>{userName(id)}</b>{id === user && <span className="muted xs">(du)</span>}{invited && <span className="badge tiny">Eingeladen</span>}</div>
        {role === 'player' && (
          <div className="muted xs">
            {mine.length ? <>Spielt {mine.map(c => c.name || 'Unbenannt').join(', ')}</> : 'Noch kein Charakter zugewiesen'}
            {' · '}<Link to="/studio/party">Charaktere verwalten</Link>
          </div>
        )}
      </div>
      <Select value={role} aria-label={`Rolle von ${userName(id)}`} onChange={e => changeRole(e.target.value)}>
        <option value="dm">Spielleitung</option><option value="player">Spieler</option>
      </Select>
      {confirm === id
        ? <><button type="button" className="btn small danger" onClick={() => { setConfirm(null); act({ action: 'remove', member: id }); }}>{userName(id)} entfernen</button><button type="button" className="btn small ghost" onClick={() => setConfirm(null)}>Abbrechen</button></>
        : <button type="button" className="icon-btn" aria-label={`${userName(id)} aus der Kampagne entfernen`} onClick={() => setConfirm(id)}><Trash2 size={14} aria-hidden="true" /></button>}
    </div>
  );
}

/** campaign members: who leads and who plays; characters are assigned in the campaign's Charaktere mode (/studio/party) */
export function CampaignMembers() {
  const ctx = useApp();
  const { campaign } = ctx;
  const [chars, reload] = useApi<any[]>(campaign ? `/api/characters?campaignId=${encodeURIComponent(campaign.id)}` : null);
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!campaign) return null;
  const write = (body: any) => api('/api/campaigns/members', { method: 'PUT', json: { campaignId: campaign.id, ...body } }).then(() => { ctx.bump(); reload(); });
  // invite errors are shown by the form; other changes report failures in a toast
  const act = async (body: any) => { try { await write(body); } catch (e: any) { ctx.toast({ text: `Änderung fehlgeschlagen: ${e?.message ?? e}. Bitte nochmals versuchen.` }); } };
  const rowProps = { chars, confirm, setConfirm, act };
  return (
    <div className="page wide" style={{ maxWidth: 980 }}>
      <div className="page-head"><div><div className="muted small">{campaign.name}</div><h1>Mitglieder</h1></div></div>
      <section className="panel">
        <div className="section-title" style={{ marginTop: 0 }}>Einladen</div>
        <InviteForm roles={[['player', 'als Spieler'], ['dm', 'als Spielleitung']]} onInvite={(member, role) => write({ action: 'invite', member, role })} />
      </section>
      <div className="section-title">Spielleitung · {campaign.dms.length}</div>
      <section className="panel members">{campaign.dms.map((id: string) => <CampaignMemberRow key={id} id={id} role="dm" {...rowProps} />)}</section>
      <div className="section-title">Spieler · {campaign.party.players.length}{campaign.party.name && ` · ${campaign.party.name}`}</div>
      <section className="panel members">
        {campaign.party.players.length === 0 && <div className="muted small pad">Noch niemand eingeladen.</div>}
        {campaign.party.players.map((p: any) => <CampaignMemberRow key={p.user} id={p.user} role="player" invited={p.invited} {...rowProps} />)}
      </section>
    </div>
  );
}

const WORLD_ROLES: Record<string, [string, string]> = {
  admin: ['Owner/Admin', 'Verwaltet die Welt, ihre Mitglieder und die Sichtbarkeit, schreibt am Wiki.'],
  contributor: ['Contributor', 'Schreibt am Wiki mit.'],
  reader: ['Leser', 'Liest das Wiki, auch wenn die Welt privat ist.'],
};
/** world members (reviews #97–#99): three levels (owner/admin, contributor, reader), public or private; everyone in a
 *  campaign of this world reads it automatically. Campaigns are not members and are not listed here. */
export function WorldMembers({ worldId }: { worldId?: string }) {
  const ctx = useApp();
  const { worlds, userName, user } = ctx;
  const w = worlds.find(x => x.id === worldId);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [err, setErr] = useState('');
  if (!w) return null;
  const admin = w.myRole === 'owner';
  const act = async (body: any) => { setErr(''); try { await api('/api/worlds/members', { method: 'PUT', json: { worldId: w.id, ...body } }); ctx.bump(); } catch (e: any) { setErr(`Änderung fehlgeschlagen: ${e.message}. Bitte nochmals versuchen.`); } };
  const setVisibility = async (v: 'private' | 'public') => {
    if (v === w.visibility) return;
    if (!(await confirmAction(v === 'public'
      ? { title: 'Welt öffentlich machen?', text: 'Alle können das Wiki dann lesen, auch ohne Einladung.', confirm: 'Öffentlich machen', danger: true }
      : { title: 'Welt privat machen?', text: 'Nur noch eingetragene Mitglieder und Spieler ihrer Kampagnen sehen die Welt.', confirm: 'Privat machen' }))) return;
    await act({ action: 'visibility', visibility: v });
  };
  const changeRole = async (id: string, from: string, to: string) => {
    if (from === to) return;
    if (!(await confirmAction({ title: `${userName(id)} zu ${WORLD_ROLES[to][0]} machen?`, text: WORLD_ROLES[to][1], confirm: 'Rolle ändern' }))) return;
    await act({ action: 'role', member: id, role: to });
  };
  const explicit: [string, string][] = [
    ...(w.admins ?? []).map((id: string) => [id, 'admin'] as [string, string]),
    ...w.contributors.map((id: string) => [id, 'contributor'] as [string, string]),
    ...(w.readers ?? []).map((id: string) => [id, 'reader'] as [string, string]),
  ];
  const known = new Set([w.owner, ...explicit.map(([id]) => id)]);
  const viaCampaigns = (w.viaCampaigns ?? []).filter((m: any) => !known.has(m.user));
  const pub = w.visibility === 'public';
  const me = (id: string) => id === user && <span className="muted xs">(du)</span>;
  return (
    <div className="page wide" style={{ maxWidth: 860 }}>
      <div className="page-head"><div><div className="muted small">{w.name}</div><h1>Mitglieder</h1></div></div>
      <section className="panel visibility-panel">
        <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
          <span className="type-icon vis-icon">{pub ? <Globe size={16} /> : <Lock size={16} />}</span>
          <div className="grow"><b>{pub ? 'Öffentliche Welt' : 'Private Welt'}</b>
            <div className="muted small">{pub ? 'Alle können das Wiki lesen. Schreiben nur Owner/Admins und Contributors.' : 'Nur Mitglieder sehen die Welt: die hier eingetragenen und alle aus Kampagnen, die in dieser Welt spielen.'}</div></div>
          {admin && <div className="seg" role="group" aria-label="Sichtbarkeit">
            <button type="button" aria-pressed={!pub} className={!pub ? 'on' : ''} onClick={() => setVisibility('private')}><Lock size={13} aria-hidden="true" /> Privat</button>
            <button type="button" aria-pressed={pub} className={pub ? 'on' : ''} onClick={() => setVisibility('public')}><Globe size={13} aria-hidden="true" /> Öffentlich</button>
          </div>}
        </div>
      </section>
      {admin ? (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="section-title" style={{ marginTop: 0 }}>Einladen</div>
          <InviteForm roles={[['contributor', 'Contributor'], ['reader', 'Leser'], ['admin', 'Owner/Admin']]} onInvite={(member, role) => api('/api/worlds/members', { method: 'PUT', json: { worldId: w.id, action: 'invite', member, role } }).then(() => ctx.bump())} />
          <p className="muted xs" style={{ marginBottom: 0 }}>{Object.values(WORLD_ROLES).map(([l, d]) => `${l}: ${d}`).join(' ')} Geheimnisse einer Kampagne sieht nur, wer dort Spielleitung ist.</p>
        </section>
      ) : <div className="note" style={{ marginTop: 14 }}>Mitglieder verwalten {userName(w.owner)}{(w.admins ?? []).length ? ` und die Admins` : ''}.</div>}
      <div role="alert">{err && <div className="error small">{err}</div>}</div>
      <section className="panel members" style={{ marginTop: 14 }}>
        <div className="member">
          <Avatar name={userName(w.owner)} size={34} />
          <div className="member-main"><div className="row" style={{ gap: 8 }}><b>{userName(w.owner)}</b>{me(w.owner)}</div><div className="muted xs">Hat die Welt angelegt</div></div>
          <span className="badge"><Crown size={12} /> Owner/Admin</span>
        </div>
        {explicit.map(([id, r]) => (
          <div key={id} className="member">
            <Avatar name={userName(id)} size={34} />
            <div className="member-main"><div className="row" style={{ gap: 8 }}><b>{userName(id)}</b>{me(id)}</div><div className="muted xs">{WORLD_ROLES[r][1]}</div></div>
            {admin ? <Select value={r} aria-label={`Rolle von ${userName(id)}`} onChange={x => changeRole(id, r, x.target.value)}>
              {Object.entries(WORLD_ROLES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
            </Select> : <span className="badge">{WORLD_ROLES[r][0]}</span>}
            {admin && (confirm === id
              ? <><button type="button" className="btn small danger" onClick={() => { setConfirm(null); act({ action: 'remove', member: id }); }}>{userName(id)} entfernen</button><button type="button" className="btn small ghost" onClick={() => setConfirm(null)}>Abbrechen</button></>
              : <button type="button" className="icon-btn" aria-label={`${userName(id)} entfernen`} onClick={() => setConfirm(id)}><Trash2 size={14} aria-hidden="true" /></button>)}
          </div>
        ))}
        {explicit.length === 0 && <div className="muted small pad">Ausser {userName(w.owner)} noch niemand eingetragen.</div>}
      </section>
      {viaCampaigns.length > 0 && <>
        <div className="section-title">Leser über Kampagnen · {viaCampaigns.length}</div>
        <p className="muted xs" style={{ marginTop: -4 }}>Wer in einer Kampagne dieser Welt spielt oder leitet, liest die Welt automatisch. Für mehr Rechte oben als Contributor eintragen.</p>
        <section className="panel members">
          {viaCampaigns.map((m: any) => (
            <div key={m.user} className="member">
              <Avatar name={userName(m.user)} size={28} />
              <div className="member-main"><div className="row" style={{ gap: 8 }}><b>{userName(m.user)}</b>{me(m.user)}</div><div className="muted xs">{m.campaigns.join(', ')}</div></div>
              <span className="badge">Leser</span>
              {admin && <button type="button" className="btn small ghost" aria-label={`${userName(m.user)} zum Contributor machen`} onClick={() => act({ action: 'invite', member: m.user, role: 'contributor' })}>Zum Contributor machen</button>}
            </div>
          ))}
        </section>
      </>}
    </div>
  );
}
