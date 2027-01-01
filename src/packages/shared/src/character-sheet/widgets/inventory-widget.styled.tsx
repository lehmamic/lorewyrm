import { styled } from 'next-yak';

export const ItemName = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const EquippedMark = styled.span`
  display: inline-flex;
  color: var(--text);

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const InventoryBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;

  @media (pointer: coarse) {
    & input[type='search'],
    & [data-adding] :is(button, input) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const GroupBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const Adding = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  max-width: 28rem;
`;

export const OwnItemForm = styled.form`
  display: flex;
  gap: var(--space-2);

  & > input {
    flex: 1;
    min-width: 0;
  }
`;

export const QuantityField = styled.div`
  display: inline-flex;
  max-width: calc(var(--space-12) * 2.75);

  @media (pointer: coarse) {
    max-width: calc(var(--space-12) * 3);
  }
`;

export const HeldEntryRow = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
`;
