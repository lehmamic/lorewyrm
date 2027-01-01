import { useLingui } from '@lingui/react/macro';
import { useRef } from 'react';

import { PrintAction } from './print-action';
import type { PrintListItem } from './print-content';
import { shortenText } from './print-density';
import { measureItems } from './print-fit';
import { PrintListItemRoot, PrintListMark, PrintListRoot } from './print-list.styled';
import { PrintNote } from './print-note';
import { type PartFitting, useFitStep } from './use-print-fit';

type PrintListProps = {
  items: readonly PrintListItem[];
  columns?: number;
  longest: number | null;
  fitting: PartFitting;
};

export function PrintListText({ item, longest = null }: { item: PrintListItem; longest?: number | null }) {
  const { t } = useLingui();

  if ('action' in item) {
    return <PrintAction item={item} longest={longest} />;
  }
  return (
    <>
      {longest === null || item.isName ? item.text : shortenText(item.text, longest)}
      {item.detail && (
        <PrintListMark>
          : {longest === null ? item.detail : shortenText(item.detail, longest - item.text.length - ': '.length)}
        </PrintListMark>
      )}
      {item.note && <PrintListMark> · {longest === null ? item.note : shortenText(item.note, longest)}</PrintListMark>}
      {item.isEquipped && <PrintListMark> · {t`equipped`}</PrintListMark>}
      {item.marks?.map((mark) => (
        <PrintListMark key={mark}> · {mark}</PrintListMark>
      ))}
    </>
  );
}

export function PrintList({ items, columns = 1, longest, fitting }: PrintListProps) {
  const list = useRef<HTMLUListElement>(null);
  const { fit } = fitting;
  const shown = items.slice(0, (fit.kind === 'measuring' ? null : fit.shown) ?? items.length);
  const hidden = items.length - shown.length;

  useFitStep(list, { ...fitting, total: items.length, measure: measureItems });

  return (
    <PrintListRoot ref={list} data-fit="list" $columns={columns}>
      {shown.map((item) => (
        <PrintListItemRoot key={item.key}>
          <PrintListText item={item} longest={longest} />
        </PrintListItemRoot>
      ))}
      {hidden > 0 && (
        <PrintListItemRoot>
          <PrintNote count={hidden} />
        </PrintListItemRoot>
      )}
    </PrintListRoot>
  );
}
