import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Globe, Library, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api, cover, plural, SETTINGS, seriesSlots, seriesText, SYSTEMS, useApp, useBusy, useUnsavedGuard, WEEKDAYS, type Series, type Slot } from '../lib';
import { HuePicker, ImagePicker, SettingPicker } from '../components/MetaEditor';
import { MdEditor } from '../components/Editor';
import { Select } from '../components/Select';

/** a world being created; the same form serves «Neue Welt» and the world step of «Kampagne anlegen» */
export type WorldDraft = { kind: 'own' | 'published'; name: string; description: string; system: string; setting: string; hue: number; image?: string };
export const emptyWorld = (kind: 'own' | 'published'): WorldDraft => ({ kind, name: '', description: '', system: 'D&D 2024', setting: SETTINGS[0], hue: kind === 'own' ? 150 : 28 });
const settingName = (s: string) => s.replace(/ \(.*\)/, '').replace('Forgotten Realms', 'Faerûn');
export const worldName = (d: WorldDraft) => (d.kind === 'own' ? d.name : settingName(d.setting));
const PUBLISHED_TEXT = 'Offizielles Setting. Keine eigene Weltbeschreibung im Tool.';
/** request body for a new world; own worlds have no rule system, the campaign has one */
export const worldPayload = (d: WorldDraft) => ({
  name: worldName(d), kind: d.kind, hue: d.hue, image: d.image,
  ...(d.kind === 'published' ? { setting: d.setting.replace(/ \(.*\)/, ''), systems: [d.system], description: d.description || PUBLISHED_TEXT } : { description: d.description }),
});

export function WorldForm({ value: d, onChange }: { value: WorldDraft; onChange: (d: WorldDraft) => void }) {
  const set = (p: Partial<WorldDraft>) => onChange({ ...d, ...p });
  return (
    <div className="form">
      {d.kind === 'own' ? (
        <label>Name<input name="world-name" autoComplete="off" value={d.name} onChange={e => set({ name: e.target.value })} placeholder="z. B. Elarion…" /></label>
      ) : (
        <SettingPicker system={d.system} setting={d.setting} onChange={(system, setting) => set({ system, setting })} />
      )}
      {/* captions over composite widgets are not <label>s (a click would hit the first inner control) */}
      <div className="field-group"><span className="field-label" aria-hidden="true">Beschreibung <span className="muted xs">(optional)</span></span>
        <MdEditor compact rows={4} label="Beschreibung" value={d.description} onChange={v => set({ description: v })}
          placeholder={d.kind === 'own' ? 'Worum geht es in dieser Welt? z. B. Ton, Grundidee, was sie besonders macht…' : 'Eigene Notizen zum Setting, z. B. Region und Zeit, in der ihr spielt…'} />
      </div>
      <div className="field-group"><span className="field-label" aria-hidden="true">Farbe</span><HuePicker hue={d.hue} onChange={hue => set({ hue })} /></div>
      <div className="field-group"><span className="field-label" aria-hidden="true">Titelbild</span><ImagePicker image={d.image} hue={d.hue} onChange={image => set({ image })} /></div>
    </div>
  );
}

function KindChoice({ kind, onChange, compact }: { kind?: string; onChange: (k: 'own' | 'published') => void; compact?: boolean }) {
  return <>
    <button type="button" aria-pressed={kind === 'own'} className={'choice' + (kind === 'own' ? ' on' : '')} onClick={() => onChange('own')}>
      <span className="choice-icon"><Globe size={18} /></span><span><b>{compact ? 'Neue eigene Welt' : 'Eigene Welt'}</b><span className="muted xs" style={{ display: 'block' }}>Du schreibst sie, mit Wiki und Verlinkung</span></span>
    </button>
    <button type="button" aria-pressed={kind === 'published'} className={'choice' + (kind === 'published' ? ' on' : '')} onClick={() => onChange('published')}>
      <span className="choice-icon"><Library size={18} /></span><span><b>Offizielles Setting</b><span className="muted xs" style={{ display: 'block' }}>Faerûn, Eberron, … nur der Rahmen</span></span>
    </button>
  </>;
}

const NTHS: [number, string][] = [[1, '1.'], [2, '2.'], [3, '3.'], [4, '4.'], [5, 'Letzte']];
const toggle = (list: number[], v: number) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v].sort((a, b) => a - b));

export type Rhythm = { type: 'none' | 'weekly' | 'monthly'; slots: Slot[] };
export const toSeries = (r: Rhythm): Series | undefined => (r.type === 'none' ? undefined : { type: r.type, slots: r.slots.map(x => (r.type === 'weekly' ? { weekday: x.weekday, time: x.time } : { ...x, nths: x.nths ?? [1] })) });
export const fromSeries = (s?: Series | null): Rhythm => (s ? { type: s.type, slots: seriesSlots(s).map(x => ({ ...x, nths: x.nths ?? [1] })) } : { type: 'none', slots: [{ weekday: 3, time: '19:00', nths: [1] }] });

/** play rhythm: a list of slots, each with its own day and time; monthly also its own weeks (reviews #24–#26, #44) */
export function RhythmEditor({ value, onChange }: { value: Rhythm; onChange: (v: Rhythm) => void }) {
  const { type, slots } = value;
  const setSlot = (i: number, p: Partial<Slot>) => onChange({ type, slots: slots.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  return (
    <>
      <div className="seg wide" role="group" aria-label="Rhythmus">{[['none', 'Nach Absprache'], ['weekly', 'Wöchentlich'], ['monthly', 'Monatlich']].map(([k, l]) => <button key={k} type="button" aria-pressed={type === k} className={type === k ? 'on' : ''} onClick={() => onChange({ type: k as any, slots })}>{l}</button>)}</div>
      {type !== 'none' && (
        <div className="slots">
          {slots.map((x, i) => (
            <div key={i} className="slot">
              {type === 'monthly' && (
                <div className="chips filter-chips day-chips" role="group" aria-label={`Wochen für Termin ${i + 1}`}>
                  {NTHS.map(([n, l]) => <button key={n} type="button" aria-pressed={(x.nths ?? []).includes(n)} className={(x.nths ?? []).includes(n) ? 'on' : ''} onClick={() => setSlot(i, { nths: toggle(x.nths ?? [], n) })}>{l}</button>)}
                </div>
              )}
              <Select value={x.weekday} aria-label={`Tag für Termin ${i + 1}`} onChange={e => setSlot(i, { weekday: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 0].map(d => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}</Select>
              <input type="time" value={x.time} aria-label={`Zeit für Termin ${i + 1}`} onChange={e => setSlot(i, { time: e.target.value })} />
              <button type="button" className="icon-btn" aria-label={`Termin ${i + 1} entfernen`} disabled={slots.length === 1} onClick={() => onChange({ type, slots: slots.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
            </div>
          ))}
          <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => onChange({ type, slots: [...slots, { ...slots[slots.length - 1] }] })}><Plus size={14} /> Weiterer Termin</button>
        </div>
      )}
    </>
  );
}

/** four steps: world → basics → party → rhythm, then onto the new campaign's overview */
export function NewCampaign() {
  const { worlds, reloadMeta, setCampaignId, askAgent, lang } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [worldId, setWorldId] = useState<string | null>(params.get('world') ?? 'w:elarion');
  const [draft, setDraft] = useState<WorldDraft | null>(null);
  const [f, setF] = useState({ name: '', kind: 'campaign', pitch: '', ruleset: 'D&D 2024', startLevel: 1, hue: 265, image: undefined as string | undefined, partyName: '', players: [''], seriesType: 'monthly', slots: [{ weekday: 0, time: '14:00', nths: [1] }] as Slot[] });
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const steps = ['Welt', 'Grunddaten', 'Gruppe', 'Rhythmus'];
  const canNext = [draft ? !!worldName(draft).trim() : !!worldId, !!f.name.trim(), true, f.seriesType === 'none' || (f.slots.length > 0 && f.slots.every(x => x.time && (f.seriesType === 'weekly' || (x.nths ?? []).length > 0)))][step];
  const series = toSeries({ type: f.seriesType as any, slots: f.slots });
  const hints = ['Wähle eine Welt oder gib der neuen Welt einen Namen.', 'Gib der Kampagne einen Namen.', '', 'Jeder Termin braucht eine Zeit, monatlich auch mindestens eine Woche.'];
  const [busy, run] = useBusy();
  // review: the wizard holds everything in memory until «Kampagne anlegen»; warn before the tab is closed
  const dirty = !!(draft || f.name.trim() || f.pitch.trim() || f.partyName.trim() || f.players.some(p => p.trim()) || f.image);
  useUnsavedGuard(dirty && !busy);

  const create = () => run(async () => {
    const body: any = { name: f.name, kind: f.kind, pitch: f.pitch, ruleset: f.ruleset, startLevel: f.startLevel, hue: f.hue, image: f.image, partyName: f.partyName, players: f.players, series };
    if (!draft) body.worldId = worldId === 'none' ? undefined : worldId; // review #115: a campaign can do without a world
    else {
      // an official setting that already exists is reused instead of created twice
      const existing = draft.kind === 'published' && worlds.find(w => w.setting && draft.setting.startsWith(w.setting));
      if (existing) body.worldId = existing.id;
      else body.newWorld = worldPayload(draft);
    }
    const c = await api('/api/campaigns', { json: body });
    reloadMeta();
    setCampaignId(c.id);
    nav('/studio/plan');
  }, 'Kampagne konnte nicht angelegt werden');

  return (
    <div className="page create single">
      <div className="page-head"><div><div className="muted small">Neu</div><h1>Kampagne anlegen</h1></div><span className="grow" />
        <button type="button" className="btn ghost" onClick={() => askAgent('Ich möchte eine neue Kampagne anlegen. Frag mich der Reihe nach: in welcher Welt (eigene oder offizielles Setting), Name und Grundidee, One-Shot oder Kampagne, Regelsystem, Startstufe, wer mitspielt und wie oft wir spielen. Leg sie erst an, wenn ich bestätige.')}><Sparkles size={14} /> Im Gespräch mit dem Assistenten</button>
      </div>
      <ol className="stepper" aria-label="Schritte">
        {steps.map((s, i) => (
          <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
            {i < step
              ? <button type="button" className="unbutton" onClick={() => setStep(i)}><span><Check size={13} aria-hidden="true" /><span className="sr-only">Erledigt:</span></span>{s}</button>
              : <><span>{i + 1}</span>{s}</>}
          </li>
        ))}
      </ol>

      <div className="panel step-panel">
        {step === 0 && (
          <>
            <h3>Wo spielt die Kampagne?</h3>
            <div className="choice-grid">
              {worlds.map(w => (
                <button key={w.id} type="button" aria-pressed={!draft && worldId === w.id} className={'choice' + (!draft && worldId === w.id ? ' on' : '')} onClick={() => { setWorldId(w.id); setDraft(null); }}>
                  <span className="cover-dot lg" style={cover(w.hue, w.image)} />
                  <span><b>{w.name}</b><span className="muted xs" style={{ display: 'block' }}>{w.kind === 'own' ? 'Eigene Welt' : 'Offizielles Setting'} · {plural(w.campaigns.length, lang, ['Kampagne', 'Kampagnen'])}</span></span>
                </button>
              ))}
              <KindChoice compact kind={draft?.kind} onChange={k => { setDraft(emptyWorld(k)); setWorldId(null); }} />
              {/* review #115: playing without a world: no wiki, the campaign's own articles are enough */}
              <button type="button" aria-pressed={!draft && worldId === 'none'} className={'choice' + (!draft && worldId === 'none' ? ' on' : '')} onClick={() => { setWorldId('none'); setDraft(null); }}>
                <span className="cover-dot lg no-world" aria-hidden />
                <span><b>Ohne Welt</b><span className="muted xs" style={{ display: 'block' }}>Orte, Fraktionen und Hintergründe als Artikel der Kampagne. Eine Welt lässt sich später zuordnen.</span></span>
              </button>
            </div>
            {/* exactly the form of «Neue Welt» (review #20) */}
            {draft && <>
              <div className="section-title">{draft.kind === 'own' ? 'Neue Welt' : 'Offizielles Setting'}</div>
              <WorldForm value={draft} onChange={d => { setDraft(d); if (d.kind === 'published') set({ ruleset: d.system }); }} />
              {draft.kind === 'published' && <p className="muted xs">Ist das Setting schon angelegt, landet die Kampagne dort.</p>}
            </>}
          </>
        )}
        {step === 1 && (
          <div className="form">
            <h3>Worum geht es?</h3>
            <div className="seg wide" role="group" aria-label="Art">{[['campaign', 'Kampagne'], ['oneshot', 'One-Shot']].map(([k, l]) => <button key={k} type="button" aria-pressed={f.kind === k} className={f.kind === k ? 'on' : ''} onClick={() => set({ kind: k })}>{l}</button>)}</div>
            <label>Name<input name="campaign-name" autoComplete="off" value={f.name} onChange={e => set({ name: e.target.value })} placeholder={f.kind === 'oneshot' ? 'z. B. Die Nacht im Leuchtturm…' : 'z. B. Die Wiederkehr…'} /></label>
            <div className="field-group"><span className="field-label" aria-hidden="true">Pitch <span className="muted xs">(ein, zwei Sätze für die Spieler)</span></span><MdEditor compact rows={4} label="Pitch" value={f.pitch} onChange={v => set({ pitch: v })} /></div>
            <div className="row">
              <div className="grow field-group"><span className="field-label" aria-hidden="true">Regelsystem</span><Select value={f.ruleset} aria-label="Regelsystem" onChange={e => set({ ruleset: e.target.value })}>{SYSTEMS.map(r => <option key={r.id} value={r.id} disabled={r.status !== 'active'}>{r.label}{r.status === 'planned' ? ' (geplant)' : ''}</option>)}</Select></div>
              <label style={{ width: 120 }}>Startstufe<input type="number" inputMode="numeric" name="start-level" autoComplete="off" className="num" min={1} max={20} value={f.startLevel} onChange={e => set({ startLevel: Number(e.target.value) })} /></label>
            </div>
            <div className="field-group"><span className="field-label" aria-hidden="true">Farbe</span><HuePicker hue={f.hue} onChange={hue => set({ hue })} /></div>
            <div className="field-group"><span className="field-label" aria-hidden="true">Titelbild</span><ImagePicker image={f.image} hue={f.hue} onChange={image => set({ image })} /></div>
          </div>
        )}
        {step === 2 && (
          <div className="form">
            <h3>Wer spielt mit?</h3>
            <p className="muted small" style={{ marginTop: -4 }}>Jede Kampagne hat ihre eigene Gruppe. Die Spieler bekommen eine Einladung und legen ihre Charaktere selbst an.</p>
            <label>Name der Gruppe <span className="muted xs">(optional)</span><input name="party-name" autoComplete="off" value={f.partyName} onChange={e => set({ partyName: e.target.value })} placeholder="z. B. Mittwochsrunde…" /></label>
            <div className="field-group" role="group" aria-labelledby="players-label">
              <span className="field-label" id="players-label">Spieler</span>
              {f.players.map((p, i) => (
                <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
                  <input className="grow" name={`player-${i}`} autoComplete="off" spellCheck={false} value={p} placeholder="z. B. Anna oder anna@example.ch…" aria-label={`Spieler ${i + 1}: Name oder E-Mail`} onChange={e => set({ players: f.players.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <button type="button" className="icon-btn" aria-label={`${p.trim() || `Spieler ${i + 1}`} entfernen`} onClick={() => set({ players: f.players.filter((_, j) => j !== i) })}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => set({ players: [...f.players, ''] })}><Plus size={14} /> Spieler</button>
          </div>
        )}
        {step === 3 && (
          <div className="form">
            <h3>Wie oft spielt ihr?</h3>
            <RhythmEditor value={{ type: f.seriesType as any, slots: f.slots }} onChange={v => set({ seriesType: v.type, slots: v.slots })} />
            {series && <div className="note">{seriesText(series)}</div>}
            <p className="muted small">Der Serientermin schlägt bei jeder neuen Session die nächsten Daten für die Terminumfrage vor.</p>
          </div>
        )}
        <div className="row step-foot">
          {step > 0 && <button type="button" className="btn ghost" disabled={busy} onClick={() => setStep(step - 1)}><ArrowLeft size={14} /> Zurück</button>}
          <span className="grow" />
          {!canNext && hints[step] && <span className="muted xs" id="next-hint">{hints[step]}</span>}
          {step < 3 ? <button type="button" className="btn primary" disabled={!canNext} aria-describedby={!canNext ? 'next-hint' : undefined} onClick={() => setStep(step + 1)}>Weiter <ArrowRight size={14} /></button>
            : <button type="button" className="btn primary" disabled={!f.name.trim() || !canNext || busy} aria-busy={busy || undefined} aria-describedby={!canNext ? 'next-hint' : undefined} onClick={create}><Check size={14} /> {busy ? 'Erstellt…' : 'Kampagne anlegen'}</button>}
        </div>
      </div>
    </div>
  );
}

export function NewWorld() {
  const { reloadMeta } = useApp();
  const nav = useNavigate();
  const [d, setD] = useState<WorldDraft>(emptyWorld('own'));
  const [busy, run] = useBusy();
  useUnsavedGuard(!busy && !!(d.name.trim() || d.description.trim() || d.image));
  const create = () => run(async () => {
    const w = await api('/api/worlds', { json: worldPayload(d) });
    reloadMeta();
    nav('/studio/write?world=' + encodeURIComponent(w.id));
  }, 'Welt konnte nicht angelegt werden');
  const missingName = !worldName(d).trim();
  return (
    <div className="page create single">
      <div className="page-head"><div><div className="muted small">Neu</div><h1>Welt anlegen</h1></div></div>
      <div className="panel step-panel">
        <div className="choice-grid two"><KindChoice kind={d.kind} onChange={k => setD({ ...emptyWorld(k), image: d.image })} /></div>
        <WorldForm value={d} onChange={setD} />
        <div className="row step-foot"><span className="grow" />{missingName && <span className="muted xs" id="world-hint">Gib der Welt einen Namen.</span>}<button type="button" className="btn primary" disabled={missingName || busy} aria-busy={busy || undefined} aria-describedby={missingName ? 'world-hint' : undefined} onClick={create}><Check size={14} /> {busy ? 'Erstellt…' : 'Welt anlegen'}</button></div>
      </div>
    </div>
  );
}
