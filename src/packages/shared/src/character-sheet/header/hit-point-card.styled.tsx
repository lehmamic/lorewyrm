import { css, styled } from 'next-yak';

import { Button } from '@lorewyrm/design-system';

export const CardRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3) var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
`;

export const CardHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-2);
  min-width: 0;
`;

export const CardSwitch = styled(Button)`
  && {
    max-width: 100%;
    height: auto;
    min-height: var(--control-height-sm);
    white-space: normal;

    @media (pointer: coarse) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const CardBody = styled.div<{ $heldHeight?: number }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  min-height: ${({ $heldHeight }) => ($heldHeight ? `${$heldHeight}px` : 'calc(var(--space-12) * 4.5)')};
`;

export const PointsLayout = styled.div`
  container-type: inline-size;
`;

export const Points = styled.div<{ $hasActions: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-2) var(--space-4);
  align-items: start;

  ${({ $hasActions }) =>
    $hasActions
      ? css`
          @container (min-width: 340px) {
            grid-template-columns: minmax(0, calc(var(--space-12) * 3)) minmax(0, 1fr);
            grid-template-rows: auto 1fr;
            grid-template-areas: 'actions totals' 'actions temporary';
          }
        `
      : css`
          grid-template-areas: 'totals';
        `}
`;

export const PointTotals = styled.dl`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-around;
  gap: var(--space-2) var(--space-3);
  margin: 0;

  @container (min-width: 340px) {
    grid-area: totals;
  }
`;

export const PointTotal = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);

  & > dt {
    color: var(--muted);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
  }
`;

export const PointValue = styled.dd<{ $isMain?: boolean }>`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--space-10);
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);

  ${({ $isMain }) =>
    $isMain &&
    css`
      font-size: var(--font-size-3xl);
    `}
`;

export const PointActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;

  @container (min-width: 340px) {
    grid-area: actions;
  }
`;

export const TemporaryAction = styled.div`
  display: flex;
  justify-content: center;

  @container (min-width: 340px) {
    grid-area: temporary;
  }
`;

export const HealTint = styled.span`
  display: contents;
  color: var(--success);
`;

export const DamageTint = styled.span`
  display: contents;
  color: var(--danger);
`;
