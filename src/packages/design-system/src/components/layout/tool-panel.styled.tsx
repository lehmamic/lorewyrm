import { styled } from 'next-yak';

export const ToolPanelRoot = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  outline: none;

  &[hidden] {
    display: none;
  }
`;

export const ToolPanelHeaderRoot = styled.header`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  min-height: var(--layout-context-bar-height);
  padding: 0 var(--space-2) 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--border);

  &[data-has-start] {
    padding-left: var(--space-2);
  }
`;

export const ToolPanelTitleRoot = styled.h2`
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--text);
  font-family: var(--font-heading);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ToolPanelBodyRoot = styled.div`
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: var(--space-4);
  overflow-y: auto;
  overscroll-behavior: contain;
`;
