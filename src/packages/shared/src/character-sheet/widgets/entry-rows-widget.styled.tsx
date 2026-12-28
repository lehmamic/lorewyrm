import { styled } from 'next-yak';

export const EntryRowsField = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;

  @media (pointer: coarse) {
    &:has(button) {
      gap: 0;
    }
  }

  &:not(:first-child) {
    margin-top: var(--space-3);

    @media (pointer: coarse) {
      margin-top: var(--space-5);
    }
  }
`;

export const EntryRowGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;

  @media (pointer: coarse) {
    &:has(button) {
      gap: 0;
    }
  }

  & + & {
    margin-top: var(--space-3);

    @media (pointer: coarse) {
      margin-top: var(--space-5);
    }
  }
`;

export const EntryRowList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;

  @media (pointer: coarse) {
    &:has(button) {
      gap: 0;
    }
  }
`;

export const EntryRowRoot = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--space-2);
  min-width: 0;
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;

export const EntryRowName = styled.span`
  display: inline-flex;
  align-items: center;

  @media (pointer: coarse) {
    &:has(> button) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const EntryRowText = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
