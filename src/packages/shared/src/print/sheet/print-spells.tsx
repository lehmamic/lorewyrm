import { useLingui } from '@lingui/react/macro';

import { PrintMark, PrintMarkFill, PrintMarkShape } from '@lorewyrm/design-system';

import type { ShownEntry } from '../../character-sheet/sheet-content';
import { readSpellData } from '../../compendium/parse-spell-data';
import { splitDescription } from '../../compendium/split-description';
import { useMeasures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { PrintTable } from './print-table';
import { PrintMarkedLetter } from './print-table.styled';

type PrintSpellsProps = {
  label: string;
  spells: readonly ShownEntry[];
  localize: Localize;
  rowHeight: number;
  rowCount?: number;
};

const beforeComma = (text: string | null | undefined) => text?.split(',')[0] ?? null;

function factsOf({ entry }: ShownEntry, localize: Localize) {
  const spell = readSpellData(entry?.data);
  const facts = entry?.description
    ? splitDescription(localize(entry.description), { dropTables: false }).facts.map(({ value }) => value)
    : [];
  const [castingTime = spell?.castingTime, range = spell?.range, , duration = spell?.duration] = facts;
  return { spell, castingTime: beforeComma(castingTime), range, duration };
}

export function PrintSpells({ label, spells, localize, ...size }: PrintSpellsProps) {
  const { t } = useLingui();
  const measures = useMeasures();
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
  const requirements = (spell: ReturnType<typeof readSpellData>) => (
    <>
      {marks(spell?.isConcentration, t`C`, t`Concentration`)}
      {marks(spell?.isRitual, t`R`, t`Ritual`)}
      {marks(spell?.hasMaterial, t`M`, t`Material component`)}
    </>
  );
  const columns = [
    { label: t`Level`, share: 7 },
    { label: t`Name`, share: 29 },
    { label: t`Casting time`, share: 12 },
    { label: t`Range`, share: 12 },
    { label: t`Concentration, ritual & material`, share: 19 },
    { label: t`Notes`, share: 21 },
  ];
  const rows = spells.map((shown) => {
    const { spell, castingTime, range, duration } = factsOf(shown, localize);
    return {
      key: shown.id,
      cells: [
        shown.level ?? spell?.level,
        shown.entry ? localize(shown.entry.name) : shown.id,
        castingTime,
        range && measures.text(range),
        requirements(spell),
        duration,
      ],
    };
  });
  const blanks = Array.from({ length: Math.max(0, (size.rowCount ?? 0) - rows.length) }, (_, index) => ({
    key: `blank-${index}`,
    cells: [null, null, null, null, requirements(null), null],
  }));

  return <PrintTable label={label} columns={columns} rows={[...rows, ...blanks]} rowHeight={size.rowHeight} />;
}
