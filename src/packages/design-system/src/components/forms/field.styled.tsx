import { styled } from 'next-yak';

export const FieldRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  min-width: 0;
`;

export const FieldDescription = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-snug);
`;

export const FieldError = styled.p`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  margin: 0;
  color: var(--danger);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-snug);

  &:empty {
    margin-top: calc(var(--space-1-5) * -1);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;
