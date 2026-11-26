// Mausritter stat blocks: the creature format of the rulebook (p. 22–24): HP, STR, DEX, WIL, armour, attacks, critical damage, wants.
import { Check, Pencil, Trash2 } from 'lucide-react';
import { MdEditor } from '../../components/Editor';
import { Ref, Rich, md } from '../../components/Rich';

export const EMPTY_MR_SB = { system: 'Mausritter', hp: 3, str: 9, dex: 9, wil: 9, armour: 0, attacks: 'W6 Schwert', crit: '', wants: '', traits: '', variants: '', warband: false, first: false };
/** a compendium creature (its meta) as an editable stat block */
export const mausSbFromMeta = (m: any, from?: string) => ({
  ...EMPTY_MR_SB, hp: m.hp, str: m.str, dex: m.dex, wil: m.wil, armour: m.armour, warband: !!m.warband, first: !!m.first, crit: m.crit ?? '',
  attacks: (m.attacks ?? []).map((a: any) => (a.die ? `W${a.die} ${a.name}` : a.name)).join(', '), from,
});

export function MausStatBlockForm({ id, e, sb, name, put, editing, setEditing, onDelete }: {
  id: string; e: any; sb: any; name: string; put: (p: { name?: string; sb?: any; body?: string }) => void; editing: boolean; setEditing: (b: boolean) => void; onDelete: () => void;
}) {
  const set = (k: string, v: any) => put({ sb: { ...sb, [k]: v } });
  const num = (k: string, label: string) => <label key={k}>{label}<input type="number" inputMode="numeric" name={'mr-' + k} autoComplete="off" className="num" min={0} value={sb[k] ?? 0} onChange={x => set(k, Number(x.target.value))} /></label>;
  const text = (k: string, label: string, ph = '') => <label key={k}>{label}<input name={'mr-' + k} autoComplete="off" value={sb[k] ?? ''} placeholder={ph} onChange={x => set(k, x.target.value)} /></label>;
  const badge = <span className="badge">Mausritter · {sb.hp} TP · STÄ {sb.str}{sb.armour ? ` · Rüstung ${sb.armour}` : ''}</span>;
  if (!editing) return (
    <div className="sb-read">
      <div className="row">{badge}<span className="grow" />
        <button type="button" className="btn small primary" onClick={() => setEditing(true)}><Pencil size={13} aria-hidden="true" /> Bearbeiten</button>
        <button type="button" className="icon-btn" aria-label={`Werteblock ${name} löschen`} onClick={onDelete}><Trash2 size={15} aria-hidden="true" /></button></div>
      {sb.from && <div className="muted small">Variante von <Ref id={sb.from} /></div>}
      <Rich html={e.html?.de} selfId={id} className="statblock" />
      {e.md?.de && <><div className="section-title">Notizen der Spielleitung</div><Rich html={md(e.md.de)} selfId={id} /></>}
    </div>
  );
  return (
    <div className="sb-edit">
      <div className="row">
        <input className="title-input" name="name" autoComplete="off" value={name} aria-label="Name" onChange={x => put({ name: x.target.value })} />
        <span className="grow" />{badge}
        <button type="button" className="btn small" onClick={() => setEditing(false)}><Check size={13} aria-hidden="true" /> Fertig</button>
        <button type="button" className="icon-btn" aria-label={`Werteblock ${name} löschen`} onClick={onDelete}><Trash2 size={15} aria-hidden="true" /></button>
      </div>
      {sb.from && <div className="muted small">Kopiert von <Ref id={sb.from} /></div>}
      <div className="sb-grid">
        <div className="form sb-form">
          <div className="sb-row">{num('hp', 'TP')}{num('str', 'STÄ')}{num('dex', 'GES')}{num('wil', 'WIL')}{num('armour', 'Rüstung')}</div>
          <div className="sb-row">{text('attacks', 'Angriffe', 'z. B. W10 Speer, W6 Zunge…')}</div>
          <span className="muted xs" style={{ marginTop: -6 }}>Angriffe treffen immer: Würfel, Name, mehrere mit Komma. «(GES-Schaden)» oder «(WIL-Schaden)» für Angriffe auf andere Attribute.</span>
          <div className="sb-row">{text('crit', 'Kritischer Schaden', 'ersetzt den normalen, z. B. einspinnen und forttragen…')}</div>
          <div className="sb-row">{text('wants', 'Will', 'z. B. Käse, Ruhe, das Nest verteidigen…')}</div>
          <div className="sb-row">
            <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={!!sb.warband} onChange={x => set('warband', x.target.checked)} /> Kriegsbundgröße</label>
            <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={!!sb.first} onChange={x => set('first', x.target.checked)} /> Handelt immer zuerst</label>
          </div>
          {/* captions, not <label>: MdEditor is a composite widget and names its textarea through its label prop */}
          <div className="field-group"><span aria-hidden="true">Besonderheiten <span className="muted xs">Markdown</span></span>
            <MdEditor compact rows={3} label="Besonderheiten" value={sb.traits ?? ''} placeholder="z. B. fliegt mit 3× normaler Geschwindigkeit · kennt 2 Zauber…" onChange={v => set('traits', v)} /></div>
          <div className="field-group"><span aria-hidden="true">Varianten (W6) <span className="muted xs">Markdown, nummerierte Liste</span></span>
            <MdEditor compact rows={4} label="Varianten (W6)" value={sb.variants ?? ''} placeholder={'z. B. 1. Tottratzen – bauen raffinierte Fallen\n2. …'} onChange={v => set('variants', v)} /></div>
          <div className="field-group"><span aria-hidden="true">Notizen der Spielleitung <span className="muted xs">Markdown</span></span>
            <MdEditor compact rows={3} label="Notizen der Spielleitung" value={e.md?.de ?? ''} placeholder="Taktik, Herkunft, wo sie vorkommt…" onChange={v => put({ body: v })} /></div>
        </div>
        <div className="sb-preview"><Rich html={e.html?.de} selfId={id} className="statblock" /></div>
      </div>
    </div>
  );
}
