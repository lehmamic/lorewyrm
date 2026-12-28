import { styled } from 'next-yak';

export const LootPopoverBody = styled.div`
  width: min(var(--dialog-width-sm), calc(var(--radix-popover-content-available-width) - 2 * var(--space-3)));
  max-width: 100%;
`;
