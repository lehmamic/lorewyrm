import { useLingui } from '@lingui/react/macro';

import { PrintMark, PrintMarkFill, PrintMarkShape } from '@lorewyrm/design-system';
import type { EntryViews } from '@lorewyrm/plugin-api';

import type { ShownEntry } from '../../character-sheet/sheet-content';
import { EntryType } from '../../compendium/entry-type';
import type { EntryViewValues } from '../../compendium/read-entry-view';
import { splitDescription } from '../../compendium/split-description';
import { useEntryView } from '../../compendium/use-entry-view';
import { useMeasures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { shortenText } from './print-density';
import { PrintTable, type PrintTableSize } from './print-table';
import { PrintMarkedLetter } from './print-table.styled';

type PrintSpellsProps = PrintTableSize & {
  label: string;
  spells: readonly ShownEntry[];
  localize: Localize;
  entryViews: EntryViews | undefined;
  noteOf: (spell: ShownEntry) => string | undefined;
};

const longestNote = 80;

const beforeComma = (text: string | null | undefined) => text?.split(',')[0] ?? null;

function factsOf({ entry }: ShownEntry, view: EntryViewValues | null, localize: Localize) {
  const own = (id: string) => view?.facts.find((fact) => fact.id === id)?.value;
  const facts = entry?.description
    ? splitDescription(localize(entry.description), { dropTables: false }).facts.map(({ value }) => value)
    : [];
  const [castingTime = own('castingTime'), range = own('range'), , duration = own('duration')] = facts;
  return { level: own('level'), castingTime: beforeComma(castingTime), range, duration };
}

export function PrintSpells({ label, spells, localize, entryViews, noteOf, ...size }: PrintSpellsProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const viewOf = useEntryView();
  const marks = (isFilled: boolean | undefined, letter: string, name: string) => (
    <PrintMarkedLetter key={name}>
      <PrintMark
        shape={PrintMarkShape.Diamond}
        fill={isFilled ? PrintMarkFill.Full : PrintMarkFill.Empty}
        label={isFilled ? name : undefined}
      />
      {letter}
    </PrintMarkedLetter>
  );
  const requirements = (view: EntryViewValues | null) => {
    const has = (id: string) => view?.badges.some((badge) => badge.id === id);
    return (
      <>
        {marks(has('concentration'), t`C`, t`Concentration`)}
        {marks(has('ritual'), t`R`, t`Ritual`)}
        {marks(has('material'), t`M`, t`Material component`)}
      </>
    );
  };
  const columns = [
    { label: t`Level`, share: 7 },
    { label: t`Name`, share: 29 },
    { label: t`Casting time`, share: 12 },
    { label: t`Range`, share: 12 },
    { label: t`Concentration, ritual & material`, share: 19 },
    { label: t`Notes`, share: 21 },
  ];
  const rows = spells.map((shown) => {
    const { entry } = shown;
    const view = viewOf(EntryType.Spell, entry && entryViews?.[entry.type], entry?.data);
    const { level, castingTime, range, duration } = factsOf(shown, view, localize);
    return {
      key: shown.id,
      cells: [
        shown.level ?? level,
        shown.entry ? localize(shown.entry.name) : shown.id,
        castingTime,
        range && measures.text(range),
        requirements(view),
        [duration, shortenText(noteOf(shown) ?? '', longestNote)].filter(Boolean).join(' · ') || null,
      ],
    };
  });
  const blankCells = [null, null, null, null, requirements(null), null];

  return <PrintTable label={label} columns={columns} rows={rows} blankCells={blankCells} {...size} />;
}
