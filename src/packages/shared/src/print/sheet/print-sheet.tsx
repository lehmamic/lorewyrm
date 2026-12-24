import { useLingui } from '@lingui/react/macro';
import { Fragment, useCallback, useState } from 'react';

import { PrintFrame, type PrintFrameShape, PrintPage } from '@lorewyrm/design-system';
import type { SheetPrint } from '@lorewyrm/plugin-api';

import { PrintReady } from '../print-document-context';
import { PrintCircumstances } from './print-circumstances';
import { isAbsentText, listItems, printedRolls, type PrintSheetContent } from './print-content';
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

  const isFitted = partsOf(print).every(
    ({ part, key }) => !listItems(part, content) || isAbsentText(part, content) || fits[key] !== undefined,
  );

  const fitPart = useCallback(
    (key: string, count: number) =>
      setFits((current) => (current[key] === undefined ? { ...current, [key]: count } : current)),
    [],
  );

  const rollsOfPages = print.pages.map(({ blocks }) =>
    printedRolls(
      blocks.flatMap(({ parts }) => parts),
      content,
    ),
  );
  const markedPage = rollsOfPages.findIndex((rolls) => rolls.some(({ circumstance }) => circumstance));

  return (
    <>
      {print.pages.map((page, pageIndex) => {
        const number = pageIndex + 1;
        return (
          <Fragment key={number}>
            <PrintPage label={t`Page ${number}`} width={page.width} height={page.height}>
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
                    return isAbsentText(part, content) ? null : (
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
            {pageIndex === markedPage && <PrintCircumstances rolls={rollsOfPages.flat()} />}
          </Fragment>
        );
      })}
      <PrintRest print={print} content={content} fits={fits} />
      {isFitted && <PrintReady title={content.name} />}
    </>
  );
}
