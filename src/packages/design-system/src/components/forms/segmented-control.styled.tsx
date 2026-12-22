import { css, styled } from 'next-yak';
import { ToggleGroup } from 'radix-ui';

import { segmentedItem, segmentedItemSmall, segmentedRoot } from '../../styles/segmented';
import { ControlSize } from '../core/control-size';

export const SegmentedRoot = styled(ToggleGroup.Root)<{ $fullWidth?: boolean }>`
  ${segmentedRoot};

  ${({ $fullWidth }) =>
    $fullWidth &&
    css`
      display: flex;
      width: 100%;
    `}
`;

export const SegmentedItem = styled(ToggleGroup.Item)<{ $size: ControlSize }>`
  ${segmentedItem};

  ${({ $size }) => $size === ControlSize.Small && segmentedItemSmall}
`;
