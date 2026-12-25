import { css, styled } from 'next-yak';

import { PrintFrameShape } from './print-frame-shape';

type FrameProps = { $shape: PrintFrameShape; $x: number; $y: number; $width: number; $height: number };

export const PrintFrameRoot = styled.section<FrameProps>`
  position: absolute;
  left: calc(var(--print-unit-x) * ${({ $x }) => $x});
  top: calc(var(--print-unit-y) * ${({ $y }) => $y});
  display: flex;
  flex-direction: column;
  width: calc(var(--print-unit-x) * ${({ $width }) => $width});
  height: calc(var(--print-unit-y) * ${({ $height }) => $height});
  overflow: hidden;

  ${({ $shape }) =>
    $shape !== PrintFrameShape.None &&
    $shape !== PrintFrameShape.Shield &&
    css`
      border: calc(var(--print-unit) * 1) solid var(--print-frame-border);
      border-radius: calc(var(--print-unit) * 4);
      background: var(--print-paper);
    `}

  ${({ $shape }) =>
    $shape === PrintFrameShape.Oval &&
    css`
      border-radius: 50%;
    `}
`;

export const PrintFrameOutline = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: var(--print-paper);
  stroke: var(--print-frame-border);
  stroke-width: calc(var(--print-unit) * 1);
`;

export const PrintFrameLabel = styled.h2<{ $isRuled: boolean }>`
  position: relative;
  flex: none;
  margin: 0 calc(var(--print-unit) * 4);
  padding: calc(var(--print-unit) * 3) 0 calc(var(--print-unit) * 2);
  background: var(--print-header-bg, transparent);
  color: var(--print-header-text, var(--print-ink));
  font-family: var(--print-heading-font);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 7));
  font-weight: var(--font-weight-bold);
  letter-spacing: 0;
  line-height: var(--line-height-tight);
  text-align: center;
  text-transform: uppercase;
  text-wrap: balance;
  overflow-wrap: break-word;

  ${({ $isRuled }) =>
    $isRuled &&
    css`
      border-bottom: calc(var(--print-unit) * 0.75) solid var(--print-title-line);
    `}
`;

export const PrintFrameBody = styled.div`
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
`;
