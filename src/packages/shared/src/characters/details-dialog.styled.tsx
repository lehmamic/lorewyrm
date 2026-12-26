import { styled } from 'next-yak';

export const DetailFieldset = styled.fieldset`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
  align-content: start;
  gap: var(--space-4);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  overflow-wrap: anywhere;

  @media (pointer: coarse) {
    & input,
    & button[role='combobox'] {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const WideField = styled.div`
  grid-column: 1 / -1;
  min-width: 0;
`;

export const DialogActions = styled.div`
  display: contents;

  @media (pointer: coarse) {
    & button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
