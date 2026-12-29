import { styled } from 'next-yak';

export const ExtensionKindLabel = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  white-space: nowrap;

  & svg {
    width: var(--space-4);
    height: var(--space-4);
    flex: none;
  }
`;
