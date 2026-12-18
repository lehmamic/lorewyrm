import { styled } from 'next-yak';

export const SceneLinkSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--border);
`;

export const SceneLinkList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SceneLinkItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    margin-right: var(--space-1);
    color: var(--muted);
    vertical-align: middle;
  }
`;

export const SceneLinkCondition = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
