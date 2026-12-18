import { styled } from 'next-yak';

export const MemberListRoot = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const MemberRowRoot = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  min-width: 0;
  padding: var(--space-3) 0;

  & + & {
    border-top: var(--border-width) solid var(--border);
  }
`;

export const MemberIdentity = styled.div`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 4);
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
`;

export const MemberText = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
`;

export const MemberHeadline = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  min-width: 0;
`;

export const MemberName = styled.span`
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
`;

export const MemberDetail = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;

export const MemberControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;
