import type { PrintScale } from '@lorewyrm/design-system';
import type { PrintBlock, PrintPart } from '@lorewyrm/plugin-api';

import { PrintAbility } from './print-ability';
import { PrintAttacks } from './print-attacks';
import { entryNote, listItems, printedAttacks, printedSpells, type PrintSheetContent } from './print-content';
import { longestText, printDensities } from './print-density';
import { PrintCheckList, PrintFields, PrintSingleField, PrintSlotTable } from './print-fields';
import { PrintPartLabel } from './print-fields.styled';
import type { PartFit } from './print-fit';
import { PrintList } from './print-list';
import { PrintPartRoot } from './print-sheet.styled';
import { PrintSpells } from './print-spells';

type PrintPartProps = {
  partId: string;
  block: PrintBlock;
  part: PrintPart;
  content: PrintSheetContent;
  scale: PrintScale;
  basis: number | undefined;
  fit: PartFit;
  isPlaced: boolean;
  onFit: (fit: PartFit) => void;
};

const oneLineLabelHeight = 15;
const borders = 2;
const singleMargin = 12;

function PartBody({ block, part, content, scale, fit, isPlaced, onFit }: PrintPartProps) {
  const { localize } = content;
  const label = part.label ?? block.label;
  const name = label ? localize(label) : block.id;
  const items = listItems(part, content);
  const fitting = { fit, isPlaced, onFit };

  if (items) {
    const density = printDensities[fit.kind === 'measuring' ? 0 : fit.density]!;
    const isShortened = part.kind === 'text' || part.kind === 'actions' || (part.kind === 'entries' && part.summaries);
    const longest = isShortened ? longestText(density, { width: block.width, columns: part.columns, scale }) : null;
    return <PrintList items={items} columns={part.columns} longest={longest} fitting={fitting} />;
  }
  switch (part.kind) {
    case 'fields': {
      const [first] = part.fields ?? [];
      const isSingle = part.fields?.length === 1 && first?.x === undefined;
      return isSingle ? (
        <PrintSingleField field={first!} content={content} width={block.width - singleMargin} isPlaced={isPlaced} />
      ) : (
        <PrintFields
          part={part}
          content={content}
          height={part.height ? null : block.height - borders - (block.label ? oneLineLabelHeight : 0)}
          isPlaced={isPlaced}
        />
      );
    }
    case 'ability':
      return <PrintAbility part={part} content={content} />;
    case 'checks':
      return <PrintCheckList part={part} content={content} />;
    case 'slots':
      return <PrintSlotTable part={part} content={content} />;
    case 'attacks':
      return <PrintAttacks label={name} attacks={printedAttacks(content)} rowCount={part.rows} fitting={fitting} />;
    case 'spells':
      return (
        <PrintSpells
          label={name}
          spells={printedSpells(part, content)}
          noteOf={(spell) => entryNote(spell, content)}
          localize={localize}
          entryViews={content.pack.entryViews}
          rowCount={part.rows}
          fitting={fitting}
        />
      );
    default:
      return null;
  }
}

export function PrintPartView(props: PrintPartProps) {
  const { partId, part, content, basis, fit } = props;
  const flex = part.height
    ? `0 0 calc(var(--print-unit-y) * ${part.height})`
    : basis === undefined
      ? '1'
      : `0 0 ${basis}px`;
  const { spacing, text } = printDensities[fit.kind === 'measuring' ? 0 : fit.density]!;

  return (
    <PrintPartRoot data-part={partId} $flex={flex} $spacing={spacing} $text={text}>
      {part.label && <PrintPartLabel>{content.localize(part.label)}</PrintPartLabel>}
      <PartBody {...props} />
    </PrintPartRoot>
  );
}
