import { styled } from 'next-yak';

export const SelectedEntryRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--surface-2);
`;

export const SelectedEntryHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  overflow-wrap: anywhere;

  @media (pointer: coarse) {
    & > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const SelectedEntryImage = styled.img`
  align-self: flex-start;
  max-width: 100%;
  max-height: calc(var(--space-12) * 5);
  border-radius: var(--radius-md);
  object-fit: contain;
`;
