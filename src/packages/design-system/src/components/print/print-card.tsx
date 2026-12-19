import { type ReactNode, type Ref, useId } from 'react';

import {
  PrintCardBody,
  PrintCardGrid as PrintCardGridRoot,
  PrintCardHeader,
  PrintCardNote,
  PrintCardRoot,
  PrintCardTitle,
  PrintCardTitleRow,
} from './print-card.styled';
import { PrintCardSize } from './print-card-size';

export type PrintCardProps = {
  title: string;
  size?: PrintCardSize;
  subtitle?: ReactNode;
  counter?: string;
  facts?: ReactNode;
  footer?: ReactNode;
  bodyRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
};

export type PrintCardGridProps = {
  size?: PrintCardSize;
  children: ReactNode;
};

export function PrintCard({
  title,
  size = PrintCardSize.Small,
  subtitle,
  counter,
  facts,
  footer,
  bodyRef,
  children,
}: PrintCardProps) {
  const titleId = useId();

  return (
    <PrintCardRoot aria-labelledby={titleId} $size={size}>
      <PrintCardHeader>
        <PrintCardTitleRow>
          <PrintCardTitle id={titleId}>{title}</PrintCardTitle>
          {counter && <PrintCardNote>{counter}</PrintCardNote>}
        </PrintCardTitleRow>
        {subtitle && <PrintCardNote>{subtitle}</PrintCardNote>}
      </PrintCardHeader>
      {facts}
      <PrintCardBody ref={bodyRef} $size={size}>
        {children}
      </PrintCardBody>
      {footer && <PrintCardNote>{footer}</PrintCardNote>}
    </PrintCardRoot>
  );
}

export function PrintCardGrid({ size = PrintCardSize.Small, children }: PrintCardGridProps) {
  return <PrintCardGridRoot $size={size}>{children}</PrintCardGridRoot>;
}
