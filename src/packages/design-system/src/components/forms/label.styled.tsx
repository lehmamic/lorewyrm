import { styled } from 'next-yak';
import { Label } from 'radix-ui';

export const StyledLabel = styled(Label.Root)`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  line-height: var(--line-height-snug);
  cursor: default;
  user-select: none;

  &[data-disabled='true'] {
    opacity: 0.55;
  }
`;

export const RequiredMark = styled.span`
  color: var(--danger);
`;
