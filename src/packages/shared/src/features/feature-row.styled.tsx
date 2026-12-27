import { styled } from 'next-yak';

export const FeatureList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const FeatureCard = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;

export const FeatureHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
`;

export const FeatureName = styled.span`
  display: inline-flex;
  align-items: center;
  font-weight: var(--font-weight-semibold);

  @media (pointer: coarse) {
    &:has(> button) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const OriginText = styled.span`
  flex-basis: 100%;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const UsesSlot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: calc(var(--space-12) * 7);
`;

export const PickBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const PickHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-width: 0;
`;

export const PickName = styled.span`
  color: var(--muted);
  font-weight: var(--font-weight-medium);
`;

export const PickList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0 0 0 var(--space-3);
  border-left: var(--border-width) solid var(--border-strong);
  list-style: none;

  @media (pointer: coarse) {
    & > li:has(> button) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const PickItem = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-2);
`;

export const PickText = styled.span`
  flex-basis: 100%;
  color: var(--muted);
`;

export const PickDetail = styled.div`
  flex-basis: 100%;
  color: var(--muted);
`;

export const PencilSlot = styled.span`
  display: inline-flex;
  flex: none;
  margin-left: auto;

  @media (pointer: coarse) {
    & > button {
      width: calc(var(--space-12) - var(--space-1));
      height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
