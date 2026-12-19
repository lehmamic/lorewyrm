import { styled } from 'next-yak';

export const AgentItems = styled.ol`
  margin: 0;
  padding: 0;
  overflow: hidden;
  border-radius: calc(var(--radius-lg) - var(--border-width));
  list-style: none;

  & > li + li {
    border-top: var(--border-width) solid var(--border);
  }
`;

export const AgentItem = styled.li`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2);

  &[data-selected] {
    background: var(--accent-soft);
  }
`;

export const AgentSelect = styled.button`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  min-width: 0;
  min-height: var(--control-height-lg);
  padding: var(--space-1) var(--space-2);
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text);
  font: inherit;
  font-size: var(--font-size-sm);
  text-align: start;
  cursor: pointer;

  &:hover {
    background: var(--hover);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const AgentName = styled.span`
  font-weight: var(--font-weight-semibold);
`;

export const RowDetail = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-3-5) var(--space-4);

  & > [role='alert'],
  & > [role='status'],
  & > form {
    width: 100%;
  }
`;

export const ActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  max-width: 100%;
`;

export const InlineForm = styled.form`
  display: flex;
  align-items: flex-end;
  gap: var(--space-2);

  & > :first-child {
    flex: 1;
  }
`;

export const CommandText = styled.code`
  min-width: 0;
  padding: var(--space-1) var(--space-2);
  overflow-wrap: anywhere;
  border-radius: var(--radius-sm);
  background: var(--surface-3);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: var(--font-size-xs);
  user-select: all;
`;

export const JobOutput = styled.pre`
  align-self: stretch;
  max-height: calc(var(--popover-max-height) / 2);
  margin: 0;
  padding: var(--space-3);
  overflow: auto;
  border-radius: var(--radius-md);
  background: var(--bg);
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
`;

export const RowValue = styled.span`
  overflow-wrap: anywhere;
  color: var(--text-2);
  font-size: var(--font-size-sm);
`;
