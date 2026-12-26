import { styled } from 'next-yak';

export const TextRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
  max-width: 75ch;
`;

export const TextHead = styled.div`
  display: flex;
  align-items: center;
  align-self: stretch;
  gap: var(--space-2);
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  overflow-wrap: anywhere;
`;

export const TextShown = styled.div`
  align-self: stretch;
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const PlainText = styled.p`
  margin: 0;
  white-space: pre-wrap;
`;

export const AddSlot = styled.span`
  display: inline-flex;
  max-width: calc(100% + var(--space-3));
  margin-inline-start: calc(-1 * var(--space-3));

  & > button {
    flex: 0 1 auto;
    height: auto;
    min-height: var(--control-height-md);
    padding-block: var(--space-1);
    line-height: var(--line-height-tight);
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: left;
  }

  @media (pointer: coarse) {
    & > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const TextForm = styled.form`
  display: flex;
  flex-direction: column;
  align-self: stretch;
  gap: var(--space-2);
  min-width: 0;

  @media (pointer: coarse) {
    & button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const TextActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
`;
