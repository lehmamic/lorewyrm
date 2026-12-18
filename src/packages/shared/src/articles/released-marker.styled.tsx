import { styled } from 'next-yak';

export const TreeMarkers = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
`;

export const ReleasedIcon = styled.span`
  display: inline-flex;
  color: var(--muted);

  & svg {
    width: var(--space-3-5);
    height: var(--space-3-5);
  }
`;
