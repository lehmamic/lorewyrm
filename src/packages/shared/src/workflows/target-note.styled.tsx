import { styled } from 'next-yak';

export const TargetText = styled.span`
  display: block;
`;

export const TargetLock = styled.span`
  display: flex;
  align-items: flex-start;
  gap: var(--space-1);
  color: var(--text-2);
  font-weight: var(--font-weight-medium);

  & > svg {
    flex: none;
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
    margin-top: var(--space-px);
  }
`;
