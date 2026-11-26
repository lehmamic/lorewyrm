// Characters of a campaign (reviews #52–#54, #71): which characters play here and who plays them. Characters belong to
// their players, or to the campaign while nobody plays them; a character plays in one campaign at a time.
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Link2, Plus, Skull, UserRound, X } from 'lucide-react';
import { api, systemLabel, useApi, useApp, useDialog, withUndo } from '../lib';
import { Avatar } from '../components/Profile';
import { charLine, STATUS } from './Members';
import { Select } from '../components/Select';

function Portrait({ ch }: { ch: any }) {
  return ch.portrait ? <img className="portrait" src={ch.portrait} alt="" width={40} height={40} style={{ width: 40, height: 40 }} /> : <Avatar name={ch.name || '?'} size={40} />;
}

/** pick a character to assign: the player's own of the campaign's system; one that plays elsewhere moves after a confirmation */
function AssignPicker({ campaign, owner, onDone, onClose }: { campaign: any; owner: string; onDone: () => void; onClose: () => void }) {
  const { user, userName } = useApp();
  const [list] = useApi<any[]>(`/api/characters/assignable?campaignId=${encodeURIComponent(campaign.id)}&owner=${encodeURIComponent(owner)}`);
  const [confirm, setConfirm] = useState<any>(null);
  const [err, setErr] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // inline popover: focus moves in, Escape closes, focus returns to the opener (no trap, the page stays usable)
  useDialog(ref, onClose, { trap: false });
  const assign = async (c: any) => {
    try { await api('/api/characters/assign', { json: { id: c.id, campaignId: campaign.id } }); onDone(); onClose(); } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="assign-picker" role="dialog" aria-labelledby={titleId} ref={ref}>
      <div className="row small"><b id={titleId}>{owner === user ? 'Eigenen Charakter zuweisen' : `Charakter von ${userName(owner)} zuweisen`}</b><span className="grow" /><button type="button" className="icon-btn sm" aria-label="Schliessen" onClick={onClose}><X size={13} aria-hidden="true" /></button></div>
      <span className="muted xs">{owner === user ? `Deine Charaktere für ${systemLabel(campaign.ruleset)}.` : `Charaktere von ${userName(owner)} für ${systemLabel(campaign.ruleset)}, die gerade nirgends spielen.`}</span>
      {!list ? <span className="muted xs" aria-busy="true">Lädt…</span> : list.length === 0 ? <span className="muted small">Keine passenden Charaktere.</span> : list.map(c => (
        <div key={c.id} className="assign-option">
          <span className="grow" style={{ minWidth: 0 }}><b>{c.name || 'Unbenannt'}</b> <span className="muted xs">{charLine(c)} · {STATUS[c.status]}</span>
            {c.campaignName && <span className="muted xs" style={{ display: 'block' }}>Spielt gerade in {c.campaignName}</span>}</span>
          {confirm?.id === c.id
            ? <><span className="small">Aus «{c.campaignName}» hierher verschieben?</span><button type="button" className="btn tiny ghost" onClick={() => setConfirm(null)}>Nein</button><button type="button" className="btn tiny primary" onClick={() => assign(c)}>Verschieben</button></>
            : <button type="button" className="btn tiny primary" aria-label={`${c.name || 'Unbenannt'} zuweisen`} onClick={() => (c.campaignId ? setConfirm(c) : assign(c))}><Link2 size={12} aria-hidden="true" /> Zuweisen</button>}
        </div>
      ))}
      <span role="alert">{err && <span className="error small">Zuweisen fehlgeschlagen: {err}. Bitte nochmals versuchen.</span>}</span>
    </div>
  );
}

/**
 * Review #71: the character is in focus. Each character shows who plays it; the DM gives it to a player or takes it back,
 * then it belongs to the campaign. The DM can also create characters for nobody yet and assign them later.
 */
export function PartyCharacters() {
  const ctx = useApp();
  const { campaign, user, userName } = ctx;
  const [chars, reload] = useApi<any[]>(campaign ? `/api/characters?campaignId=${encodeURIComponent(campaign.id)}` : null);
  const [picker, setPicker] = useState<string | null>(null);
  const [err, setErr] = useState('');
  if (!campaign) return null;
  const dm = campaign.myRole === 'dm';
  const done = () => { reload(); ctx.bump(); };
  // undo from the toast: assign the character back to this campaign
  const unassign = async (c: any) => {
    setErr('');
    try {
      await withUndo({ toast: ctx.toast, bump: done }, `«${c.name || 'Charakter'}» ist keiner Kampagne mehr zugewiesen`,
        () => api('/api/characters/assign', { json: { id: c.id, campaignId: null } }),
        () => api('/api/characters/assign', { json: { id: c.id, campaignId: campaign.id } }));
    } catch (e: any) { setErr(`Entfernen fehlgeschlagen: ${e.message}. Bitte nochmals versuchen.`); }
  };
  const setOwner = async (c: any, owner: string | null) => {
    setErr('');
    try {
      await api('/api/characters/owner', { json: { id: c.id, owner } });
      done();
      ctx.toast({ text: owner ? `«${c.name || 'Charakter'}» spielt jetzt ${userName(owner)}` : `«${c.name || 'Charakter'}» gehört jetzt der Kampagne` });
    } catch (e: any) { setErr(e.message); }
  };
  const players: any[] = campaign.party.players;
  const pcs = (chars ?? []).filter(c => !c.npcId);
  const order = (c: any) => (c.status === 'active' ? 0 : c.status === 'draft' ? 1 : 2);
  const sorted = [...pcs].sort((a, b) => Number(!a.owner) - Number(!b.owner) || order(a) - order(b) || (a.name || '').localeCompare(b.name || ''));
  const npcSheets = (chars ?? []).filter(c => c.npcId);
  const newChar = (owner?: string) => (`/studio/characters/new?campaign=${encodeURIComponent(campaign.id)}${owner ? `&owner=${encodeURIComponent(owner)}` : ''}&back=${encodeURIComponent('/studio/party')}`);
  const me = players.find(p => p.user === user);
  return (
    <div className="page wide" style={{ maxWidth: 1080 }}>
      <div className="page-head">
        <div><div className="muted small">{campaign.name}</div><h1>Charaktere</h1></div>
        <span className="grow" />
        {/* review #145: the head actions share one row, one height and one centre line */}
        <div className="head-actions">
          <span className="badge">{systemLabel(campaign.ruleset)}</span>
          {dm && <Link className="btn primary" to={newChar('none')}><Plus size={14} aria-hidden="true" /> Neuer Charakter</Link>}
          {!dm && me && <Link className="btn primary" to={newChar()}><Plus size={14} aria-hidden="true" /> Neuer Charakter</Link>}
          {/* review #126: no list of players here; fetching an existing character of a player moves to the head */}
          {dm && players.length > 0 && <Select aria-label="Bestehenden Charakter eines Spielers holen" value="" onChange={e => setPicker(e.target.value || null)}>
            <option value="">Charakter eines Spielers holen…</option>
            {players.map(p => <option key={p.user} value={p.user}>{userName(p.user)}{p.invited ? ' (eingeladen)' : ''}</option>)}
          </Select>}
          {!dm && me && <button type="button" className="btn" aria-expanded={picker === user} onClick={() => setPicker(user)}><Link2 size={14} /> Eigenen Charakter holen</button>}
        </div>
      </div>
      {picker && <div className="party-picker" style={{ marginBottom: 14 }}><div className="muted xs" style={{ marginBottom: 6 }}>{picker === user ? 'Deine Charaktere' : `Charaktere von ${userName(picker)}`}, die zum System der Kampagne passen</div><AssignPicker campaign={campaign} owner={picker} onDone={() => { setPicker(null); done(); }} onClose={() => setPicker(null)} /></div>}
      {dm && players.length === 0 && <div className="muted small" style={{ marginBottom: 10 }}>Noch keine Spieler. Lade sie unter <Link to="/studio/members">Mitglieder</Link> ein.</div>}
      <p className="muted small" style={{ marginTop: -6 }}>Die Charaktere dieser Kampagne und wer sie spielt. Ein Charakter ohne Spieler gehört der Kampagne{dm ? ' und kann später einem Spieler gegeben werden' : ''}. Die Kampagne nimmt nur Charaktere ihres Systems.</p>
      <div role="alert">{err && <div className="error small">{err}</div>}</div>
      {!chars && <div className="muted small" aria-busy="true">Lädt…</div>}
      {pcs.length === 0 && chars && <div className="empty-state"><UserRound size={22} /><b>Noch keine Charaktere</b><span className="muted small">{dm ? 'Erstelle einen Charakter ohne Spieler oder weise unten einem Spieler einen zu.' : 'Erstelle deinen Charakter oder weise einen bestehenden zu.'}</span></div>}
      <div className="pc-grid">
        {sorted.map(c => {
          const mine = c.owner === user;
          return (
            <article key={c.id} className={'pc-card st-' + c.status + (!c.owner ? ' unowned' : '') + (mine ? ' me' : '')}>
              <div className="pc-card-head">
                <Portrait ch={c} />
                <Link className="grow" style={{ minWidth: 0 }} to={'/studio/characters/' + encodeURIComponent(c.id)}>
                  <b className="ellipsis" style={{ display: 'block' }}>{c.name || 'Unbenannt'}</b>
                  <span className="muted xs ellipsis" style={{ display: 'block' }}>{charLine(c)}</span>
                </Link>
                <span className={'badge tiny st-' + c.status}>{c.status === 'dead' && <Skull size={10} aria-hidden="true" />}{STATUS[c.status]}</span>
              </div>
              <div className="pc-card-owner">
                <span className="muted xs">Spieler</span>
                {dm ? (
                  <Select aria-label={`Spieler von ${c.name || 'Charakter'}`} value={c.owner ?? ''} onChange={e => setOwner(c, e.target.value || null)}>
                    <option value="">– niemand, gehört der Kampagne –</option>
                    {players.map(p => <option key={p.user} value={p.user}>{userName(p.user)}{p.invited ? ' (eingeladen)' : ''}</option>)}
                    {c.owner && !players.some(p => p.user === c.owner) && <option value={c.owner}>{userName(c.owner)}</option>}
                  </Select>
                ) : c.owner ? <span className="row" style={{ gap: 6 }}><Avatar name={userName(c.owner)} size={20} /><b className="small">{userName(c.owner)}</b>{mine && <span className="muted xs">(du)</span>}</span>
                  : <span className="muted small">Gehört der Kampagne</span>}
                <span className="grow" />
                {c.owner && (mine || dm) && <button type="button" className="icon-btn sm" title="Aus der Kampagne nehmen (der Charakter bleibt beim Spieler)" aria-label={`${c.name} aus der Kampagne nehmen`} onClick={() => unassign(c)}><X size={13} aria-hidden="true" /></button>}
              </div>
              {c.createdByName && <span className="muted xs">von {c.createdByName} erstellt</span>}
            </article>
          );
        })}
      </div>

      {dm && (
        <div className="note" style={{ marginTop: 18 }}>
          NSC-Charakterbögen ({npcSheets.length}) hängen am NSC: im NSC-Editor unter «Charakterbogen». <Link to="/studio/plan/npcs">Zu den NSCs <ArrowRight size={12} /></Link>
        </div>
      )}
    </div>
  );
}
