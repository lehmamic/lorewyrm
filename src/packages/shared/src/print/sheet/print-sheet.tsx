import { useLingui } from '@lingui/react/macro';
import { useCallback, useState } from 'react';

import { PrintFrame, type PrintFrameShape, PrintPage } from '@lorewyrm/design-system';
import type { SheetPrint } from '@lorewyrm/plugin-api';

import { PrintReady } from '../print-document-context';
import { listItems, type PrintSheetContent } from './print-content';
import type { PrintFits } from './print-fit';
import { PrintPartView } from './print-part';
import { partKey, partsOf, PrintRest } from './print-rest';

type PrintSheetProps = {
  print: SheetPrint;
  content: PrintSheetContent;
};

export function PrintSheet({ print, content }: PrintSheetProps) {
  const { t } = useLingui();
  const [fits, setFits] = useState<PrintFits>({});
  const { localize } = content;
  const restPage = print.pages.length + 1;

  const isFitted = partsOf(print).every(({ part, key }) => !listItems(part, content) || fits[key] !== undefined);

  const fitPart = useCallback(
    (key: string, count: number) =>
      setFits((current) => (current[key] === undefined ? { ...current, [key]: count } : current)),
    [],
  );

  return (
    <>
      {print.pages.map((page, pageIndex) => {
        const number = pageIndex + 1;
        return (
          <PrintPage key={number} label={t`Page ${number}`} width={page.width} height={page.height}>
            {page.blocks.map((block) => (
              <PrintFrame
                key={block.id}
                x={block.x}
                y={block.y}
                width={block.width}
                height={block.height}
                shape={block.frame as PrintFrameShape | undefined}
                label={block.label && localize(block.label)}
              >
                {block.parts.map((part, index) => {
                  const key = partKey(block, index);
                  return (
                    <PrintPartView
                      key={key}
                      block={block}
                      part={part}
                      content={content}
                      fit={fits[key]}
                      restPage={restPage}
                      onFit={(count) => fitPart(key, count)}
                    />
                  );
                })}
              </PrintFrame>
            ))}
          </PrintPage>
        );
      })}
      <PrintRest print={print} content={content} fits={fits} />
      {isFitted && <PrintReady title={content.name} />}
    </>
  );
}
