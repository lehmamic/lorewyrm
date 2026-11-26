import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Globe, Library, NotebookPen, Vote, Wand2 } from 'lucide-react';
import { cover, fmtDate, fmtDay, plural, useApi, useApp } from '../lib';
import { md } from '../components/Rich';

/** plain-text excerpt of a Markdown text (no raw #, *, links) */
const plain = (s: string) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*[-*+]\s+\[[ x]?\]\s*/gim, '').replace(/[#*_>`[\]|~]/g, '').replace(/\s+/g, ' ').trim();

/** Web app start: everything I take part in, as DM or as player, and the active campaign at a glance */
export function WebHome() {
  const { lang, campaigns, campaign, world, setCampaignId, userName, user, role } = useApp();
  const [sess] = useApi<any>('/api/sessions');
  if (!campaign) return <div className="page"><h1>Willkommen</h1><p className="muted">Du bist noch in keiner Kampagne. Lass dich von deiner Spielleitung einladen.</p></div>;
  const sessions = sess?.sessions ?? [];
  const next = sessions.find((s: any) => s.status !== 'played');
  const lastLogs = sessions.flatMap((s: any) => s.logs.map((l: any) => ({ ...l, session: s.title }))).sort((a: any, b: any) => b.at.localeCompare(a.at)).slice(0, 3);
  const mine = campaign.party.players.find((p: any) => p.user === user);
  return (
    <div className="page wide" style={{ maxWidth: 1200 }}>
      <div className="page-head"><div><div className="muted small">{fmtDay(new Date(), lang, { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Hallo {userName(user)}</h1></div></div>

      <div className="section-title">Meine Kampagnen</div>
      <div className="camp-strip">
        {campaigns.map(c => (
          <button type="button" key={c.id} aria-pressed={c.id === campaign.id} className={'camp-card' + (c.id === campaign.id ? ' on' : '')} onClick={() => setCampaignId(c.id)}>
            <span className="cover mini" style={cover(c.hue, c.image)} />
            <span className="grow" style={{ minWidth: 0 }}>
              <b className="ellipsis">{c.name}</b>
              <span className="muted xs ellipsis">{c.world?.name ?? 'Ohne Welt'} · {c.kind === 'oneshot' ? 'One-Shot' : 'Kampagne'}</span>
            </span>
            <span className={'role-pill ' + c.myRole}>{c.myRole === 'dm' ? 'Spielleitung' : 'Spieler'}</span>
          </button>
        ))}
      </div>

      <div className="banner cover" style={cover(campaign.hue, campaign.image)}>
        <div className="row" style={{ gap: 6 }}>
          {campaign.worldId && <Link className="badge glass" to={'/worlds/' + campaign.worldId.slice(2)}>{world?.kind === 'published' ? <Library size={12} /> : <Globe size={12} />} {world?.name}</Link>}
          <span className="badge glass">{campaign.myRole === 'dm' ? 'Du leitest' : `Du spielst ${mine?.character || 'mit'}`}</span>
        </div>
        <h1>{campaign.name}</h1>
        {campaign.pitch && <div className="cover-sub md-inline" dangerouslySetInnerHTML={{ __html: md(campaign.pitch) }} />}
      </div>

      <div className="tiles">
        <section className="tile hero">
          <div className="section-title" style={{ margin: 0 }}>Nächste Session</div>
          {next ? <>
            <h2>{next.title}</h2>
            <div className="when">{next.date ? <><CalendarDays size={16} /> {fmtDate(next.date, lang)}</> : <><Vote size={16} /> Terminumfrage läuft · {plural(next.options.length, lang, ['Vorschlag', 'Vorschläge'])}</>}</div>
            <Link className="btn" to="/sessions">{next.status === 'polling' ? 'Abstimmen' : 'Details'} <ArrowRight size={14} /></Link>
          </> : <p className="muted small" style={{ margin: 0 }}>Noch keine Session geplant.</p>}
        </section>
        <section className="tile">
          <div className="section-title" style={{ margin: 0 }}><NotebookPen size={12} /> Neueste Logs</div>
          {lastLogs.length === 0 && <p className="muted small" style={{ margin: 0 }}>Noch keine Einträge.</p>}
          {lastLogs.map((l: any) => (
            <div key={l.id} className="log-mini">
              <div className="row xs muted" style={{ gap: 6 }}><span className={'role-pill ' + (l.kind === 'dm' ? 'dm' : 'player')}>{userName(l.author)}</span>{l.session}</div>
              <p className="small clamp" style={{ margin: '2px 0 0' }}>{plain(l.text)}</p>
            </div>
          ))}
          <Link className="xs" to="/sessions">Alle Logs und eigenen Eintrag schreiben</Link>
        </section>
        {role === 'dm' ? (
          <section className="tile studio-cta">
            <div className="section-title" style={{ margin: 0 }}>Du leitest diese Kampagne</div>
            <p className="small" style={{ margin: 0 }}>Vorbereitung, Plot, NSCs, Begegnungen und das Leiten der Session machst du in der Agenten-App.</p>
            <Link className="btn primary" to="/studio"><Wand2 size={14} aria-hidden="true" /> Im Studio öffnen</Link>
          </section>
        ) : (
          <section className="tile">
            <div className="section-title" style={{ margin: 0 }}>Mein Charakter</div>
            {mine?.character ? <><h3>{mine.character}</h3><div className="muted small">{mine.cls} · Stufe {mine.level}</div></> : <p className="muted small" style={{ margin: 0 }}>Noch kein Charakter angelegt.</p>}
            <Link className="btn" to="/characters">{mine?.character ? 'Bearbeiten' : 'Charakter anlegen'} <ArrowRight size={14} /></Link>
          </section>
        )}
      </div>
    </div>
  );
}

/** the party and my characters in this campaign; creating and editing happens in the app (studio) */
export function Characters() {
  const { campaign, user, userName, role } = useApp();
  const [chars] = useApi<any[]>(campaign ? `/api/characters?campaignId=${encodeURIComponent(campaign.id)}` : null);
  if (!campaign) return null;
  const mine = (chars ?? []).filter(c => c.owner === user && !c.npcId);
  const line = (c: any) => (c.system === 'Mausritter' ? [c.mr?.background, `Stufe ${c.level ?? 1}`].filter(Boolean).join(' · ') : [c.classes?.map((k: any) => `${k.id} ${k.level}`).join(' / '), c.species].filter(Boolean).join(' · '));
  return (
    <div className="page">
      <div className="page-head"><div><div className="muted small">{campaign.name}</div><h1>{role === 'dm' ? `Gruppe · ${campaign.party.name}` : 'Meine Charaktere'}</h1></div><span className="grow" />
        <Link className="btn" to="/studio/characters">Meine Charaktere</Link>
        <Link className="btn primary" to="/studio/party">Charaktere zuweisen</Link></div>
      <p className="muted small">Charaktere gehören dir und werden in der App (Studio) erstellt. Welcher in dieser Kampagne spielt, legst du dort unter Kampagnen › Charaktere fest. Hier siehst du, wer mit welchem Charakter dabei ist.</p>
      {role === 'player' && <>
        <div className="section-title">Meine Charaktere · {mine.length}</div>
        <div className="cards">{mine.map(c => (
          <Link key={c.id} className="card link" to={'/studio/characters/' + encodeURIComponent(c.id)}>
            <b>{c.name || 'Unbenannt'}</b><span className="muted xs">{line(c) || 'Noch nicht ausgearbeitet'}</span><span className="muted xs">{({ draft: 'Entwurf', active: 'Aktiv', dead: 'Tot', retired: 'Ruhestand' } as any)[c.status]}</span>
          </Link>
        ))}</div>
      </>}
      <div className="section-title">Gruppe · {campaign.party.name}</div>
      <div className="cards">
        {campaign.party.players.map((p: any) => {
          const cs = (chars ?? []).filter(c => c.owner === p.user && !c.npcId && c.status !== 'dead');
          return (
            <div key={p.user} className={'card' + (p.user === user ? ' me' : '')}>
              <div className="row"><span className="avatar" style={cover(campaign.hue, campaign.image)}>{(cs[0]?.name || userName(p.user))[0]}</span><div><b>{!chars ? <span className="muted" aria-busy="true">Lädt…</span> : cs.map(c => c.name).join(', ') || 'Noch kein Charakter'}</b><div className="muted xs">{cs.map(line).join(' · ')}</div></div></div>
              <span className="muted xs" style={{ marginTop: 8 }}>{p.invited ? `Eingeladen: ${userName(p.user)}` : `Gespielt von ${userName(p.user)}`}{p.user === user && ' (du)'}</span>
            </div>
          );
        })}
      </div>
      <div className="muted xs">Spielleitung: {campaign.dms.map(userName).join(', ')}</div>
    </div>
  );
}
