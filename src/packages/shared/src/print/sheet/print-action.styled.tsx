import { styled } from 'next-yak';

export const PrintActionRoot = styled.div`
  padding-bottom: calc(var(--print-unit) * 3 * var(--print-density-spacing, 1));
`;

export const PrintActionHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  column-gap: calc(var(--print-unit) * 8);
`;

export const PrintActionName = styled.strong`
  font-weight: var(--font-weight-bold);
`;

export const PrintActionGroup = styled.span`
  margin-left: calc(var(--print-unit) * 4);
  color: var(--print-ink-muted);
  font-size: max(var(--print-font-size-min), 0.85em);
`;

export const PrintActionRolls = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: calc(var(--print-unit) * 8);
`;

export const PrintActionRoll = styled.span`
  display: inline-block;
`;

export const PrintActionTerm = styled.span`
  color: var(--print-ink-muted);
`;

export const PrintActionProperties = styled.div`
  color: var(--print-ink-muted);
  font-style: italic;
`;

export const PrintActionUses = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: calc(var(--print-unit) * 3);
`;

export const PrintActionBoxes = styled.span`
  display: inline-flex;
  gap: calc(var(--print-unit) * 1.5);
`;
