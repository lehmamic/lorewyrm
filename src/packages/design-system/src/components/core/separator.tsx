import { Separator as RadixSeparator } from 'radix-ui';
import type { ComponentProps } from 'react';

import { StyledSeparator } from './separator.styled';

export type SeparatorProps = ComponentProps<typeof RadixSeparator.Root>;

export function Separator({ decorative = true, orientation = 'horizontal', ...props }: SeparatorProps) {
  return <StyledSeparator decorative={decorative} orientation={orientation} {...props} />;
}
