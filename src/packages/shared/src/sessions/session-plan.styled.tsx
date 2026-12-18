import { styled } from 'next-yak';

export const PlanSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const PlanList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const OrderedPlanList = styled.ol`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const PlanRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-height-lg);
`;

export const PlanRowText = styled.div`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;

  & a {
    color: var(--accent-text);
  }
`;

export const PlanForm = styled.form`
  display: flex;
  align-items: center;
  gap: var(--space-2);
`;

export const PlanHint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;
