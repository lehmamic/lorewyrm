import { styled } from 'next-yak';

export const GraphRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const GraphFooter = styled.div`
  display: flex;
  align-items: center;
  min-height: var(--control-height-lg);
`;

export const TransitionPanel = styled.div`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;

  & input {
    flex: 1;
    min-width: calc(var(--space-16) * 3);
  }
`;

export const TransitionName = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
`;
