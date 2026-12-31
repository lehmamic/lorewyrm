import { styled } from 'next-yak';

export const ToggleRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);

  @media (pointer: coarse) {
    &:has(> span) > button {
      justify-content: center;
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const ToggleName = styled.span`
  min-width: 0;
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;
