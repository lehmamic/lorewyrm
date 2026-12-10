import type { HTMLAttributes, Ref } from 'react';

import { Heading1, Heading2, Heading3, Heading4, Heading5, Heading6 } from './heading.styled';
import { HeadingSize } from './heading-size';

type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

const elements = [Heading1, Heading2, Heading3, Heading4, Heading5, Heading6];

const defaultSizes = [
  HeadingSize.ExtraLarge,
  HeadingSize.Large,
  HeadingSize.Medium,
  HeadingSize.Small,
  HeadingSize.Small,
  HeadingSize.Small,
];

export type HeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  level?: HeadingLevel;
  size?: HeadingSize;
  ref?: Ref<HTMLHeadingElement>;
};

export function Heading({ level = 2, size, ...props }: HeadingProps) {
  const Element = elements[level - 1];

  return <Element $size={size ?? defaultSizes[level - 1]} {...props} />;
}
