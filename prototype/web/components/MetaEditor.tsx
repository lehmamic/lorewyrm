import { useId, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { Check, ImagePlus, Trash2, X } from 'lucide-react';
import { api, confirmAction, cover, readImage, seriesText, SETTINGS_BY_SYSTEM, SYSTEMS, useApp, useBusy, useDialog, useUnsavedGuard } from '../lib';
import { fromSeries, RhythmEditor, toSeries } from '../pages/Create';
import { MdEditor } from './Editor';
import { Select } from './Select';

export const HUES = [220, 265, 300, 340, 20, 45, 150, 185];

export function HuePicker({ hue, onChange }: { hue: number; onChange: (h: number) => void }) {
  const cur = HUES.includes(hue) ? hue : HUES[0];
  // radio group: one tab stop, arrow keys move the choice
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = HUES[(HUES.indexOf(cur) + d + HUES.length) % HUES.length];
    onChange(next);
    (e.currentTarget.querySelector(`[data-hue="${next}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div className="hues" role="radiogroup" aria-label="Farbe" onKeyDown={key}>
      {HUES.map(h => <button key={h} type="button" role="radio" data-hue={h} tabIndex={h === cur ? 0 : -1} aria-checked={h === hue} aria-label={`Farbton ${h}`} className={'hue' + (h === hue ? ' on' : '')} style={cover(h)} onClick={() => onChange(h)} />)}
    </div>
  );
}

/** title image upload with preview; stored as a resized data URL in the prototype */
export function ImagePicker({ image, hue, onChange }: { image?: string; hue: number; onChange: (img: string | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, run] = useBusy();
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target, f = el.files?.[0];
    if (!f) return;
    await run(async () => onChange(await readImage(f)), 'Bild konnte nicht gelesen werden, bitte ein anderes JPG oder PNG wählen');
    el.value = '';
  };
  return (
    <div className="image-picker" role="group" aria-label="Titelbild" aria-busy={busy}>
      {/* the preview is a larger mouse target for the «Bild wählen» button next to it, which is the keyboard way */}
      <div className="image-preview cover" style={cover(hue, image)} onClick={() => !busy && input.current?.click()} aria-hidden="true">
        {!image && <span className="image-hint"><ImagePlus size={18} /> {busy ? 'Lädt…' : 'Titelbild hochladen (optional)'}</span>}
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn small" disabled={busy} onClick={() => input.current?.click()}><ImagePlus size={13} aria-hidden /> {busy ? 'Lädt…' : image ? 'Ersetzen' : 'Bild wählen'}</button>
        {image && <button type="button" className="btn small ghost" onClick={() => onChange(undefined)}><Trash2 size={13} aria-hidden /> Bild entfernen</button>}
        <span className="muted xs">Ohne Bild wird der Farbverlauf gezeigt.</span>
      </div>
      <input ref={input} type="file" name="cover-image" accept="image/*" hidden aria-label="Titelbild-Datei" onChange={pick} />
    </div>
  );
}

/** edit name, description, systems, colour and title image of a world or a campaign */
export function MetaEditor({ kind, item, onClose }: { kind: 'world' | 'campaign'; item: any; onClose: () => void }) {
  const ctx = useApp();
  const [f, setF] = useState({ name: item.name, text: kind === 'world' ? item.description ?? '' : item.pitch ?? '', hue: item.hue ?? 220, image: item.image as string | undefined, systems: (item.systems ?? ['D&D 2024']) as string[], ruleset: item.ruleset ?? 'D&D 2024', rhythm: fromSeries(item.series), worldId: (item.worldId ?? '') as string });
  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }));
  const initial = useRef(JSON.stringify(f));
  const dirty = JSON.stringify(f) !== initial.current;
  const [busy, run] = useBusy();
  useUnsavedGuard(dirty);
  const titleId = useId();
  const title = kind === 'world' ? 'Welt bearbeiten' : 'Kampagne bearbeiten';
  // backdrop, Escape and «Abbrechen» ask before throwing away changes
  const asking = useRef(false);
  async function requestClose() {
    if (asking.current || busy) return;
    if (dirty) {
      asking.current = true;
      const ok = await confirmAction({ title: 'Änderungen verwerfen?', text: 'Deine Änderungen an dieser ' + (kind === 'world' ? 'Welt' : 'Kampagne') + ' sind noch nicht gespeichert.', confirm: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true });
      asking.current = false;
      if (!ok) return;
    }
    onClose();
  }
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, () => { requestClose(); }, { trap: true });
  const save = () => run(async () => {
    const body = kind === 'world'
      ? { id: item.id, name: f.name, description: f.text, hue: f.hue, image: f.image ?? null }
      : { id: item.id, name: f.name, pitch: f.text, hue: f.hue, image: f.image ?? null, ruleset: f.ruleset, series: toSeries(f.rhythm) ?? null, worldId: f.worldId || null };
    await api(kind === 'world' ? '/api/worlds' : '/api/campaigns', { method: 'PUT', json: body });
    initial.current = JSON.stringify(f);
    ctx.bump(); ctx.toast({ text: `«${f.name}» gespeichert` }); onClose();
  }, 'Speichern fehlgeschlagen');
  const textLabel = kind === 'world' ? 'Beschreibung' : 'Pitch';
  return (
    <div className="modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) requestClose(); }}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="row"><h3 id={titleId} style={{ margin: 0 }}>{title}</h3><span className="grow" /><button type="button" className="icon-btn" aria-label="Schliessen" onClick={requestClose}><X size={16} aria-hidden /></button></div>
        <div className="form">
          <label>Name<input data-autofocus name="name" autoComplete="off" value={f.name} placeholder={kind === 'world' ? 'z. B. Die Mittlande…' : 'z. B. Der Fluch von Strahd…'} onChange={e => set({ name: e.target.value })} /></label>
          {/* composite widgets get a caption, not a wrapping <label> (a click on the caption would toggle the preview) */}
          <div className="field-group"><span className="field-label" aria-hidden="true">{textLabel}</span><MdEditor compact rows={5} label={textLabel} value={f.text} onChange={v => set({ text: v })} /></div>
          {/* review #115: a campaign may play without a world, and get one later */}
          {kind === 'campaign' && <label>Welt<Select value={f.worldId} onChange={e => set({ worldId: e.target.value })}>
            <option value="">Ohne Welt</option>
            {ctx.worlds.filter(w => w.myRole !== 'none' || w.id === item.worldId).map(w => <option key={w.id} value={w.id}>{w.name}{w.kind === 'published' ? ' (Setting)' : ''}</option>)}
          </Select></label>}
          {kind === 'campaign' && (
            <label>Regelsystem<Select value={f.ruleset} onChange={e => set({ ruleset: e.target.value })}>{SYSTEMS.map(s => <option key={s.id} value={s.id} disabled={s.status !== 'active'}>{s.label}{s.status === 'planned' ? ' (geplant)' : ''}</option>)}</Select></label>
          )}
          {kind === 'campaign' && <div className="form" style={{ gap: 8 }} role="group" aria-labelledby={titleId + 'r'}><span className="field-label" id={titleId + 'r'}>Spielrhythmus</span><RhythmEditor value={f.rhythm} onChange={rhythm => set({ rhythm })} />
            {toSeries(f.rhythm) && <div className="note">{seriesText(toSeries(f.rhythm)!)} · schlägt in der Sessionplanung die nächsten Termine vor</div>}</div>}
          <div className="field-group"><span className="field-label" aria-hidden="true">Farbe</span><HuePicker hue={f.hue} onChange={hue => set({ hue })} /></div>
          <div className="field-group"><span className="field-label" aria-hidden="true">Titelbild</span><ImagePicker image={f.image} hue={f.hue} onChange={image => set({ image })} /></div>
        </div>
        <div className="row step-foot"><span className="grow" /><button type="button" className="btn ghost" onClick={requestClose}>Abbrechen</button><button type="button" className="btn primary" disabled={!f.name.trim() || busy} aria-busy={busy} onClick={save}>{busy ? 'Speichert…' : <><Check size={14} aria-hidden /> Speichern</>}</button></div>
      </div>
    </div>
  );
}

/** system first, then an official setting of that system, or free text for one that is missing from the list */
export function SettingPicker({ system, setting, onChange }: { system: string; setting: string; onChange: (system: string, setting: string) => void }) {
  const list = SETTINGS_BY_SYSTEM[system] ?? [];
  const custom = !list.includes(setting);
  return (
    <div className="form" style={{ gap: 8 }}>
      <label>Regelsystem <span className="muted xs">(filtert die Settings)</span><Select value={system} onChange={e => onChange(e.target.value, SETTINGS_BY_SYSTEM[e.target.value]?.[0] ?? '')}>
        {SYSTEMS.map(s => <option key={s.id} value={s.id} disabled={s.status !== 'active'}>{s.label}{s.status === 'planned' ? ' (geplant)' : ''}</option>)}
      </Select></label>
      <label>Setting<Select value={custom ? '__custom' : setting} onChange={e => onChange(system, e.target.value === '__custom' ? '' : e.target.value)}>
        {list.map(s => <option key={s}>{s}</option>)}
        <option value="__custom">Anderes Setting…</option>
      </Select></label>
      {custom && <label>Name des Settings<input name="setting" autoComplete="off" value={setting} autoFocus onChange={e => onChange(system, e.target.value)} placeholder="z. B. Midgard…" /></label>}
    </div>
  );
}
