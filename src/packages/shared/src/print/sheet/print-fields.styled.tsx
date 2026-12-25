import { css, styled } from 'next-yak';

import { PrintSectionHeading } from '../print-section-heading.styled';

type Place = { $x: number; $y: number; $width: number };

export const PrintFieldsRoot = styled.div<{ $height: number | null }>`
  position: relative;
  flex: 1;

  ${({ $height }) =>
    $height !== null &&
    css`
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      height: calc(var(--print-unit-y) * ${({ $height: units }) => units});
    `}
`;

export const PrintFieldRoot = styled.div<Place & { $labelAt: 'above' | 'below' | 'right'; $isCentered: boolean }>`
  position: absolute;
  left: calc(var(--print-unit-x) * ${({ $x }) => $x});
  top: calc(var(--print-unit-y) * ${({ $y }) => $y});
  display: flex;
  flex-direction: column;
  width: calc(var(--print-unit-x) * ${({ $width }) => $width});

  ${({ $isCentered }) =>
    $isCentered &&
    css`
      align-items: center;
    `}

  ${({ $labelAt }) =>
    $labelAt === 'above' &&
    css`
      flex-direction: column-reverse;
      align-items: center;
    `}

  ${({ $labelAt }) =>
    $labelAt === 'right' &&
    css`
      width: auto;
      right: calc(var(--print-unit) * 4);
      flex-direction: row;
      align-items: center;
      gap: calc(var(--print-unit) * 8);
    `}
`;

export const PrintFieldValue = styled.span<{ $size: number; $width: number; $isLine: boolean; $isCentered: boolean }>`
  display: flex;
  flex: none;
  align-items: flex-end;
  width: calc(var(--print-unit-x) * ${({ $width }) => $width});
  height: calc(var(--print-unit) * 14);
  min-height: 1.35em;
  overflow: hidden;
  box-sizing: border-box;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * ${({ $size }) => $size}));
  font-weight: var(--font-weight-semibold);
  line-height: 1.1;
  overflow-wrap: anywhere;

  ${({ $isLine }) =>
    $isLine &&
    css`
      padding-bottom: calc(var(--print-unit) * 1.5);
      border-bottom: calc(var(--print-unit) * 0.5) solid var(--print-divider-strong);
    `}

  ${({ $isCentered }) =>
    $isCentered &&
    css`
      justify-content: center;
      text-align: center;
    `}

  &[data-natural] {
    height: auto;
  }
`;

export const PrintFieldLabel = styled.span`
  color: var(--print-ink);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 5.5));
  letter-spacing: 0;
  line-height: 1.2;
  text-transform: uppercase;
`;

export const PrintFieldMarks = styled.span<{ $isLarge: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: calc(var(--print-unit) * 14);
  gap: calc(var(--print-unit) * 2);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 11));

  ${({ $isLarge }) =>
    $isLarge &&
    css`
      font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 18));
    `}
`;

export const PrintMarkLine = styled.span<{ $width: number }>`
  display: flex;
  align-items: center;
  width: calc(var(--print-unit-x) * ${({ $width }) => $width});
  height: calc(var(--print-unit) * 18);
  border-bottom: calc(var(--print-unit) * 0.5) solid var(--print-divider-strong);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 11));
`;

export const PrintCenteredValue = styled.div<{ $size: number }>`
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 0;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * ${({ $size }) => $size}));
  font-weight: var(--font-weight-bold);
  overflow-wrap: anywhere;

  &[data-natural] {
    flex: none;
  }
`;

export const PrintPartLabel = styled(PrintSectionHeading)`
  flex: none;
  margin: calc(var(--print-unit) * 3) calc(var(--print-unit) * 5) 0;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 6));
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0;
  line-height: 1.2;
  text-transform: uppercase;
`;

export const PrintChecks = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  margin: 0 calc(var(--print-unit) * 5);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 7));
`;

export const PrintCheck = styled.span`
  display: inline-flex;
  align-items: center;
  gap: calc(var(--print-unit) * 1.5);
`;

export const PrintSlots = styled.div`
  display: grid;
  flex: 1;
  grid-auto-flow: column;
  grid-template-rows: repeat(3, 1fr);
  grid-auto-columns: 1fr;
  gap: 0 calc(var(--print-unit) * 6);
  padding: calc(var(--print-unit) * 2) calc(var(--print-unit) * 6);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 7));
`;

export const PrintSlot = styled.div`
  display: flex;
  align-items: center;
  gap: calc(var(--print-unit) * 3);
`;

export const PrintSlotLabel = styled.span`
  width: calc(var(--print-unit) * 26);
`;

export const PrintSlotTotal = styled.span`
  width: calc(var(--print-unit) * 12);
  border-bottom: calc(var(--print-unit) * 0.5) solid var(--print-divider-strong);
  font-weight: var(--font-weight-semibold);
  text-align: center;
`;

export const PrintSlotMarks = styled.span`
  display: inline-flex;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 8));
`;
