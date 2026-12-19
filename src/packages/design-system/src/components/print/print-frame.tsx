import { type ReactNode, useId } from 'react';

import { PrintFrameBody, PrintFrameLabel, PrintFrameOutline, PrintFrameRoot } from './print-frame.styled';
import { PrintFrameShape } from './print-frame-shape';

export type PrintFrameProps = {
  x: number;
  y: number;
  width: number;
  height: number;
  shape?: PrintFrameShape;
  label?: string;
  children: ReactNode;
};

export function PrintFrame({ x, y, width, height, shape = PrintFrameShape.Panel, label, children }: PrintFrameProps) {
  const labelId = useId();

  return (
    <PrintFrameRoot
      aria-labelledby={label ? labelId : undefined}
      $shape={shape}
      $x={x}
      $y={y}
      $width={width}
      $height={height}
    >
      {shape === PrintFrameShape.Shield && (
        <PrintFrameOutline viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d="M1 1H99V72L50 99L1 72Z" vectorEffect="non-scaling-stroke" />
        </PrintFrameOutline>
      )}
      {label && (
        <PrintFrameLabel id={labelId} $isRuled={shape === PrintFrameShape.Panel}>
          {label}
        </PrintFrameLabel>
      )}
      <PrintFrameBody>{children}</PrintFrameBody>
    </PrintFrameRoot>
  );
}
