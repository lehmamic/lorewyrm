import { styled } from 'next-yak';

export const LineUpRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: var(--dialog-width-lg);
  min-width: 0;

  &:focus-visible {
    border-radius: var(--radius-xs);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const LineUpSections = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const LineUpFooter = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
`;
