import { useLayoutEffect, useRef, useState } from 'react';

import { PrintMark, PrintMarkFill, PrintMarkShape } from '@lorewyrm/design-system';
import type { PrintField, PrintPart } from '@lorewyrm/plugin-api';

import { boundNumber } from '../../character-sheet/bind-value';
import { shownItems } from '../../character-sheet/sheet-content';
import { fieldText, type PrintSheetContent } from './print-content';
import { shortenText } from './print-density';
import {
  PrintCenteredValue,
  PrintCheck,
  PrintChecks,
  PrintFieldLabel,
  PrintFieldMarks,
  PrintFieldRoot,
  PrintFieldsRoot,
  PrintFieldValue,
  PrintMarkLine,
  PrintSlot,
  PrintSlotLabel,
  PrintSlotMarks,
  PrintSlots,
  PrintSlotTotal,
} from './print-fields.styled';
import { naturalGrowth } from './print-fit';

type PrintFieldsProps = { part: PrintPart; content: PrintSheetContent };
type PrintFieldProps = { field: PrintField; content: PrintSheetContent; isPlaced: boolean };

const sizes = { small: 7, medium: 8.5, large: 13 };
const singleSize = 15;
const smallestSize = 5.5;
const characterWidth = 0.6;
const defaultWidth = 60;
const shorteningStep = 0.85;

function useTextThatFits<T extends Element>(text: string, isPlaced: boolean) {
  const ref = useRef<T>(null);
  const [longest, setLongest] = useState<number | null>(null);

  useLayoutEffect(() => {
    const length = longest ?? text.length;
    if (isPlaced && ref.current && length > 1 && naturalGrowth(ref.current) > 1) {
      setLongest(Math.floor(length * shorteningStep));
    }
  }, [isPlaced, longest, text]);

  return { ref, shown: longest === null ? text : shortenText(text, longest) };
}

function isCentered({ labelAt, marks, size }: PrintField): boolean {
  return labelAt !== undefined || size !== undefined || marks !== undefined;
}

export function fittingSize(text: string, size: number, width: number): number {
  return Math.max(smallestSize, Math.min(size, Math.floor((width / (text.length * characterWidth)) * 10) / 10));
}

function isInSlot(slot: string, content: PrintSheetContent): boolean {
  return shownItems(content).some((item) => item.isEquipped === true && item.slot === slot);
}

function filledMarks({ bind, entry, slot }: PrintField, content: PrintSheetContent): number {
  const { character, data } = content;
  if (slot) {
    return isInSlot(slot, content) ? 1 : 0;
  }
  if (entry) {
    return data.stats.entries?.some(({ id }) => id === entry) ? 1 : 0;
  }
  return boundNumber(bind, { character, stats: data.stats }) ?? 0;
}

function Marks({ count, filled }: { count: number; filled: number }) {
  return Array.from({ length: count }, (_, index) => (
    <PrintMark
      key={index}
      shape={PrintMarkShape.Diamond}
      fill={index < filled ? PrintMarkFill.Full : PrintMarkFill.Empty}
    />
  ));
}

function TextValue({ field, content, isPlaced }: PrintFieldProps) {
  const text = fieldText(field, content) ?? '';
  const width = field.width ?? defaultWidth;
  const { ref, shown } = useTextThatFits<HTMLSpanElement>(text, isPlaced);

  return (
    <PrintFieldValue
      ref={ref}
      $size={fittingSize(text, sizes[field.size ?? 'medium'], width)}
      $width={width}
      $isLine={field.size !== 'large' || field.labelAt === 'right'}
      $isCentered={isCentered(field)}
    >
      {shown}
    </PrintFieldValue>
  );
}

function FieldValue({ field, content, isPlaced }: PrintFieldProps) {
  if (field.marks) {
    const marks = <Marks count={field.marks} filled={filledMarks(field, content)} />;
    return field.label || !field.width ? (
      <PrintFieldMarks $isLarge={field.size === 'large'} data-marks={filledMarks(field, content)}>
        {marks}
      </PrintFieldMarks>
    ) : (
      <PrintMarkLine $width={field.width}>{marks}</PrintMarkLine>
    );
  }
  return <TextValue field={field} content={content} isPlaced={isPlaced} />;
}

type PrintFormProps = PrintFieldsProps & { height: number | null; isPlaced: boolean };

export function PrintFields({ part, content, height, isPlaced }: PrintFormProps) {
  const { localize } = content;

  return (
    <PrintFieldsRoot $height={height}>
      {part.fields?.map((field) => {
        const label = field.label && <PrintFieldLabel>{localize(field.label)}</PrintFieldLabel>;
        return (
          <PrintFieldRoot
            key={field.id}
            data-field={field.id}
            $x={field.x ?? 0}
            $y={field.y ?? 0}
            $width={field.width ?? defaultWidth}
            $labelAt={field.labelAt ?? 'below'}
            $isCentered={isCentered(field)}
          >
            <FieldValue field={field} content={content} isPlaced={isPlaced} />
            {label}
          </PrintFieldRoot>
        );
      })}
    </PrintFieldsRoot>
  );
}

export function PrintSingleField({ field, content, width, isPlaced }: PrintFieldProps & { width: number }) {
  const text = fieldText(field, content) ?? '';
  const { ref, shown } = useTextThatFits<HTMLDivElement>(field.marks ? '' : text, isPlaced);

  return (
    <PrintCenteredValue ref={ref} data-field={field.id} $size={fittingSize(text, singleSize, width)}>
      {field.marks ? <FieldValue field={field} content={content} isPlaced={isPlaced} /> : shown}
    </PrintCenteredValue>
  );
}

export function PrintCheckList({ part, content }: PrintFieldsProps) {
  return (
    <PrintChecks>
      {part.fields?.map((field) => (
        <PrintCheck key={field.id} data-field={field.id} data-marks={filledMarks(field, content)}>
          <Marks count={1} filled={filledMarks(field, content)} />
          {field.label && content.localize(field.label)}
        </PrintCheck>
      ))}
    </PrintChecks>
  );
}

export function PrintSlotTable({ part, content }: PrintFieldsProps) {
  const source = { character: content.character, stats: content.data.stats };
  const pool = part.pool && {
    max: boundNumber(part.pool.bind, source) ?? 0,
    position: boundNumber(part.pool.position, source),
  };

  return (
    <PrintSlots>
      {part.fields?.map((field, index) => {
        const total = (boundNumber(field.bind, source) ?? 0) + (pool?.position === index + 1 ? pool.max : 0);
        return (
          <PrintSlot key={field.id} data-field={field.id}>
            <PrintSlotLabel>{field.label && content.localize(field.label)}</PrintSlotLabel>
            <PrintSlotTotal>{total > 0 ? total : '\u00a0'}</PrintSlotTotal>
            <PrintSlotMarks>
              <Marks count={Math.max(field.marks ?? 0, total)} filled={0} />
            </PrintSlotMarks>
          </PrintSlot>
        );
      })}
    </PrintSlots>
  );
}
