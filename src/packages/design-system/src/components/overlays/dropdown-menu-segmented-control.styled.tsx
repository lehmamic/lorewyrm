import { styled } from 'next-yak';
import { DropdownMenu } from 'radix-ui';

import { segmentedItem, segmentedItemSmall, segmentedRoot } from '../../styles/segmented';

export const MenuSegmentedRoot = styled(DropdownMenu.RadioGroup)`
  ${segmentedRoot};
  display: flex;
  margin: var(--space-1) var(--space-1-5);
`;

export const MenuSegmentedItem = styled(DropdownMenu.RadioItem)`
  ${segmentedItem};
  ${segmentedItemSmall};
  user-select: none;
`;
