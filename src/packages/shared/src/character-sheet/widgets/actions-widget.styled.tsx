import { styled } from 'next-yak';

export const ActionsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const ActionSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ActionList = styled.ul`
  display: flex;
  flex-direction: column;
  max-width: 50rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const ActionRow = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3) 0;
  overflow-wrap: anywhere;

  & + & {
    border-top: var(--border-width) solid var(--divider);
  }
`;

export const ActionHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-4);
`;

export const ActionName = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-1) var(--space-2);
  min-width: 0;
  color: var(--text);
  font-weight: var(--font-weight-semibold);
`;

export const ActionRange = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
`;

export const ActionRollList = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  margin: 0;
  font-size: var(--font-size-sm);
`;

export const ActionRoll = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
  min-width: 0;

  & > dt {
    color: var(--muted);
  }

  & > dd {
    min-width: 0;
    margin: 0;
  }
`;

export const ActionProperties = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const ActionText = styled.p`
  max-width: 65ch;
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  line-height: 1.5;
`;
