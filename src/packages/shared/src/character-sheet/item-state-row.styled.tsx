import { styled } from 'next-yak';

export const ItemStateList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const ItemStateLine = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  padding-block: var(--space-2);
  border-bottom: var(--border-width) solid var(--divider);

  &:last-child {
    border-bottom: 0;
  }
`;

export const ItemStateName = styled.div`
  flex: 1 1 10rem;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
`;

export const ItemStateDetail = styled.div`
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
`;

export const ItemStateControl = styled.div`
  flex: none;
  max-width: 100%;
  margin-left: auto;
  overflow-wrap: anywhere;

  &:empty {
    display: none;
  }

  @media (pointer: coarse) {
    & label {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
      padding-inline-start: var(--space-1);
    }
  }
`;

export const ItemStateMark = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--text);
  font-size: var(--font-size-sm);

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const ItemStateReason = styled.p`
  display: flex;
  flex-basis: 100%;
  align-items: flex-start;
  gap: var(--space-1);
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;

  &[data-warning] {
    color: var(--warning);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;
