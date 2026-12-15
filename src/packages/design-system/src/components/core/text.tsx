import type { HTMLAttributes, Ref } from 'react';

import { TextDiv, TextParagraph, TextSpan } from './text.styled';
import { TextElement } from './text-element';
import { TextColor, TextSize, TextWeight } from './text-variant';

export type TextProps = HTMLAttributes<HTMLElement> & {
  as?: TextElement;
  size?: TextSize;
  color?: TextColor;
  weight?: TextWeight;
  truncate?: boolean;
  clamp?: number;
  numeric?: boolean;
  caption?: boolean;
  ref?: Ref<HTMLElement>;
};

export function Text({
  as = TextElement.Paragraph,
  size,
  color,
  weight,
  truncate,
  clamp,
  numeric,
  caption,
  ref,
  ...props
}: TextProps) {
  const styleProps = {
    $size: size,
    $color: color,
    $weight: weight,
    $truncate: truncate,
    $clamp: clamp,
    $numeric: numeric,
    $caption: caption,
  };

  if (as === TextElement.Span) {
    return <TextSpan ref={ref as Ref<HTMLSpanElement>} {...styleProps} {...props} />;
  }

  if (as === TextElement.Div) {
    return <TextDiv ref={ref as Ref<HTMLDivElement>} {...styleProps} {...props} />;
  }

  return <TextParagraph ref={ref as Ref<HTMLParagraphElement>} {...styleProps} {...props} />;
}
