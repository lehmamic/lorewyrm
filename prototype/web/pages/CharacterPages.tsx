// Characters: list, guided creation (Player's Handbook 2024 order), sheet editor and level-up.
// A character belongs to a user, is assigned to a campaign, may be one of several of that player, and can back an NPC.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronUp, Coffee, Dices, Heart, ImagePlus, Minus, Moon, Pencil, Plus, Shield, Skull, Sparkles, Star, Swords, Trash2, Users, Wand2, X, Zap } from 'lucide-react';
import { api, confirmAction, cover, fmtMod, fmtNum, nm, readImage, removeWithUndo, SYSTEMS, SYSTEM_INFO, MAUSRITTER, systemLabel, unit, useApi, useApp, useDialog, useUrlState, withUndo } from '../lib';
import { MausBuilder, MausSheet } from '../systems/mausritter/Character';
import { ABIL, ABIL_SHORT, ALIGNMENTS, coinsOf, derive, findRef, inventoryOf, ITEM_KIND, itemFromRef, missing, mod, nameOf, packageItems, profBonus, roll4d6, useRules, type Item, type Rules } from '../rules';
import { MdEditor } from '../components/Editor';
import { Ref, Rich, md } from '../components/Rich';
import { Avatar } from '../components/Profile';
import { KindIcon } from '../components/Icon';
import { charLine } from './Members';
import { Select } from '../components/Select';

const STATUS: Record<string, string> = { draft: 'Entwurf', active: 'Aktiv', dead: 'Tot', retired: 'Ruhestand' };
export const STATUS_LABEL = STATUS;
const Html = ({ html }: { html?: string }) => <div className="rich rules-text" dangerouslySetInnerHTML={{ __html: html ?? '' }} />;
const L = (x: any, lang: string) => (x ? x[lang] || x.en || '' : '');
const DMG_DE: Record<string, string> = { Acid: 'Säure', Bludgeoning: 'Wucht', Cold: 'Kälte', Fire: 'Feuer', Force: 'Energie', Lightning: 'Blitz', Necrotic: 'Nekrotisch', Piercing: 'Stich', Poison: 'Gift', Psychic: 'Psychisch', Radiant: 'Gleißend', Slashing: 'Hieb', Thunder: 'Schall' };
const COIN: Record<string, string> = { pp: 'PM', gp: 'GM', ep: 'EM', sp: 'SM', cp: 'KM' };
const COMBAT_ACTIONS = ['Angriff', 'Ausweichen', 'Beeinflussen', 'Bereitmachen', 'Helfen', 'Improvisieren', 'Magie', 'Rückzug', 'Spurt', 'Studieren', 'Suchen', 'Verstecken', 'Verwenden'];

export function Portrait({ ch, size = 56 }: { ch: any; size?: number }) {
  return ch.portrait ? <img className="portrait" src={ch.portrait} alt="" style={{ width: size, height: size }} /> : <Avatar name={ch.name || '?'} size={size} />;
}

// ---------------- list ----------------
// reviews #52–#54: characters belong to their player and are built for a rule system; where they play is set in the campaign
export function CharacterList() {
  const { campaigns } = useApp();
  const [chars] = useApi<any[]>('/api/characters?mine=1');
  if (!chars) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const systems = [...new Set(chars.map(c => c.system ?? 'D&D 2024'))];
  const playing = (c: any) => campaigns.find(x => x.id === c.campaignId);
  const order = (a: any, b: any) => Number(!!playing(b)) - Number(!!playing(a)) || ['active', 'draft', 'retired', 'dead'].indexOf(a.status) - ['active', 'draft', 'retired', 'dead'].indexOf(b.status);
  return (
    <div className="page wide" style={{ maxWidth: 1100 }}>
      <div className="page-head"><div><div className="muted small">Studio</div><h1>Meine Charaktere</h1></div><span className="grow" />
        <Link className="btn primary" to="/studio/characters/new"><Plus size={14} /> Neuer Charakter</Link></div>
      <p className="muted small">Deine Charaktere, über alle Regelsysteme. Welcher Charakter in welcher Kampagne spielt, legst du in der Kampagne unter <b>Charaktere</b> fest.</p>
      {chars.length === 0 && <div className="empty-state"><Users size={22} /><b>Noch keine Charaktere</b><span className="muted small">Leg deinen ersten an. Du kannst mehrere haben, z. B. wenn einer stirbt.</span></div>}
      {systems.map(sys => {
        const list = chars.filter(c => (c.system ?? 'D&D 2024') === sys).sort(order);
        return (
          <section key={sys}>
            <div className="section-title">{systemLabel(sys)} · {list.length}</div>
            <div className="char-grid">{list.map(c => {
              const camp = playing(c);
              return (
                <Link key={c.id} to={'/studio/characters/' + encodeURIComponent(c.id)} className={'char-card st-' + c.status}>
                  <Portrait ch={c} size={48} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <b className="ellipsis">{c.name || 'Unbenannter Charakter'}</b>
                    <span className="muted xs ellipsis">{charLine(c)}</span>
                    <span className="char-where">{camp ? <span className="camp-chip"><span className="cover-dot sm" style={cover(camp.hue, camp.image)} />{camp.name}</span> : <span className="muted xs">Keiner Kampagne zugewiesen</span>}</span>
                    {c.createdByName && <span className="muted xs ellipsis">von {c.createdByName}{c.campaignName ? ` in ${c.campaignName}` : ''} erstellt</span>}
                  </span>
                  <span className={'badge st-' + c.status}>{c.status === 'dead' && <Skull size={11} />}{STATUS[c.status]}</span>
                </Link>
              );
            })}</div>
          </section>
        );
      })}
    </div>
  );
}

// ---------------- create ----------------
/** only in-app Studio paths are accepted as return targets */
export const backTarget = (v: string | null) => (v && v.startsWith('/studio/') ? v : null);
// globally: choose the rule system first (review #54). Inside a campaign (?campaign=…, from its Charaktere mode or an NPC): the campaign's system.
export function NewCharacter() {
  const { user, campaigns } = useApp();
  const nav = useNavigate();
  const [p] = useSearchParams();
  const done = useRef(false);
  const campaignId = p.get('campaign');
  const [err, setErr] = useState('');
  const [creating, setCreating] = useState(false);
  // review #144: after finishing, back to where the creation started (campaign's Charaktere tab or My characters); NPC sheets open their sheet
  const back = backTarget(p.get('back')) ?? (p.get('npc') ? null : '/studio/characters');
  // each system starts its own empty sheet; inside a campaign the server takes the campaign's system
  const create = (body: any) => { if (creating) return; setCreating(true); setErr(''); return api('/api/characters', { json: { name: '', ...((body.system ?? campaigns.find(c => c.id === body.campaignId)?.ruleset) === MAUSRITTER ? { level: 1, xp: 0, mr: {}, classes: [] } : { abilities: { method: 'standard', base: {}, bonus: {} }, classes: [] }), ...body } })
    .then(ch => nav(`/studio/characters/${encodeURIComponent(ch.id)}/build${back ? `?back=${encodeURIComponent(back)}` : ''}`, { replace: true })).catch(e => { setErr(`Charakter konnte nicht angelegt werden: ${e.message}. Bitte nochmals versuchen.`); setCreating(false); }); };
  useEffect(() => {
    if (done.current || !campaignId) return; done.current = true;
    const npc = p.get('npc');
    create({ campaignId, owner: p.get('owner') === 'none' ? null : p.get('owner') ?? user, npcId: npc ? (npc === '1' ? 'pending' : npc) : undefined });
  }, [campaignId]);
  if (campaignId) return <div className="page">{err ? <div className="error" role="alert">{err}</div> : <span className="muted" role="status" aria-busy="true">Charakter wird angelegt…</span>}</div>;
  return (
    <div className="page create single">
      <div className="page-head"><div><div className="muted small">Neuer Charakter</div><h1>Für welches Regelsystem?</h1></div></div>
      <p className="muted small" style={{ marginTop: -6 }}>Klassen, Spezies und Regeln hängen am System. Einer Kampagne weist du den Charakter später in der Kampagne zu; sie nimmt nur Charaktere ihres Systems.</p>
      <div className="choice-grid">
        {SYSTEMS.map(sys => (
          <button key={sys.id} type="button" className="choice system-choice" disabled={sys.status !== 'active' || creating} aria-busy={creating || undefined} onClick={() => create({ system: sys.id })}>
            <span className="type-icon"><Dices size={18} /></span>
            <span><b>{sys.label}</b><span className="muted xs" style={{ display: 'block' }}>{sys.status === 'active' ? SYSTEM_INFO[sys.id] ?? 'Geführte Erstellung' : 'Geplant'}</span></span>
          </button>
        ))}
      </div>
      {creating && <div className="muted small" role="status">Erstellt…</div>}
      {err && <div className="error" role="alert">{err}</div>}
    </div>
  );
}

/** NPC → its character sheet (review #40: NPC sheets hang at the NPC, not at the members) */
export function NpcSheetLink({ npcId, campaignId }: { npcId: string; campaignId?: string }) {
  const [list] = useApi<any[]>(`/api/characters?npcId=${encodeURIComponent(npcId)}${campaignId ? `&campaignId=${encodeURIComponent(campaignId)}` : ''}`);
  const ch = list?.[0];
  if (!list) return null;
  return ch
    ? <Link className="char-chip" to={'/studio/characters/' + encodeURIComponent(ch.id)}><b>Charakterbogen</b><span>{ch.name || 'Unbenannt'} · {charLine(ch)}</span></Link>
    : <Link className="btn small ghost" to={`/studio/characters/new?npc=${encodeURIComponent(npcId)}${campaignId ? `&campaign=${encodeURIComponent(campaignId)}` : ''}`}><Plus size={13} /> Charakterbogen anlegen</Link>;
}

export type SaveState = { state: 'idle' | 'saving' | 'saved' | 'error'; retry: () => void };

/** load + autosave a character; returns [character, patch, save status] */
export function useCharacter(id: string) {
  const ctx = useApp();
  const [ch, setCh] = useState<any>(null);
  const [state, setState] = useState<SaveState['state']>('idle');
  const t = useRef<any>();
  const latest = useRef<any>(null);
  useEffect(() => {
    api(`/api/characters/one?id=${encodeURIComponent(id)}`).then(setCh)
      .catch(e => ctx.toast({ text: `Charakter konnte nicht geladen werden: ${e?.message ?? e}. Seite neu laden.` }));
  }, [id]);
  const save = () => {
    if (!latest.current) return;
    setState('saving');
    api('/api/characters', { method: 'PUT', json: latest.current })
      .then(() => { ctx.bump(); setState('saved'); })
      .catch(e => { setState('error'); ctx.toast({ text: `Speichern fehlgeschlagen: ${e?.message ?? e}. Deine Änderungen sind noch hier; «Erneut speichern» versuchen.` }); });
  };
  const patch = (p: any) => {
    setCh((c: any) => (latest.current = { ...c, ...p }));
    setState('saving');
    clearTimeout(t.current);
    t.current = setTimeout(save, 350);
  };
  return [ch, patch, { state, retry: save } as SaveState] as const;
}

/** autosave status, announced politely */
export function SaveStatus({ save, idle = '' }: { save: SaveState; idle?: string }) {
  return (
    <span className={'muted xs save-status' + (save.state === 'error' ? ' is-error' : '')}>
      <span role="status" aria-live="polite">{save.state === 'saving' ? 'Speichert…' : save.state === 'saved' ? 'Gespeichert' : save.state === 'error' ? 'Nicht gespeichert' : idle}</span>
      {save.state === 'error' && <button type="button" className="btn tiny" onClick={save.retry}>Erneut speichern</button>}
    </span>
  );
}

// ---------------- builder ----------------
const STEPS = ['Klasse', 'Hintergrund', 'Spezies', 'Attribute', 'Fertigkeiten', 'Ausrüstung', 'Zauber', 'Details', 'Übersicht'];

/** the builder and the sheet depend on the character's rule system */
function useSystemOf(id: string) {
  const [ch] = useApi<any>(`/api/characters/one?id=${encodeURIComponent(decodeURIComponent(id))}`);
  return ch ? ch.system ?? 'D&D 2024' : null;
}
export function CharacterBuilder() {
  const { id = '' } = useParams();
  const sys = useSystemOf(id);
  if (!sys) return <div className="page muted" aria-busy="true">Lädt…</div>;
  return sys === MAUSRITTER ? <MausBuilder /> : <DndCharacterBuilder />;
}
export function CharacterSheet() {
  const { id = '' } = useParams();
  const sys = useSystemOf(id);
  if (!sys) return <div className="page muted" aria-busy="true">Lädt…</div>;
  return sys === MAUSRITTER ? <MausSheet /> : <DndCharacterSheet />;
}

function DndCharacterBuilder() {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const r = useRules();
  const [ch, patch, save] = useCharacter(decodeURIComponent(id));
  const { lang, campaigns, userName, askAgent, setContext, user } = useApp();
  const nav = useNavigate();
  const step = Number(sp.get('step') ?? 0);
  const back = backTarget(sp.get('back'));
  const go = (s: number) => setSp(back ? { step: String(s), back } : { step: String(s) });
  useEffect(() => { if (ch) setContext(`Charakter «${ch.name || 'neu'}» (${ch.id}) im Erstellungs-Ablauf, Schritt ${STEPS[step]}`); }, [ch?.name, step]);
  if (r === null) return <div className="page"><div className="note">Regeldaten fehlen. <code translate="no">npm run import:rules</code> ausführen.</div></div>;
  if (!r || !ch) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const d = derive(r, ch);
  const caster = !!d.spell;
  const steps = STEPS.filter(s => s !== 'Zauber' || caster);
  const cur = steps[Math.min(step, steps.length - 1)];
  const c = campaigns.find(x => x.id === ch.campaignId);
  return (
    <div className="page create builder">
      <div className="page-head">
        <Portrait ch={ch} size={52} />
        <div><div className="muted small">Charakter erstellen · Spielerhandbuch 2024</div><h1>{ch.name || 'Neuer Charakter'}</h1>
          <div className="muted small">{[d.sp && nameOf(d.sp, lang), d.cls && `${nameOf(d.cls, lang)} ${d.lvl}`, d.bg && nameOf(d.bg, lang)].filter(Boolean).join(' · ') || 'Noch nichts gewählt'}</div></div>
        <span className="grow" />
        <button className="btn ghost" onClick={() => askAgent(`Führ mich durch die Charaktererschaffung für «${ch.name || 'meinen neuen Charakter'}» (${ch.id}) nach den 2024er Regeln, Schritt ${cur}. Stell mir eine Frage nach der anderen und erkläre die Optionen.`)}><Sparkles size={14} /> Mit dem Agenten</button>
        <Link className="btn" to={'/studio/characters/' + encodeURIComponent(ch.id)}>Zum Bogen</Link>
      </div>
      <div className="assign-bar">
        <span className="badge tiny">{systemLabel(ch.system ?? c?.ruleset ?? 'D&D 2024')}</span>
        {ch.npcId ? <span className="muted small">NSC-Charakterbogen{c && ` in ${c.name}`}</span>
          : c ? <span className="muted small">Spielt in <b>{c.name}</b>{!ch.owner ? ' · noch keinem Spieler zugewiesen' : ch.owner !== user && ` · gehört ${userName(ch.owner)}`}</span>
          : null}
      </div>
      <ol className="stepper wrap" aria-label="Schritte">
        {steps.map((s, i) => <li key={s} className={i === step ? 'on' : ''}><button type="button" className="unbutton" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}><span>{i + 1}</span>{s}</button></li>)}
      </ol>
      <div className="panel step-panel">
        {cur === 'Klasse' && <StepClass r={r} ch={ch} patch={patch} />}
        {cur === 'Hintergrund' && <StepBackground r={r} ch={ch} patch={patch} />}
        {cur === 'Spezies' && <StepSpecies r={r} ch={ch} patch={patch} />}
        {cur === 'Attribute' && <StepAbilities r={r} ch={ch} patch={patch} />}
        {cur === 'Fertigkeiten' && <StepSkills r={r} ch={ch} patch={patch} />}
        {cur === 'Ausrüstung' && <StepEquipment r={r} ch={ch} patch={patch} />}
        {cur === 'Zauber' && <StepSpells r={r} ch={ch} patch={patch} />}
        {cur === 'Details' && <StepDetails ch={ch} patch={patch} />}
        {cur === 'Übersicht' && <StepSummary r={r} ch={ch} patch={patch} onDone={() => nav(back ?? '/studio/characters/' + encodeURIComponent(ch.id))} />}
        <div className="row step-foot">
          {step > 0 && <button type="button" className="btn ghost" onClick={() => go(step - 1)}><ArrowLeft size={14} /> Zurück</button>}
          <span className="grow" /><SaveStatus save={save} idle="Wird automatisch als Entwurf gespeichert" />
          {step < steps.length - 1 && <button type="button" className="btn primary" onClick={() => go(step + 1)}>Weiter <ArrowRight size={14} /></button>}
        </div>
      </div>
    </div>
  );
}

type StepProps = { r: Rules; ch: any; patch: (p: any) => void };

/** a grid of choices with a detail panel for the selected one */
function ChoiceStep<T extends { id: string; name: any }>({ title, intro, items, value, onPick, info, detail }: { title: string; intro: string; items: T[]; value?: string; onPick: (id: string) => void; info: (x: T) => string; detail: (x: T) => any }) {
  const { lang } = useApp();
  const sel = items.find(x => x.id === value);
  return (
    <div>
      <h3>{title}</h3><p className="muted small" style={{ marginTop: -4 }}>{intro}</p>
      <div className="pick-grid">
        {items.map(x => (
          <button key={x.id} type="button" className={'pick' + (x.id === value ? ' on' : '')} aria-pressed={x.id === value} onClick={() => onPick(x.id)}>
            <b>{nameOf(x, lang)}</b><span className="muted xs">{info(x)}</span>
          </button>
        ))}
      </div>
      {sel && <div className="pick-detail">{detail(sel)}</div>}
    </div>
  );
}

function StepClass({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const abil = (id: string) => nameOf(r.abilities.find(a => a.id === id), lang);
  return <ChoiceStep title="Klasse wählen" intro="Die Klasse bestimmt Trefferwürfel, Übungen, Rettungswürfe und die Merkmale, die du mit jeder Stufe bekommst."
    items={r.classes} value={ch.classes?.[0]?.id}
    onPick={id => patch({ classes: [{ id, level: ch.classes?.[0]?.level ?? 1 }], skills: [], spells: { cantrips: [], prepared: [] }, equipment: { ...ch.equipment, class: undefined } })}
    info={c => `W${c.hitDie} · ${c.primary.map(abil).join(' oder ')}${c.spellcasting ? ' · Zauber' : ''}`}
    detail={c => {
      const l1 = c.table[0]?.features ?? [];
      return <>
        <div className="kv-grid">
          <div><span className="lbl">Trefferwürfel</span>W{c.hitDie}</div>
          <div><span className="lbl">Rettungswürfe</span>{c.saves.map(abil).join(', ')}</div>
          <div><span className="lbl">Fertigkeiten</span>{c.skills.choose} aus {c.skills.from.length === 18 ? 'allen' : c.skills.from.map(s => nameOf(r.skills.find(x => x.id === s), lang)).join(', ')}</div>
          <div><span className="lbl">Waffen</span>{(c.weapons as any)[lang] ?? c.weapons.en}</div>
          <div><span className="lbl">Rüstung</span>{(c.armor as any)[lang] ?? c.armor.en}</div>
          {c.spellcasting && <div><span className="lbl">Zauberattribut</span>{abil(c.spellcasting.ability)}</div>}
        </div>
        <div className="section-title">Merkmale auf Stufe 1</div>
        {l1.map(f => <details key={f.id} className="feature"><summary>{nameOf(f, lang)}</summary><Html html={(c.features[f.id]?.html as any)?.[lang] ?? c.features[f.id]?.html.en} /></details>)}
      </>;
    }} />;
}

function StepBackground({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const abil = (id: string) => nameOf(r.abilities.find(a => a.id === id), lang);
  return <ChoiceStep title="Hintergrund wählen" intro="Der Hintergrund gibt dir die Attributserhöhung (+2/+1 oder +1/+1/+1 auf seine drei Attribute), ein Herkunftstalent, zwei Fertigkeiten und ein Werkzeug."
    items={r.backgrounds} value={ch.background}
    onPick={id => patch({ background: id, abilities: { ...(ch.abilities ?? { method: 'standard', base: {} }), bonus: {} }, equipment: { ...ch.equipment, background: undefined } })}
    info={b => `${b.abilities.map(a => ABIL_SHORT[a]).join(' ')} · ${nameOf(b.feat, lang)}`}
    detail={b => <>
      <div className="kv-grid">
        <div><span className="lbl">Attribute</span>{b.abilities.map(abil).join(', ')}</div>
        <div><span className="lbl">Herkunftstalent</span>{nameOf(b.feat, lang)}</div>
        <div><span className="lbl">Fertigkeiten</span>{b.skills.map(s => nameOf(r.skills.find(x => x.id === s), lang)).join(', ')}</div>
        <div><span className="lbl">Werkzeug</span>{(b.tool as any)[lang] ?? b.tool.en}</div>
      </div>
      <Html html={(b.html as any)[lang] ?? b.html.en} />
      {(() => { const f = r.feats.find(x => x.id === b.feat.id); return f && <details className="feature"><summary>Talent: {nameOf(f, lang)}</summary><Html html={(f.html as any)[lang] ?? f.html.en} /></details>; })()}
    </>} />;
}

function StepSpecies({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const sel = r.species.find(s => s.id === ch.species);
  const sizes = sel ? ((sel.size as any)[lang] ?? sel.size.en).split(/ or | oder /).map((x: string) => x.replace(/\s*[(–—].*$/, '').trim()) : [];
  return <>
    <ChoiceStep title="Spezies wählen" intro="Die Spezies gibt dir Grösse, Bewegungsrate und besondere Merkmale. Attributswerte kommen 2024 vom Hintergrund, nicht von der Spezies."
      items={r.species} value={ch.species} onPick={id => patch({ species: id, size: undefined })}
      info={s => `${unit(s.speed, 'ft')} · ${((s.size as any)[lang] ?? s.size.en).replace(/\s*\(.*?\)/g, '').replace(/\s*[–—-]\s.*$/, '')}`}
      detail={s => <>
        {s.traits.map((t, i) => <details key={i} className="feature" open={i === 0}><summary>{nameOf(t, lang)}</summary><Html html={(t.html as any)[lang] ?? t.html.en} /></details>)}
      </>} />
    {sizes.length > 1 && <div className="row" style={{ marginTop: 10 }}><span className="small" id="size-label">Grösse</span><div className="seg" role="group" aria-labelledby="size-label">{sizes.map((x: string) => <button key={x} type="button" aria-pressed={ch.size === x} className={ch.size === x ? 'on' : ''} onClick={() => patch({ size: x })}>{x}</button>)}</div></div>}
  </>;
}

function StepAbilities({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const a = ch.abilities ?? { method: 'standard', base: {}, bonus: {} };
  const set = (p: any) => patch({ abilities: { ...a, ...p } });
  const bg = r.backgrounds.find(b => b.id === ch.background);
  const d = derive(r, ch);
  const spent = ABIL.reduce((n, k) => n + (r.pointBuy.costs[String(a.base[k] ?? 8)] ?? 0), 0);
  const [rolls, setRolls] = useState<number[]>(a.rolls ?? []);
  const pool = a.method === 'standard' ? r.standardArray : a.method === 'roll' ? rolls : [];
  const used = (v: number, k: string) => ABIL.filter(x => x !== k && a.base[x] === v).length >= pool.filter(p => p === v).length;
  const bonusMode = a.bonusMode ?? '2-1';
  const setBonus = (k: string, v: number) => {
    const b = { ...a.bonus };
    for (const x of Object.keys(b)) if (b[x] === v) delete b[x];
    if (b[k] !== undefined) delete b[k];
    b[k] = v; set({ bonus: b });
  };
  const abilName = (k: string) => nameOf(r.abilities.find(x => x.id === k), lang);
  // anything distributed that a method switch or a re-roll would throw away?
  const assigned = ABIL.some(k => a.base[k] !== undefined && !(a.method === 'pointbuy' && a.base[k] === 8));
  const discardOk = (title: string) => !assigned || confirmAction({ title, text: 'Die bisher verteilten Attributswerte werden zurückgesetzt.', confirm: 'Zurücksetzen', danger: true });
  const switchMethod = async (k: string) => {
    if (k === a.method || !(await discardOk('Methode wechseln?'))) return;
    set({ method: k, base: k === 'pointbuy' ? Object.fromEntries(ABIL.map(x => [x, 8])) : {} });
  };
  const reroll = async () => {
    if (!(await discardOk('Neu würfeln?'))) return;
    const v = Array.from({ length: 6 }, roll4d6).sort((x, y) => y - x); setRolls(v); set({ rolls: v, base: {} });
  };
  return (
    <div>
      <h3>Attributswerte</h3>
      <div className="seg wide" role="group" aria-label="Methode">{[['standard', 'Standardreihe'], ['pointbuy', 'Punktekauf'], ['roll', 'Würfeln']].map(([k, l]) => <button key={k} type="button" aria-pressed={a.method === k} className={a.method === k ? 'on' : ''} onClick={() => switchMethod(k)}>{l}</button>)}</div>
      <p className="muted small">{a.method === 'standard' ? `Verteile ${r.standardArray.join(', ')} auf die sechs Attribute.` : a.method === 'pointbuy' ? `Alle starten bei 8. Du hast ${r.pointBuy.budget} Punkte; 14 kostet 7, 15 kostet 9.` : 'Würfle sechsmal 4W6 und streiche jeweils den niedrigsten Würfel, dann verteile die Werte.'}</p>
      {a.method === 'roll' && <button type="button" className="btn small" onClick={reroll}><Dices size={14} /> {rolls.length ? 'Neu würfeln' : 'Würfeln'}</button>}
      {a.method === 'roll' && rolls.length > 0 && <span className="muted small" style={{ marginLeft: 8 }}>Gewürfelt: {rolls.join(', ')}</span>}
      <div className="abil-grid">
        {ABIL.map(k => (
          <div key={k} className="abil-card">
            <span className="lbl">{abilName(k)}</span>
            {a.method === 'pointbuy' ? (
              <div className="row" style={{ gap: 4, justifyContent: 'center' }}>
                <button type="button" className="icon-btn sm" aria-label={`${abilName(k)} senken`} disabled={(a.base[k] ?? 8) <= 8} onClick={() => set({ base: { ...a.base, [k]: (a.base[k] ?? 8) - 1 } })}><Minus size={12} /></button>
                <b className="abil-base num" aria-live="polite">{a.base[k] ?? 8}</b>
                <button type="button" className="icon-btn sm" aria-label={`${abilName(k)} erhöhen`} disabled={(a.base[k] ?? 8) >= 15 || spent - (r.pointBuy.costs[String(a.base[k] ?? 8)] ?? 0) + (r.pointBuy.costs[String((a.base[k] ?? 8) + 1)] ?? 99) > r.pointBuy.budget} onClick={() => set({ base: { ...a.base, [k]: (a.base[k] ?? 8) + 1 } })}><Plus size={12} /></button>
              </div>
            ) : (
              <Select value={a.base[k] ?? ''} aria-label={`Wert für ${abilName(k)}`} onChange={e => set({ base: { ...a.base, [k]: e.target.value ? Number(e.target.value) : undefined } })}>
                <option value="">–</option>{[...new Set(pool)].map(v => <option key={v} value={v} disabled={a.base[k] !== v && used(v, k)}>{v}</option>)}
              </Select>
            )}
            {a.bonus?.[k] ? <span className="abil-bonus num">{fmtMod(a.bonus[k], lang)}</span> : <span className="abil-bonus muted">±0</span>}
            <div className="abil-total num">{d.sc[k]} <span className="muted">({fmtMod(mod(d.sc[k]), lang)})</span></div>
          </div>
        ))}
      </div>
      {a.method === 'pointbuy' && <div className={'note' + (spent > r.pointBuy.budget ? ' error' : '')} role="status">{spent} von {r.pointBuy.budget} Punkten verbraucht</div>}
      <div className="section-title">Erhöhung durch den Hintergrund{bg && ` (${nameOf(bg, lang)})`}</div>
      {!bg ? <div className="muted small">Wähle zuerst einen Hintergrund.</div> : <>
        <div className="seg" role="group" aria-label="Art der Erhöhung">{[['2-1', `${fmtMod(2, lang)} und ${fmtMod(1, lang)}`], ['1-1-1', [1, 1, 1].map(x => fmtMod(x, lang)).join(', ')]].map(([k, l]) => <button key={k} type="button" aria-pressed={bonusMode === k} className={bonusMode === k ? 'on' : ''} onClick={() => set({ bonusMode: k, bonus: k === '1-1-1' ? Object.fromEntries(bg.abilities.map(x => [x, 1])) : {} })}>{l}</button>)}</div>
        {bonusMode === '2-1' && (
          <div className="row" style={{ marginTop: 8 }}>
            {[2, 1].map(v => <span key={v} className="row small"><span aria-hidden="true">{fmtMod(v, lang)} auf</span> <Select value={Object.keys(a.bonus ?? {}).find(x => a.bonus[x] === v) ?? ''} aria-label={`${fmtMod(v, lang)} auf Attribut`} onChange={e => e.target.value && setBonus(e.target.value, v)}><option value="">–</option>{bg.abilities.map(x => <option key={x} value={x}>{abilName(x)}</option>)}</Select></span>)}
          </div>
        )}
        <p className="muted xs">Kein Attribut kann durch die Erhöhung über 20 steigen.</p>
      </>}
    </div>
  );
}

function StepSkills({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const d = derive(r, ch);
  if (!d.cls) return <div className="muted">Wähle zuerst eine Klasse.</div>;
  const fromBg = new Set(d.bg?.skills ?? []);
  const chosen: string[] = ch.skills ?? [];
  const toggle = (id: string) => patch({ skills: chosen.includes(id) ? chosen.filter(x => x !== id) : chosen.length < d.cls!.skills.choose ? [...chosen, id] : chosen });
  return (
    <div>
      <h3>Fertigkeiten</h3>
      <p className="muted small" style={{ marginTop: -4 }}>Vom Hintergrund: {[...fromBg].map(s => nameOf(r.skills.find(x => x.id === s), lang)).join(', ') || '–'}. Von der Klasse wählst du {d.cls.skills.choose}: noch {d.cls.skills.choose - chosen.length}.</p>
      <div className="skill-grid">
        {r.skills.map(s => {
          const bg = fromBg.has(s.id), can = d.cls!.skills.from.includes(s.id), on = chosen.includes(s.id);
          return (
            <button key={s.id} type="button" aria-pressed={on || bg} className={'skill-pick' + (on ? ' on' : '') + (bg ? ' fixed' : '')} disabled={bg || !can} onClick={() => toggle(s.id)}>
              <span className="check" aria-hidden="true">{(on || bg) && <Check size={11} />}</span>
              <span className="grow">{nameOf(s, lang)} <span className="muted xs">{ABIL_SHORT[s.ability]}</span></span>
              <b className="num">{fmtMod(d.skillBonus(s.id) + (on && !d.skills.has(s.id) ? d.pb : 0), lang)}</b>
              {bg && <span className="badge tiny">Hintergrund</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepEquipment({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const d = derive(r, ch);
  const eq = ch.equipment ?? {};
  const pick = (field: 'class' | 'background', opts: { label: string; text: any; gp: number }[], label: string) => {
    const old = opts.find(o => o.label === eq[field]), next = opts.find(o => o.label === label);
    const inv = inventoryOf(r, ch, lang).filter(i => i.src !== field);
    const coins = coinsOf(r, ch);
    patch({ equipment: { ...eq, [field]: label }, inventory: [...inv, ...packageItems(r, next, lang, field).items], coins: { ...coins, gp: Math.max(0, (coins.gp ?? 0) - (ch.equipment?.[field] ? old?.gp ?? 0 : 0) + (next?.gp ?? 0)) } });
  };
  const Opt = ({ src, opts, field }: { src: string; opts: { label: string; text: any; gp: number }[]; field: 'class' | 'background' }) => (
    <div><div className="section-title">{src}</div>
      <div className="pick-grid two">{opts.map(o => (
        <button key={o.label} type="button" aria-pressed={eq[field] === o.label} className={'pick' + (eq[field] === o.label ? ' on' : '')} onClick={() => pick(field, opts, o.label)}>
          <b>Option {o.label}</b><span className="small">{o.text[lang] ?? o.text.en}</span>
        </button>
      ))}</div></div>
  );
  return (
    <div>
      <h3>Ausrüstung</h3>
      <p className="muted small" style={{ marginTop: -4 }}>Klasse und Hintergrund bieten je ein Paket oder Gold zum Selbstkaufen an. Die Pakete werden in einzelne Gegenstände zerlegt; Rüstung, Schild und Waffen sind gleich angelegt.</p>
      {/* called as functions, not as components, so the buttons keep their identity between renders */}
      {d.cls ? Opt({ src: `Klasse: ${nameOf(d.cls, lang)}`, opts: d.cls.equipment, field: 'class' }) : <div className="muted">Wähle zuerst eine Klasse.</div>}
      {d.bg && Opt({ src: `Hintergrund: ${nameOf(d.bg, lang)}`, opts: d.bg.equipment, field: 'background' })}
      <div className="section-title">Inventar · RK {d.ac} ({d.acNote})</div>
      <Inventory r={r} ch={ch} patch={patch} />
    </div>
  );
}

/** structured inventory: rules items (weapons, armor, tools, gear) and free items, with quantity, equipped, weight and value */
function Inventory({ r, ch, patch, readOnly }: StepProps & { readOnly?: boolean }) {
  const ctx = useApp();
  const { lang } = ctx;
  const inv = inventoryOf(r, ch, lang);
  const coins = coinsOf(r, ch);
  const [q, setQ] = useState('');
  const set = (items: Item[]) => patch({ inventory: items });
  const upd = (uid: string, p: Partial<Item>) => {
    let items = inv.map(i => (i.uid === uid ? { ...i, ...p } : i));
    // one body armor at a time
    const it = items.find(i => i.uid === uid)!;
    const isBody = (i: Item) => i.ref?.kind === 'armor' && r.armor.find(a => a.id === i.ref!.id)?.category !== 'shield';
    if (p.equipped && isBody(it)) items = items.map(i => (i.uid !== uid && isBody(i) ? { ...i, equipped: false } : i));
    set(items);
  };
  const all = useMemo(() => ([['weapon', r.weapons], ['armor', r.armor], ['tool', r.tools], ['gear', r.gear]] as const).flatMap(([k, l]) => (l as any[]).map(e => ({ kind: k, e, label: L(e.name, lang) }))), [r, lang]);
  const hits = q.trim().length < 2 ? [] : all.filter(x => x.label.toLowerCase().includes(q.toLowerCase()) || x.e.name.en.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  const add = (it: Item) => { set([...inv, it]); setQ(''); };
  const weight = inv.reduce((n, i) => n + (i.weight ?? 0) * i.qty, 0);
  const lb = (n: number) => unit(fmtNum(n, lang, { maximumFractionDigits: 1 }), 'lb');
  const remove = (i: Item) => withUndo(ctx, `«${i.name}» entfernt`, () => set(inv.filter(x => x.uid !== i.uid)), () => set(inv));
  const desc = (i: Item) => {
    if (!i.ref) return '';
    if (i.ref.kind === 'weapon') { const w = r.weapons.find(x => x.id === i.ref!.id); return w ? `${w.damage} ${L(w.damageType, lang)} · ${w.properties.map(p => L(r.weaponProperties.find(x => x.id === p)?.name, lang)).join(', ')}${w.mastery ? ` · Meisterschaft: ${L(r.weaponProperties.find(x => x.id === w.mastery)?.name, lang)}` : ''}` : ''; }
    if (i.ref.kind === 'armor') { const a = r.armor.find(x => x.id === i.ref!.id); return a ? (a.category === 'shield' ? 'RK +2' : `RK ${a.ac}${a.dex ? ` + GES${a.dexMax ? ` (max ${a.dexMax})` : ''}` : ''}${a.strength ? ` · STÄ ${a.strength}` : ''}${a.stealthDisadvantage ? ' · Nachteil auf Heimlichkeit' : ''}`) : ''; }
    return '';
  };
  return (
    <div className="cs-inv">
      <table className="cs-table">
        <thead><tr><th style={{ width: 34 }}>Angelegt</th><th>Gegenstand</th><th style={{ width: 70 }}>Anzahl</th><th style={{ width: 70 }}>Gewicht</th><th style={{ width: 70 }}>Wert</th>{!readOnly && <th style={{ width: 30 }} />}</tr></thead>
        <tbody>
          {inv.map(i => (
            <tr key={i.uid}>
              <td>{(i.ref?.kind === 'weapon' || i.ref?.kind === 'armor') && <input type="checkbox" aria-label={`${i.name} angelegt`} checked={!!i.equipped} disabled={readOnly} onChange={e => upd(i.uid, { equipped: e.target.checked })} />}</td>
              <td><b>{i.name}</b>{i.note && <span className="muted xs"> ({i.note})</span>} {i.ref ? <span className="badge tiny">{ITEM_KIND[i.ref.kind]}</span> : <span className="badge tiny ghost">frei</span>}<div className="muted xs">{desc(i)}</div></td>
              <td className="num">{readOnly ? fmtNum(i.qty, lang) : <input type="number" inputMode="numeric" min={0} name={`qty-${i.uid}`} autoComplete="off" value={i.qty} aria-label={`Anzahl ${i.name}`} onChange={e => upd(i.uid, { qty: Number(e.target.value) })} />}</td>
              <td className="muted small num">{i.weight ? lb(i.weight * i.qty) : '–'}</td>
              <td className="muted small num">{i.gp ? unit(fmtNum(i.gp, lang), 'GM') : '–'}</td>
              {!readOnly && <td><button type="button" className="icon-btn sm" aria-label={`${i.name} entfernen`} onClick={() => remove(i)}><X size={12} /></button></td>}
            </tr>
          ))}
          {inv.length === 0 && <tr><td colSpan={6} className="muted small">Noch nichts im Inventar.</td></tr>}
        </tbody>
      </table>
      {!readOnly && (
        <div className="cs-inv-add">
          <input type="search" name="item-search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder="z. B. Langschwert, Seil oder freier Gegenstand…" aria-label="Gegenstand suchen oder frei hinzufügen"
            onKeyDown={e => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); const h = hits[0] ?? (findRef(r, q) && { kind: findRef(r, q)!.kind, e: findRef(r, q)!.e }); add(h ? itemFromRef(h.kind, h.e, lang) : { uid: Math.random().toString(36).slice(2, 9), name: q.trim(), qty: 1 }); } }} />
          {q.trim() && (
            <div className="cs-inv-hits">
              {hits.map(h => <button type="button" key={h.kind + h.e.id} onClick={() => add(itemFromRef(h.kind, h.e, lang))}><span className="badge tiny">{ITEM_KIND[h.kind]}</span> {h.label} <span className="muted xs num">{h.e.gp ? unit(fmtNum(h.e.gp, lang), 'GM') : ''}</span></button>)}
              <button type="button" onClick={() => add({ uid: Math.random().toString(36).slice(2, 9), name: q.trim(), qty: 1 })}><Plus size={12} /> «{q.trim()}» als freien Gegenstand</button>
            </div>
          )}
        </div>
      )}
      <div className="row cs-coins">
        {(['pp', 'gp', 'ep', 'sp', 'cp'] as const).map(k => (
          readOnly
            ? <span key={k} className="small lbl">{COIN[k]}<b className="num"> {fmtNum(coins[k] ?? 0, lang)}</b></span>
            : <label key={k} className="small">{COIN[k]}<input type="number" inputMode="numeric" min={0} name={`coins-${k}`} autoComplete="off" value={coins[k] ?? 0} onChange={e => patch({ coins: { ...coins, [k]: Number(e.target.value) } })} /></label>
        ))}
        <span className="grow" /><span className="muted small num">Gewicht gesamt {lb(weight)} · Tragkraft {lb(derive(r, ch).sc.str * 15)}</span>
      </div>
    </div>
  );
}

function StepSpells({ r, ch, patch }: StepProps) {
  const { lang } = useApp();
  const d = derive(r, ch);
  const [list] = useApi<any[]>('/api/compendium?kind=spell');
  const sp = ch.spells ?? { cantrips: [], prepared: [] };
  const maxLevel = Math.max(1, d.maxSpellLevel);
  const avail = (list ?? []).filter(s => s.meta.classes?.includes(d.cls?.name.en));
  const Group = ({ title, ids, n, filter, field }: { title: string; ids: string[]; n: number; filter: (s: any) => boolean; field: 'cantrips' | 'prepared' }) => (
    <div><div className="section-title">{title} · <span className="num">{ids.length}/{n}</span></div>
      <div className="spell-picks">{avail.filter(filter).sort((a, b) => a.meta.level - b.meta.level || nm(a.name, lang).localeCompare(nm(b.name, lang))).map(s => {
        const on = ids.includes(s.id);
        return (
          <span key={s.id} className={'spell-pick' + (on ? ' on' : '')}>
            <button type="button" aria-pressed={on} onClick={() => patch({ spells: { ...sp, [field]: on ? ids.filter(x => x !== s.id) : ids.length < n ? [...ids, s.id] : ids } })} disabled={!on && ids.length >= n}>
              {on && <Check size={11} aria-hidden="true" />} {nm(s.name, lang)}{field === 'prepared' && <span className="muted xs"> <span className="sr-only">Grad </span>{s.meta.level}</span>}
            </button>
            <button type="button" className="icon-btn sm" aria-label={`Beschreibung: ${nm(s.name, lang)}`} data-ref={s.id}><KindIcon kind="spell" size={11} /></button>
          </span>
        );
      })}</div></div>
  );
  if (!d.spell) return <div className="muted">Diese Klasse wirkt auf Stufe {d.lvl} keine Zauber.</div>;
  return (
    <div>
      <h3>Zauber</h3>
      <p className="muted small" style={{ marginTop: -4 }}>Zauberattribut {ABIL_SHORT[d.spell.ability]} · Zauber-SG {d.spell.dc} · Angriff {fmtMod(d.spell.attack, lang)} · {d.pact ? `Paktmagie: ${d.pact.slots} Platz/Plätze ${d.pact.level}. Grades` : `Zauberplätze ${d.slots.map((x, i) => (x ? `${i + 1}. Grad: ${x}` : '')).filter(Boolean).join(', ') || '–'}`}</p>
      {d.cantrips > 0 && Group({ title: 'Zaubertricks', ids: sp.cantrips, n: d.cantrips, filter: s => s.meta.level === 0, field: 'cantrips' })}
      {d.prepared > 0 && Group({ title: 'Vorbereitete Zauber', ids: sp.prepared, n: d.prepared, filter: s => s.meta.level >= 1 && s.meta.level <= maxLevel, field: 'prepared' })}
    </div>
  );
}

function StepDetails({ ch, patch }: { ch: any; patch: (p: any) => void }) {
  const det = ch.details ?? {};
  const set = (k: string, v: string) => patch({ details: { ...det, [k]: v } });
  return (
    <div className="form">
      <h3>Details</h3>
      <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
        <div className="portrait-pick">
          <Portrait ch={ch} size={96} />
          {/* visually hidden (not `hidden`) so the file input stays in the tab order; the label shows its focus */}
          <label className="btn small"><ImagePlus size={13} aria-hidden="true" /> Bild<input type="file" accept="image/*" name="portrait" className="sr-only" aria-label="Porträt hochladen" onChange={async e => { const f = e.target.files?.[0]; if (f) patch({ portrait: await readImage(f, 512) }); e.target.value = ''; }} /></label>
        </div>
        <div className="form grow">
          <label>Name<input name="name" autoComplete="off" value={ch.name ?? ''} onChange={e => patch({ name: e.target.value })} placeholder="z. B. Mira Dornwald…" /></label>
          <div className="field-group"><span className="field-label" aria-hidden="true">Gesinnung</span><Select value={det.alignment ?? ''} aria-label="Gesinnung" onChange={e => set('alignment', e.target.value)}><option value="">–</option>{ALIGNMENTS.map(a => <option key={a}>{a}</option>)}</Select></div>
          <label>Sprachen<input name="languages" autoComplete="off" value={det.languages ?? ''} onChange={e => set('languages', e.target.value)} placeholder="z. B. Gemeinsprache, Elfisch, Zwergisch…" /></label>
        </div>
      </div>
      {/* review #45: multi-line texts are markdown; captions are not <label>s, the editor names itself */}
      <div className="field-group"><span className="field-label" aria-hidden="true">Aussehen</span><MdEditor compact rows={3} label="Aussehen" value={det.appearance ?? ''} onChange={v => set('appearance', v)} /></div>
      <div className="field-group"><span className="field-label" aria-hidden="true">Persönlichkeit</span><MdEditor compact rows={3} label="Persönlichkeit" value={det.personality ?? ''} onChange={v => set('personality', v)} /></div>
      <div className="field-group"><span className="field-label" aria-hidden="true">Hintergrundgeschichte</span><MdEditor compact rows={6} label="Hintergrundgeschichte" value={det.backstory ?? ''} onChange={v => set('backstory', v)} /></div>
    </div>
  );
}

function StepSummary({ r, ch, patch, onDone }: StepProps & { onDone: () => void }) {
  const miss = missing(r, ch);
  return (
    <div>
      <h3>Übersicht</h3>
      {miss.length > 0 ? <div className="note">Noch offen: {miss.join(', ')}. Du kannst trotzdem fortfahren und später ergänzen.</div> : <div className="note ok">Alles gewählt.</div>}
      <SheetBody r={r} ch={ch} patch={patch} compact readOnly />
      <div className="row" style={{ marginTop: 12 }}><span className="grow" />
        <button className="btn primary" onClick={() => { if (ch.status === 'draft') patch({ status: 'active' }); setTimeout(onDone, 400); }}><Check size={14} /> {ch.status === 'draft' ? 'Charakter fertigstellen' : 'Zum Bogen'}</button>
      </div>
    </div>
  );
}

// ---------------- sheet ----------------
function DndCharacterSheet() {
  const { id = '' } = useParams();
  const r = useRules();
  const ctx = useApp();
  const nav = useNavigate();
  const [ch, patch, save] = useCharacter(decodeURIComponent(id));
  const [lvlUp, setLvlUp] = useState(false);
  const [rest, setRest] = useState<'short' | 'long' | null>(null);
  useEffect(() => { if (ch) ctx.setContext(`Charakterbogen «${ch.name}» (${ch.id})`); }, [ch?.name]);
  if (r === null) return <div className="page"><div className="note">Regeldaten fehlen. <code translate="no">npm run import:rules</code> ausführen.</div></div>;
  if (!r || !ch) return <div className="page muted" aria-busy="true">Lädt…</div>;
  const d = derive(r, ch);
  const edit = ch.access === 'edit';
  const c = ctx.campaigns.find(x => x.id === ch.campaignId);
  const xp = ch.xp ?? d.xpCur;
  const pct = d.xpNext ? Math.max(0, Math.min(100, ((xp - d.xpCur) / (d.xpNext - d.xpCur)) * 100)) : 100;
  return (
    <div className="page wide sheet-page" style={{ maxWidth: 1320 }}>
      <div className="cs-head">
        <Portrait ch={ch} size={76} />
        <div className="cs-id">
          <h1>{ch.name || 'Unbenannt'}</h1>
          <div className="muted">{[d.sp && nameOf(d.sp, ctx.lang), d.cls && `${nameOf(d.cls, ctx.lang)} ${d.lvl}`, d.subclass && nameOf(d.subclass, ctx.lang), d.bg && nameOf(d.bg, ctx.lang)].filter(Boolean).join(' · ')}</div>
          <div className="muted xs">{systemLabel(ch.system ?? c?.ruleset)} · {c ? <>spielt in <Link to="/studio/party" onClick={() => ctx.setCampaignId(c.id)}>{c.name}</Link></> : ch.campaignName ?? 'Keiner Kampagne zugewiesen'} · {ch.npcId ? 'NSC' : ch.owner ? `Spieler: ${ctx.userName(ch.owner)}` : 'Gehört der Kampagne'}{ch.details?.alignment && ` · ${ch.details.alignment}`}</div>
          <div className="cs-xp">
            <span className="xs">Stufe {d.lvl}</span>
            <div className="cs-xp-bar" role="progressbar" aria-label={d.xpNext ? `Erfahrung bis Stufe ${d.lvl + 1}` : 'Erfahrung'} aria-valuemin={d.xpCur} aria-valuemax={d.xpNext || xp} aria-valuenow={Math.min(xp, d.xpNext || xp)}
              aria-valuetext={d.xpNext ? `${fmtNum(xp, ctx.lang)} von ${fmtNum(d.xpNext, ctx.lang)} EP` : `${fmtNum(xp, ctx.lang)} EP, höchste Stufe`} title={`${fmtNum(xp, ctx.lang)} EP`}>
              <span style={{ width: '100%', transform: `scaleX(${pct / 100})` }} />
            </div>
            <span className="xs">{d.xpNext ? `Stufe ${d.lvl + 1}` : 'Max'}</span>
            <label className="xs muted">EP <input type="number" inputMode="numeric" min={0} name="xp" autoComplete="off" className="num" value={xp} disabled={!edit} onChange={e => patch({ xp: Number(e.target.value) })} /></label>
            {d.xpNext && <span className="xs muted num">/ {fmtNum(d.xpNext, ctx.lang)}</span>}
            {d.xpNext && xp >= d.xpNext && edit && <button type="button" className="btn tiny primary" onClick={() => setLvlUp(true)}>Aufstieg möglich</button>}
            {edit && <SaveStatus save={save} />}
          </div>
        </div>
        <span className="grow" />
        <div className="cs-actions">
          {edit && <>
            <button type="button" className="btn" onClick={() => setRest('short')}><Coffee size={14} /> Kurze Rast</button>
            <button type="button" className="btn" onClick={() => setRest('long')}><Moon size={14} /> Lange Rast</button>
            <button type="button" className={'btn' + (ch.inspiration ? ' primary' : '')} aria-pressed={!!ch.inspiration} onClick={() => patch({ inspiration: !ch.inspiration })} title="Heroische Inspiration"><Star size={14} /> Inspiration</button>
          </>}
          {edit && <div className="row" style={{ gap: 6 }}>
            <Select value={ch.status} aria-label="Status" onChange={e => patch({ status: e.target.value })}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            <Link className="btn" to={`/studio/characters/${encodeURIComponent(ch.id)}/build`}><Pencil size={14} /> Erstellung</Link>
            <button type="button" className="btn primary" disabled={d.lvl >= 20 || !d.cls} onClick={() => setLvlUp(true)}><ChevronUp size={14} /> Stufenaufstieg</button>
            <button type="button" className="icon-btn" aria-label={`${ch.name || 'Charakter'} löschen`} onClick={() => removeWithUndo(ctx, ch.name || 'Charakter', () => api(`/api/characters?id=${encodeURIComponent(ch.id)}`, { method: 'DELETE' }), x => api('/api/characters/restore', { json: x })).then(() => nav('/studio/characters'))}><Trash2 size={15} /></button>
          </div>}
        </div>
      </div>
      {ch.status === 'dead' && <div className="note"><Skull size={13} /> Dieser Charakter ist tot. Er bleibt mit seiner Geschichte erhalten.</div>}
      {missing(r, ch).length > 0 && edit && <div className="note">Noch offen: {missing(r, ch).join(', ')}. <Link to={`/studio/characters/${encodeURIComponent(ch.id)}/build`}>Im Erstellungs-Ablauf ergänzen</Link></div>}
      <SheetBody r={r} ch={ch} patch={edit ? patch : () => {}} readOnly={!edit} />
      {lvlUp && <LevelUp r={r} ch={ch} patch={patch} onClose={() => setLvlUp(false)} />}
      {rest && <Rest r={r} ch={ch} patch={patch} mode={rest} onClose={() => setRest(null)} />}
    </div>
  );
}

/** short rest: spend hit dice (Warlock pact slots come back); long rest: everything back, exhaustion −1.
 *  Hit dice are applied right away (the sheet shows them); «Abbrechen», Escape or a click outside put the hit points back as they were. */
function Rest({ r, ch, patch, mode, onClose }: StepProps & { mode: 'short' | 'long'; onClose: () => void }) {
  const { lang } = useApp();
  const d = derive(r, ch);
  const hp = ch.hp ?? {};
  const used = hp.hdUsed ?? 0;
  const [log, setLog] = useState<number[]>([]);
  const before = useRef(ch.hp);
  const box = useRef<HTMLDivElement>(null);
  const cur = hp.current ?? d.hpMax;
  const spend = () => {
    const roll = 1 + Math.floor(Math.random() * d.hd);
    const gain = Math.max(0, roll + d.m.con);
    setLog(l => [...l, gain]);
    patch({ hp: { ...hp, hdUsed: used + 1, current: Math.min(d.hpMax, cur + gain) } });
  };
  const cancel = () => {
    if (log.length) patch({ hp: before.current });
    onClose();
  };
  useDialog(box, cancel);
  const finish = () => {
    if (mode === 'long') patch({ hp: { ...hp, current: d.hpMax, temp: 0, hdUsed: 0 }, slotsUsed: {}, exhaustion: Math.max(0, (ch.exhaustion ?? 0) - 1), conditions: (ch.conditions ?? []).filter((c: string) => c !== 'exhaustion' || (ch.exhaustion ?? 0) > 1) });
    else if (d.pact) patch({ slotsUsed: { ...(ch.slotsUsed ?? {}), pact: 0 } });
    onClose();
  };
  return (
    <div className="modal-bg" onMouseDown={cancel}>
      <div ref={box} className="modal" role="dialog" aria-modal="true" aria-labelledby="rest-title" style={{ width: 'min(480px, 94vw)' }} onMouseDown={e => e.stopPropagation()}>
        <h3 id="rest-title" style={{ margin: 0 }}>{mode === 'short' ? 'Kurze Rast' : 'Lange Rast'}</h3>
        {mode === 'short' ? <>
          <p className="muted small">Mindestens 1 Stunde. Du kannst Trefferwürfel ausgeben: je W{d.hd} {fmtMod(d.m.con, lang)} TP.{d.pact && ' Paktmagie-Plätze kommen zurück.'}</p>
          <div className="row"><b className="num">{cur} / {d.hpMax} TP</b><span className="grow" /><span className="small num">Trefferwürfel {d.lvl - used} von {d.lvl}</span>
            <button type="button" className="btn small" disabled={used >= d.lvl || cur >= d.hpMax} onClick={spend}><Dices size={13} /> 1W{d.hd} ausgeben</button></div>
          <div className="muted small num" role="status">{log.length > 0 && <>Geheilt: {log.map(x => fmtMod(x, lang)).join(', ')}. «Abbrechen» nimmt das zurück.</>}</div>
        </> : <p className="muted small">8 Stunden. Du erhältst alle Trefferpunkte und alle ausgegebenen Trefferwürfel zurück, alle Zauberplätze werden wiederhergestellt, temporäre TP verfallen und die Erschöpfung sinkt um 1.</p>}
        <div className="row step-foot"><span className="grow" /><button type="button" className="btn ghost" onClick={cancel}>Abbrechen</button><button type="button" className="btn primary" onClick={finish}><Check size={14} /> Rast beenden</button></div>
      </div>
    </div>
  );
}

/** markdown text on the sheet: rendered, with a pencil to edit (review #45) */
function MdField({ label, value, onChange, readOnly, rows = 4 }: { label: string; value?: string; onChange: (v: string) => void; readOnly?: boolean; rows?: number }) {
  const [edit, setEdit] = useState(false);
  return (
    <div className="cs-md">
      <div className="row"><span className="cs-label">{label}</span><span className="grow" />{!readOnly && <button type="button" className="icon-btn sm" aria-label={edit ? `${label}: fertig bearbeitet` : `${label} bearbeiten`} onClick={() => setEdit(e => !e)}>{edit ? <Check size={12} /> : <Pencil size={12} />}</button>}</div>
      {edit ? <MdEditor compact rows={rows} label={label} value={value ?? ''} onChange={onChange} /> : value?.trim() ? <Rich html={md(value)} /> : <div className="muted small">–</div>}
    </div>
  );
}

const TABS = ['Aktionen', 'Zauber', 'Inventar', 'Merkmale', 'Hintergrund', 'Notizen'] as const;

/** spell slot pips of one level; checked = used */
function Pips({ label, n, used, readOnly, onSet }: { label: string; n: number; used: number; readOnly?: boolean; onSet: (used: number) => void }) {
  return <span className="cs-pips" role="group" aria-label={`Zauberplätze ${label}`}>{Array.from({ length: n }, (_, i) => <input key={i} type="checkbox" aria-label={`${label}: Platz ${i + 1} verbraucht`} disabled={readOnly} checked={i < used} onChange={e => onSet(e.target.checked ? i + 1 : i)} />)}</span>;
}

function SheetBody({ r, ch, patch, compact, readOnly }: StepProps & { compact?: boolean; readOnly?: boolean }) {
  const { lang, setPeek } = useApp();
  const d = derive(r, ch);
  const hp = ch.hp ?? {};
  const cur = hp.current ?? d.hpMax;
  const setHp = (p: any) => patch({ hp: { ...hp, ...p } });
  const [amount, setAmount] = useState('');
  const [tabQ, setTab] = useUrlState('tab', 'Aktionen');
  const [spellList] = useApi<any[]>(d.spell ? '/api/compendium?kind=spell' : null);
  const conds: string[] = ch.conditions ?? [];
  const det = ch.details ?? {};
  const heal = () => { const n = Number(amount); if (n > 0) setHp({ current: Math.min(d.hpMax, cur + n) }); setAmount(''); };
  const damage = () => {
    let n = Number(amount); if (!(n > 0)) return;
    const temp = hp.temp ?? 0, fromTemp = Math.min(temp, n); n -= fromTemp;
    setHp({ temp: temp - fromTemp, current: Math.max(0, cur - n) }); setAmount('');
  };
  const prop = (id: string) => r.weaponProperties.find(x => x.id === id);
  const tools = [L(d.cls?.tools, lang), L(d.bg?.tool, lang)].filter(Boolean).join('; ');
  const slotsUsed = ch.slotsUsed ?? {};
  const spells = [...(ch.spells?.cantrips ?? []), ...(ch.spells?.prepared ?? [])].map(id => (spellList ?? []).find(s => s.id === id) ?? { id, name: id, meta: { level: 0 } });
  const tabs = TABS.filter(t => t !== 'Zauber' || d.spell);
  const tab = (tabs as readonly string[]).includes(tabQ) ? tabQ : 'Aktionen';
  const pips = (k: string, n: number, label: string) => <Pips label={label} n={n} used={slotsUsed[k] ?? 0} readOnly={readOnly} onSet={v => patch({ slotsUsed: { ...slotsUsed, [k]: v } })} />;
  return (
    <div className={'cs' + (compact ? ' compact' : '')}>
      {/* top row: abilities, proficiency, speed, hit points */}
      <div className="cs-top">
        {ABIL.map(k => (
          <div key={k} className="cs-abil"><span className="lbl">{nameOf(r.abilities.find(x => x.id === k), lang)}</span><b className="num">{fmtMod(d.m[k], lang)}</b><span className="num"><span className="sr-only">Wert </span>{d.sc[k]}</span></div>
        ))}
        <div className="cs-box"><span className="lbl">Übungsbonus</span><b className="num">{fmtMod(d.pb, lang)}</b></div>
        <div className="cs-box"><span className="lbl">Bewegung</span><b className="num">{d.speed}<small>{'\u00a0'}ft</small></b></div>
        <div className="cs-box cs-hp">
          <div className="cs-hp-ctl">
            {!readOnly && !compact && <>
              <button type="button" className="btn tiny ok" onClick={heal}><Heart size={11} /> Heilen</button>
              <input type="number" inputMode="numeric" min={0} name="hp-amount" autoComplete="off" className="num" value={amount} onChange={e => setAmount(e.target.value)} aria-label="TP-Betrag zum Heilen oder für Schaden (Enter = Schaden)" onKeyDown={e => e.key === 'Enter' && damage()} />
              <button type="button" className="btn tiny danger" onClick={damage}>Schaden</button>
            </>}
          </div>
          <div className="cs-hp-vals">
            <div><span className="lbl">Aktuell</span><b className="num">{cur}</b></div><span className="muted" aria-hidden="true">/</span>
            <div><span className="lbl">Max</span><b className="num">{d.hpMax}</b></div>
            <div><span className="lbl">Temp</span>{readOnly || compact ? <b className="num">{hp.temp || '–'}</b> : <input type="number" inputMode="numeric" min={0} name="hp-temp" autoComplete="off" className="num" value={hp.temp ?? 0} aria-label="Temporäre TP" onChange={e => setHp({ temp: Number(e.target.value) })} />}</div>
          </div>
          <span className="cs-label">Trefferpunkte · Trefferwürfel <span className="num">{d.lvl - (hp.hdUsed ?? 0)}/{d.lvl}</span> W{d.hd}</span>
        </div>
      </div>

      <div className="cs-grid">
        {/* left: saves, senses, proficiencies */}
        <div className="cs-col">
          <section className="panel cs-card">
            <div className="cs-saves">
              {ABIL.map(k => <div key={k} className={'cs-save' + (d.saves.has(k) ? ' prof' : '')}><span className="dot-prof">{d.saves.has(k) && <span className="sr-only">geübt:</span>}</span><span>{ABIL_SHORT[k]}</span><b className="num">{fmtMod(d.m[k] + (d.saves.has(k) ? d.pb : 0), lang)}</b></div>)}
            </div>
            <span className="cs-label">Rettungswürfe</span>
          </section>
          <section className="panel cs-card">
            <div className="cs-passive"><b className="num">{d.passive}</b><span>Passive Wahrnehmung</span></div>
            <div className="cs-passive"><b className="num">{d.passiveInvestigation}</b><span>Passive Nachforschungen</span></div>
            <div className="cs-passive"><b className="num">{d.passiveInsight}</b><span>Passives Motiv erkennen</span></div>
            <div className="small" style={{ marginTop: 6 }}>{d.senses.join(', ') || <span className="muted">Keine besonderen Sinne</span>}</div>
            <span className="cs-label">Sinne</span>
          </section>
          <section className="panel cs-card cs-prof">
            <div><span className="lbl">Rüstung</span>{L(d.cls?.armor, lang) || '–'}</div>
            <div><span className="lbl">Waffen</span>{L(d.cls?.weapons, lang) || '–'}</div>
            <div><span className="lbl">Werkzeuge</span>{tools || '–'}</div>
            <div><span className="lbl">Sprachen</span>{det.languages || <span className="muted">Gemeinsprache + 2 (unter Details eintragen)</span>}</div>
            <span className="cs-label">Übung & Training</span>
          </section>
        </div>

        {/* middle: skills */}
        <section className="panel cs-card cs-skills">
          <div className="cs-skill head" aria-hidden="true"><span>Übung</span><span>Attr.</span><span>Fertigkeit</span><span>Bonus</span></div>
          {r.skills.map(s => (
            <div key={s.id} className={'cs-skill' + (d.skills.has(s.id) ? ' prof' : '') + (d.expertise.has(s.id) ? ' exp' : '')}>
              <span className="dot-prof" title={d.expertise.has(s.id) ? 'Expertise' : d.skills.has(s.id) ? 'Geübt' : undefined}>{(d.expertise.has(s.id) || d.skills.has(s.id)) && <span className="sr-only">{d.expertise.has(s.id) ? 'Expertise:' : 'geübt:'}</span>}</span><span className="muted xs">{ABIL_SHORT[s.ability]}</span>
              <span>{nameOf(s, lang)}{s.id === 'stealth' && d.stealthDis && <span className="badge tiny danger" title="Nachteil durch Rüstung"><span aria-hidden="true">N</span><span className="sr-only">Nachteil durch Rüstung</span></span>}</span><b className="num">{fmtMod(d.skillBonus(s.id), lang)}</b>
            </div>
          ))}
          <span className="cs-label">Fertigkeiten</span>
        </section>

        {/* right: initiative, AC, defenses, tabs */}
        <div className="cs-col">
          <div className="cs-row3">
            <div className="cs-box"><span className="lbl">Initiative</span><b className="num">{fmtMod(d.initiative, lang)}</b></div>
            <div className="cs-box cs-ac" title={d.acNote}><Shield size={14} aria-hidden="true" /><b className="num">{d.ac}</b><span className="lbl">Rüstungsklasse</span><span className="muted xs">{d.acNote}</span></div>
            <div className="cs-box cs-def">
              <div><span className="lbl">Verteidigung</span>{d.resist.length ? d.resist.map(x => <span key={x} className="badge tiny">Resistenz {DMG_DE[x] ?? x}</span>) : <span className="muted xs">–</span>}</div>
              <div><span className="lbl">Zustände</span>
                {conds.map(c => <span key={c} className="badge tiny warn">{L(r.conditions.find(x => x.id === c)?.name, lang)}{c === 'exhaustion' && ` ${ch.exhaustion ?? 1}`}{!readOnly && <button type="button" className="chip-x" aria-label={`Zustand ${L(r.conditions.find(x => x.id === c)?.name, lang)} entfernen`} onClick={() => patch({ conditions: conds.filter(x => x !== c) })}><X size={10} /></button>}</span>)}
                {!readOnly && <Select value="" aria-label="Zustand hinzufügen" onChange={e => e.target.value && patch(e.target.value === 'exhaustion' && conds.includes('exhaustion') ? { exhaustion: Math.min(6, (ch.exhaustion ?? 1) + 1) } : { conditions: [...new Set([...conds, e.target.value])], ...(e.target.value === 'exhaustion' ? { exhaustion: 1 } : {}) })}>
                  <option value="">+ Zustand</option>{r.conditions.map(c => <option key={c.id} value={c.id}>{L(c.name, lang)}</option>)}
                </Select>}
              </div>
            </div>
          </div>

          <section className="panel cs-tabs">
            <div className="cs-tabbar" role="tablist" aria-label="Bereiche">{tabs.map(t => <button key={t} type="button" role="tab" id={`cs-tab-${t}`} aria-selected={tab === t} aria-controls="cs-tabpanel" className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
            <div role="tabpanel" id="cs-tabpanel" aria-labelledby={`cs-tab-${tab}`}>

            {tab === 'Aktionen' && <div>
              <table className="cs-table">
                <thead><tr><th>Angriff</th><th>Reichweite</th><th>Treffer</th><th>Schaden</th><th>Eigenschaften</th></tr></thead>
                <tbody>
                  {d.attacks.map((a: any) => (
                    <tr key={a.item.uid} className={a.item.equipped ? '' : 'muted'}>
                      <td><b>{a.item.name}</b><div className="muted xs">{a.w.ranged ? 'Fernkampfwaffe' : 'Nahkampfwaffe'}{a.mastery && ' · Meisterschaft'}{!a.prof && ' · nicht geübt'}</div></td>
                      <td className="num">{a.range}</td><td><b className="cs-pill num">{fmtMod(a.hit, lang)}</b></td>
                      <td><span className="cs-pill">{a.dmg}</span>{a.versatile && <span className="cs-pill muted" title="Zweihändig (vielseitig)">{a.versatile}</span>} <span className="muted xs">{L(a.w.damageType, lang)}</span></td>
                      <td className="small">{a.w.properties.map((p: string) => L(prop(p)?.name, lang)).join(', ')}{a.mastery && <b>, {L(prop(a.mastery)?.name, lang)}</b>}</td>
                    </tr>
                  ))}
                  <tr><td><b>Waffenloser Schlag</b><div className="muted xs">Nahkampfangriff</div></td><td className="num">{unit(5, 'ft')}</td><td><b className="cs-pill num">{fmtMod(d.unarmed.hit, lang)}</b></td><td><span className="cs-pill">{d.unarmed.dmg}</span> <span className="muted xs">Wucht</span></td><td className="small">Alternativ Ringen oder Stossen (SG {8 + d.pb + d.m.str})</td></tr>
                </tbody>
              </table>
              <div className="section-title">Aktionen im Kampf</div>
              <div className="small">{COMBAT_ACTIONS.join(' · ')}</div>
              {[...new Set(d.attacks.map((a: any) => a.mastery).filter(Boolean))].map((m: any) => <details key={m} className="feature"><summary>Meisterschaft: {L(prop(m)?.name, lang)} <span className="muted xs">({d.attacks.filter((a: any) => a.mastery === m).map((a: any) => a.item.name).join(', ')})</span></summary><Html html={L(prop(m)?.html, lang)} /></details>)}
            </div>}

            {tab === 'Zauber' && d.spell && <div>
              <div className="kv-grid small"><div><span className="lbl">Zauberattribut</span>{ABIL_SHORT[d.spell.ability]}</div><div><span className="lbl">Zauber-SG</span><span className="num">{d.spell.dc}</span></div><div><span className="lbl">Angriff</span><span className="num">{fmtMod(d.spell.attack, lang)}</span></div></div>
              <div className="cs-slots">
                {d.pact ? <div><span className="small">Paktmagie · {d.pact.level}. Grad</span>{pips('pact', d.pact.slots, `Paktmagie ${d.pact.level}. Grad`)}</div>
                  : d.slots.map((n: number, i: number) => n > 0 && <div key={i}><span className="small">{i + 1}. Grad</span>{pips(String(i + 1), n, `${i + 1}. Grad`)}</div>)}
              </div>
              {[...new Set(spells.map(s => s.meta?.level ?? 0))].sort().map(lv => (
                <div key={lv}><div className="section-title">{lv === 0 ? 'Zaubertricks' : `${lv}. Grad`}</div>
                  {spells.filter(s => (s.meta?.level ?? 0) === lv).map(s => <div key={s.id} className="row-btn"><KindIcon kind="spell" size={12} /> <Ref id={s.id}>{nm(s.name, lang) || s.id}</Ref> <span className="muted xs">{s.meta?.school ?? ''}</span></div>)}
                </div>
              ))}
              {spells.length === 0 && <div className="muted small">Noch keine Zauber gewählt.</div>}
            </div>}

            {tab === 'Inventar' && <Inventory r={r} ch={ch} patch={patch} readOnly={readOnly} />}

            {tab === 'Merkmale' && <div>
              <div className="section-title" style={{ marginTop: 0 }}>Klasse: {nameOf(d.cls, lang)}</div>
              {d.features.map(f => (
                <details key={f.id + f.level} className="feature"><summary><span className="badge tiny">{f.level}</span> {nameOf(f, lang)}</summary><Html html={L(d.cls?.features[f.id]?.html, lang)} /></details>
              ))}
              {d.subclass?.features.filter(f => f.level <= d.lvl).map(f => (
                <details key={f.id} className="feature"><summary><span className="badge tiny">{f.level}</span> {nameOf(f, lang)} <span className="muted xs">{nameOf(d.subclass, lang)}</span></summary><Html html={L(f.html, lang)} /></details>
              ))}
              {d.sp && <><div className="section-title">Spezies: {nameOf(d.sp, lang)}</div>{d.sp.traits.map((t, i) => <details key={i} className="feature"><summary>{nameOf(t, lang)}</summary><Html html={L(t.html, lang)} /></details>)}</>}
              {d.bg && (() => { const f = r.feats.find(x => x.id === d.bg!.feat.id); return f && <><div className="section-title">Talente</div><details className="feature"><summary>{nameOf(f, lang)} <span className="muted xs">Herkunft</span></summary><Html html={L(f.html, lang)} /></details></>; })()}
            </div>}

            {tab === 'Hintergrund' && <div className="cs-bg">
              <div className="kv-grid small"><div><span className="lbl">Hintergrund</span>{nameOf(d.bg, lang) || '–'}</div><div><span className="lbl">Gesinnung</span>{det.alignment || '–'}</div><div><span className="lbl">Spezies</span>{nameOf(d.sp, lang) || '–'}{ch.size && ` · ${ch.size}`}</div></div>
              <MdField label="Aussehen" value={det.appearance} readOnly={readOnly} onChange={v => patch({ details: { ...det, appearance: v } })} />
              <MdField label="Persönlichkeit" value={det.personality} readOnly={readOnly} onChange={v => patch({ details: { ...det, personality: v } })} />
              <MdField label="Hintergrundgeschichte" rows={8} value={det.backstory} readOnly={readOnly} onChange={v => patch({ details: { ...det, backstory: v } })} />
              {d.bg && <details className="feature"><summary>Regeltext: {nameOf(d.bg, lang)}</summary><Html html={L(d.bg.html, lang)} /></details>}
            </div>}

            {tab === 'Notizen' && (readOnly ? (ch.notes?.trim() ? <Rich html={md(ch.notes)} /> : <div className="muted small">Keine Notizen.</div>)
              : <MdEditor rows={10} value={ch.notes ?? ''} onChange={v => patch({ notes: v })} label="Notizen" placeholder="z. B. Verbündete, Schulden, Geheimnisse…" />)}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function LevelUp({ r, ch, patch, onClose }: StepProps & { onClose: () => void }) {
  const { lang } = useApp();
  const d = derive(r, ch);
  const next = d.lvl + 1;
  const row = d.cls?.table.find(t => t.level === next);
  const [hpMode, setHpMode] = useState<'avg' | 'roll'>('avg');
  const [roll, setRoll] = useState<number | null>(null);
  const [sub, setSub] = useState(ch.classes[0].subclass ?? '');
  const needsSub = row?.features.some(f => /Subclass/i.test(f.name.en)) && !ch.classes[0].subclass;
  const asi = row?.features.some(f => /Ability Score Improvement/i.test(f.name.en));
  const gain = hpMode === 'avg' ? d.hd / 2 + 1 : roll ?? 0;
  const box = useRef<HTMLDivElement>(null);
  useDialog(box, onClose);
  function apply() {
    const rolls = [...(ch.hp?.rolls ?? [])]; rolls[next - 2] = gain;
    patch({ classes: [{ ...ch.classes[0], level: next, subclass: sub || ch.classes[0].subclass }], hp: { ...ch.hp, rolls, current: (ch.hp?.current ?? d.hpMax) + gain + d.m.con } });
    onClose();
  }
  return (
    <div className="modal-bg" onMouseDown={onClose}>
      <div ref={box} className="modal" role="dialog" aria-modal="true" aria-labelledby="levelup-title" style={{ width: 'min(640px, 94vw)' }} onMouseDown={e => e.stopPropagation()}>
        <h3 id="levelup-title" style={{ margin: 0 }}>Stufe {next}: {nameOf(d.cls, lang)}</h3>
        <div className="section-title">Trefferpunkte</div>
        <div className="row">
          <div className="seg" role="group" aria-label="Trefferpunkte"><button type="button" aria-pressed={hpMode === 'avg'} className={hpMode === 'avg' ? 'on' : ''} onClick={() => setHpMode('avg')}>Durchschnitt ({d.hd / 2 + 1})</button><button type="button" aria-pressed={hpMode === 'roll'} className={hpMode === 'roll' ? 'on' : ''} onClick={() => setHpMode('roll')}>Würfeln (W{d.hd})</button></div>
          {hpMode === 'roll' && <button type="button" className="btn small" aria-label={roll === null ? `W${d.hd} würfeln` : `Gewürfelt: ${roll}. Neu würfeln`} onClick={() => setRoll(1 + Math.floor(Math.random() * d.hd))}><Dices size={13} /> <span className="num">{roll ?? 'Würfeln'}</span></button>}
          <span className="muted small num" role="status">KON {fmtMod(d.m.con, lang)} = <b>{gain + d.m.con}</b> TP</span>
        </div>
        <div className="section-title">Neu auf Stufe {next} · Übungsbonus {fmtMod(profBonus(next), lang)}</div>
        {row?.features.length ? row.features.map(f => <details key={f.id} className="feature"><summary>{nameOf(f, lang)}</summary><Html html={(d.cls?.features[f.id]?.html as any)?.[lang] ?? d.cls?.features[f.id]?.html.en} /></details>) : <div className="muted small">Keine neuen Klassenmerkmale.</div>}
        {needsSub && <>
          <div className="section-title">Unterklasse wählen</div>
          <div className="pick-grid two">{d.cls!.subclasses.map(s => <button key={s.id} type="button" aria-pressed={sub === s.id} className={'pick' + (sub === s.id ? ' on' : '')} onClick={() => setSub(s.id)}><b>{nameOf(s, lang)}</b></button>)}</div>
        </>}
        {asi && <div className="note">Attributserhöhung oder Talent: im Prototyp noch von Hand unter «Erstellung bearbeiten → Attribute» eintragen.</div>}
        {d.spell && <div className="muted small">Zauber: {row?.cols?.Cantrips && `Zaubertricks ${row.cols.Cantrips}, `}{row?.cols?.['Prepared Spells'] && `vorbereitete Zauber ${row.cols['Prepared Spells']}. `}Neue Zauber im Erstellungs-Ablauf unter «Zauber» wählen.</div>}
        <div className="row step-foot"><span className="grow" /><button type="button" className="btn ghost" onClick={onClose}>Abbrechen</button>
          <button type="button" className="btn primary" disabled={(needsSub && !sub) || (hpMode === 'roll' && roll === null)} onClick={apply}><ChevronUp size={14} /> Auf Stufe {next} steigen</button></div>
      </div>
    </div>
  );
}

