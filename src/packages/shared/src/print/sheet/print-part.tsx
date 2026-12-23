import type { PrintBlock, PrintPart } from '@lorewyrm/plugin-api';

import { PrintAbility } from './print-ability';
import { PrintAttacks } from './print-attacks';
import { listItems, printedAttacks, printedSpells, type PrintSheetContent } from './print-content';
import { PrintCheckList, PrintFields, PrintSingleField, PrintSlotTable } from './print-fields';
import { PrintPartLabel } from './print-fields.styled';
import { PrintList } from './print-list';
import { PrintPartRoot } from './print-sheet.styled';
import { PrintSpells } from './print-spells';

type PrintPartProps = {
  block: PrintBlock;
  part: PrintPart;
  content: PrintSheetContent;
  fit: number | undefined;
  restPage: number;
  onFit: (count: number) => void;
};

const labelHeight = 18;
const oneLineLabelHeight = 15;
const borders = 2;
const singleMargin = 12;
const tableHeadHeight = 18;

function rowHeight({ height }: PrintBlock, rows: number): number {
  return Math.floor(((height - labelHeight - tableHeadHeight) / rows) * 100) / 100;
}

function PartBody({ block, part, content, ...fitting }: PrintPartProps) {
  const { localize } = content;
  const label = part.label ?? block.label;
  const name = label ? localize(label) : block.id;
  const items = listItems(part, content);

  if (items) {
    return <PrintList items={items} columns={part.columns} {...fitting} />;
  }
  switch (part.kind) {
    case 'fields': {
      const [first] = part.fields ?? [];
      const isSingle = part.fields?.length === 1 && first?.x === undefined;
      return isSingle ? (
        <PrintSingleField field={first!} content={content} width={block.width - singleMargin} />
      ) : (
        <PrintFields
          part={part}
          content={content}
          height={part.height ? null : block.height - borders - (block.label ? oneLineLabelHeight : 0)}
        />
      );
    }
    case 'ability':
      return <PrintAbility part={part} content={content} />;
    case 'checks':
      return <PrintCheckList part={part} content={content} />;
    case 'slots':
      return <PrintSlotTable part={part} content={content} />;
    case 'attacks': {
      const attacks = printedAttacks(content);
      const rows = part.rows ?? attacks.length;
      return (
        <PrintAttacks
          label={name}
          attacks={attacks.slice(0, rows)}
          rowCount={rows}
          rowHeight={rowHeight(block, Math.max(1, rows))}
        />
      );
    }
    case 'spells': {
      const spells = printedSpells(part, content);
      const rows = part.rows ?? spells.length;
      return (
        <PrintSpells
          label={name}
          spells={spells.slice(0, rows)}
          localize={localize}
          entryViews={content.pack.entryViews}
          rowCount={rows}
          rowHeight={rowHeight(block, Math.max(1, rows))}
        />
      );
    }
    default:
      return null;
  }
}

export function PrintPartView(props: PrintPartProps) {
  const { part, content } = props;

  return (
    <PrintPartRoot $height={part.height ? `0 0 calc(var(--print-unit) * ${part.height})` : '1'}>
      {part.label && <PrintPartLabel>{content.localize(part.label)}</PrintPartLabel>}
      <PartBody {...props} />
    </PrintPartRoot>
  );
}
