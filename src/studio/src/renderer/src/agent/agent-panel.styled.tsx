import { styled } from 'next-yak';

import { TabsContent, TabsList } from '@lorewyrm/design-system';

export const PanelHeader = styled.header`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  height: var(--layout-context-bar-height);
  padding: 0 var(--space-2) 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--border);
`;

export const PanelTitle = styled.h2`
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
`;

export const PanelAgent = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--font-size-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ContextRow = styled.div`
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-2) var(--space-4);
  border-bottom: var(--border-width) solid var(--border);
  background: var(--surface-2);
`;

export const ContextText = styled.span`
  flex: 1 1 var(--space-16);
  min-width: 0;
  overflow: hidden;
  color: var(--text-2);
  font-size: var(--font-size-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const PanelNotice = styled.div`
  flex: none;
  padding: var(--space-3) var(--space-4);
`;

export const PanelEmpty = styled.div`
  display: grid;
  flex: 1;
  place-items: center;
  min-height: 0;
  overflow-y: auto;
  padding: var(--space-4);
`;

export const SessionTabs = styled(TabsList)`
  flex: none;
  max-width: 100%;
  overflow-x: auto;
  margin: var(--space-2) var(--space-4) 0;
  scrollbar-width: none;
`;

export const SessionContent = styled(TabsContent)`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  margin-top: var(--space-2);

  &[data-state='inactive'] {
    display: none;
  }
`;

export const SessionBar = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-2) var(--space-4);
  border-top: var(--border-width) solid var(--border);
`;

export const SessionHint = styled.p`
  flex: 1;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const JobRoot = styled.section`
  display: flex;
  flex: none;
  flex-direction: column;
  max-height: 60%;
  border-bottom: var(--border-width) solid var(--border);
`;

export const JobHeader = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
`;

export const JobTitle = styled.h3`
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const JobBody = styled.div`
  min-height: 0;
  overflow-y: auto;
  padding: 0 var(--space-4) var(--space-4);
`;

export const PanelTabsRoot = styled.div`
  display: contents;

  & > [data-orientation] {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
`;
