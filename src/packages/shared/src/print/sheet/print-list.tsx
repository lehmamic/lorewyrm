import { useLingui } from '@lingui/react/macro';
import { useLayoutEffect, useRef } from 'react';

import { PrintAction } from './print-action';
import type { PrintListItem } from './print-content';
import { fittingCount } from './print-fit';
import { PrintListItemRoot, PrintListMark, PrintListReference, PrintListRoot } from './print-list.styled';

type PrintListProps = {
  items: readonly PrintListItem[];
  columns?: number;
  fit: number | undefined;
  restPage: number;
  onFit: (count: number) => void;
};

export function PrintListText({ item }: { item: PrintListItem }) {
  const { t } = useLingui();

  if ('action' in item) {
    return <PrintAction item={item} />;
  }
  return (
    <>
      {item.text}
      {item.isEquipped && <PrintListMark> · {t`equipped`}</PrintListMark>}
    </>
  );
}

export function PrintList({ items, columns = 1, fit, restPage, onFit }: PrintListProps) {
  const { t } = useLingui();
  const list = useRef<HTMLUListElement>(null);
  const shown = items.slice(0, fit ?? items.length);

  useLayoutEffect(() => {
    if (fit === undefined && list.current) {
      onFit(fittingCount(list.current));
    }
  }, [fit, onFit]);

  return (
    <PrintListRoot ref={list} $columns={columns}>
      {shown.map((item) => (
        <PrintListItemRoot key={item.key}>
          <PrintListText item={item} />
        </PrintListItemRoot>
      ))}
      {shown.length < items.length && <PrintListReference>{t`Continued on page ${restPage}`}</PrintListReference>}
    </PrintListRoot>
  );
}
