import { styled } from 'next-yak';

export const FieldCell = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;

  &[data-wide] {
    grid-column: 1 / -1;
  }
`;

export const FieldChange = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const FieldGroup = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const FieldGroupLabel = styled.legend`
  padding: 0 0 var(--space-2);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
`;
