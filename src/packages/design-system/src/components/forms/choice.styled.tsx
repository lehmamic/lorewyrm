import { styled } from 'next-yak';

export const ChoiceRow = styled.label`
  display: inline-flex;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
  padding-block: var(--space-0-5);
  color: var(--text);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-snug);
  cursor: pointer;
  user-select: none;

  &:has(:disabled) {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const ChoiceText = styled.span`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  padding-top: var(--space-px);
`;

export const ChoiceDescription = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
