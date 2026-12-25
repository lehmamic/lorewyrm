import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { type PaperFormat, PrintFrame, type PrintFrameShape, PrintPage } from '@lorewyrm/design-system';
import type { PrintBlock, SheetPrint } from '@lorewyrm/plugin-api';

import { PrintReady } from '../print-document-context';
import { PrintCircumstances } from './print-circumstances';
import { isAbsentText, printedRolls, type PrintSheetContent } from './print-content';
import { PrintPartView } from './print-part';
import { PrintEmptyBlock, PrintFooterRoot, PrintSheetRoot } from './print-sheet.styled';
import { partKey, usePrintFit } from './use-print-fit';

type PrintSheetProps = {
  print: SheetPrint;
  content: PrintSheetContent;
  format: PaperFormat;
  attribution?: ReactNode;
};

function hasEmptyRest({ parts }: PrintBlock, content: PrintSheetContent): boolean {
  const printed = parts.filter((part) => !isAbsentText(part, content));
  return printed.length < parts.length && printed.every(({ height }) => height);
}

export function PrintSheet({ print, content, format, attribution }: PrintSheetProps) {
  const { t } = useLingui();
  const { localize } = content;
  const { root, scales, marks, frameOf, basisOf, fitOf, setFit, isPlaced, isSettled } = usePrintFit({
    print,
    content,
    format,
  });

  const rollsOfPages = print.pages.map(({ blocks }) =>
    printedRolls(
      blocks.flatMap(({ parts }) => parts),
      content,
    ),
  );
  const markedPage = rollsOfPages.findIndex((rolls) => rolls.some(({ circumstance }) => circumstance));

  return (
    <PrintSheetRoot ref={root}>
      {print.pages.map((page, pageIndex) => {
        const number = pageIndex + 1;
        const isMarked = pageIndex === markedPage;
        const attributed = number === print.pages.length ? attribution : null;
        return (
          <PrintPage
            key={number}
            label={t`Page ${number}`}
            scale={scales[pageIndex]!}
            footer={
              (isMarked || attributed) && (
                <PrintFooterRoot data-footer={pageIndex}>
                  {isMarked && <PrintCircumstances rolls={rollsOfPages.flat()} shown={marks} />}
                  {attributed}
                </PrintFooterRoot>
              )
            }
          >
            {page.blocks.map((block) => (
              <PrintFrame
                key={block.id}
                {...frameOf(pageIndex, block)}
                shape={block.frame as PrintFrameShape | undefined}
                label={block.label && localize(block.label)}
              >
                {block.parts.map((part, index) => {
                  const key = partKey(block, index);
                  return isAbsentText(part, content) ? null : (
                    <PrintPartView
                      key={key}
                      partId={key}
                      block={block}
                      part={part}
                      content={content}
                      scale={scales[pageIndex]!}
                      basis={basisOf(key)}
                      fit={fitOf(key)}
                      isPlaced={isPlaced}
                      onFit={(fit) => setFit(key, fit)}
                    />
                  );
                })}
                {hasEmptyRest(block, content) && <PrintEmptyBlock data-empty-block={block.id} />}
              </PrintFrame>
            ))}
          </PrintPage>
        );
      })}
      {isSettled && <PrintReady title={content.name} />}
    </PrintSheetRoot>
  );
}
