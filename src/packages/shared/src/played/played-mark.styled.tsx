import { styled } from 'next-yak';

export const PlayedMarkRoot = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  white-space: nowrap;

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
