import { css, styled } from 'next-yak';

import { Button, DropdownMenuItem } from '@lorewyrm/design-system';

const touchTarget = css`
  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const RollControl = styled(Button)`
  flex: 0 1 auto;
  height: auto;
  min-height: var(--control-height-sm);
  max-width: 100%;
  padding-block: var(--space-1);
  white-space: normal;
  text-align: left;
  ${touchTarget};
`;

export const TargetItem = styled(DropdownMenuItem)`
  ${touchTarget};
`;

export const RollSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  overflow-wrap: anywhere;

  &:not(:first-child) {
    margin-top: var(--space-4);
  }
`;

export const RollControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const ResultBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-3);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-md);
`;

export const ResultNode = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ResultHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-3);
  row-gap: var(--space-2);
`;

export const ResultName = styled.strong`
  color: var(--text);
  font-weight: var(--font-weight-semibold);
`;

export const ResultRoll = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
`;

export const ResultList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

// Why: deeper levels keep the line but indent no more, so that a phone still has room.
export const NestedResult = styled.li<{ $isIndented: boolean }>`
  min-width: 0;
  padding-left: ${({ $isIndented }) => ($isIndented ? 'var(--space-3)' : '0')};
  border-left: var(--border-width) solid var(--border-strong);
`;

export const RowChoices = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-1);
  max-width: var(--dialog-width-sm);

  & > button {
    justify-content: flex-start;
  }
`;

export const RowRange = styled.span`
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

export const DrawnMark = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-weight: var(--font-weight-bold);
  color: var(--accent-text);

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const LockedName = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);

  & svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    color: var(--muted);
  }
`;
