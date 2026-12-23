import { useLingui } from '@lingui/react/macro';

import type { PrintBlock, PrintPart, SheetPrint } from '@lorewyrm/plugin-api';

import { PrintAttacks } from './print-attacks';
import { listItems, printedAttacks, printedSpells, type PrintSheetContent } from './print-content';
import type { PrintFits } from './print-fit';
import { PrintListText } from './print-list';
import { PrintRest as PrintRestRoot, PrintRestBlock, PrintRestList, PrintRestTitle } from './print-sheet.styled';
import { PrintSpells } from './print-spells';

type RestPart = { block: PrintBlock; part: PrintPart; key: string };

const rowHeight = 18;

export function partKey(block: PrintBlock, index: number): string {
  return `${block.id}-${index}`;
}

export function partsOf(print: SheetPrint): RestPart[] {
  return print.pages.flatMap(({ blocks }) =>
    blocks.flatMap((block) => block.parts.map((part, index) => ({ block, part, key: partKey(block, index) }))),
  );
}

function restOf({ part, key }: RestPart, content: PrintSheetContent, fits: PrintFits, label: string) {
  const items = listItems(part, content);
  const rows = part.rows ?? Number.POSITIVE_INFINITY;

  if (items) {
    const rest = items.slice(fits[key] ?? items.length);
    return rest.length === 0 ? null : (
      <PrintRestList>
        {rest.map((item) => (
          <li key={item.key}>
            <PrintListText item={item} />
          </li>
        ))}
      </PrintRestList>
    );
  }
  if (part.kind === 'attacks') {
    const rest = printedAttacks(content).slice(rows);
    return rest.length === 0 ? null : <PrintAttacks label={label} attacks={rest} rowHeight={rowHeight} />;
  }
  if (part.kind === 'spells') {
    const rest = printedSpells(part, content).slice(rows);
    return rest.length === 0 ? null : (
      <PrintSpells
        label={label}
        spells={rest}
        localize={content.localize}
        entryViews={content.pack.entryViews}
        rowHeight={rowHeight}
      />
    );
  }
  return null;
}

type PrintRestProps = { print: SheetPrint; content: PrintSheetContent; fits: PrintFits };

export function PrintRest({ print, content, fits }: PrintRestProps) {
  const { t } = useLingui();
  const rests = partsOf(print).flatMap((entry) => {
    const label = entry.part.label ?? entry.block.label;
    const title = label ? content.localize(label) : entry.block.id;
    const rest = restOf(entry, content, fits, title);
    return rest ? [{ key: entry.key, title, rest }] : [];
  });

  if (rests.length === 0) {
    return null;
  }
  return (
    <PrintRestRoot aria-label={t`Continuation`}>
      {rests.map(({ key, title, rest }) => (
        <PrintRestBlock key={key}>
          <PrintRestTitle>{title}</PrintRestTitle>
          {rest}
        </PrintRestBlock>
      ))}
    </PrintRestRoot>
  );
}
