import type { ComponentProps } from 'react';

import { ContentAreaRoot } from './content-area.styled';
import { ContentWidth } from './content-width';

export type ContentAreaProps = ComponentProps<'div'> & {
  width?: ContentWidth;
};

export function ContentArea({ width = ContentWidth.Full, ...props }: ContentAreaProps) {
  return <ContentAreaRoot $width={width} data-width={width} {...props} />;
}
