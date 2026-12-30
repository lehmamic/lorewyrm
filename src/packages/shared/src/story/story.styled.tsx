import { styled } from 'next-yak';

import { quietLink } from '@lorewyrm/design-system';

export const StoryToolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-4);
  min-width: 0;
`;

export const StoryResults = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const StorySessions = styled.div`
  --measure-prose: 100%;

  display: flex;
  flex-direction: column;
  min-width: 0;
`;

export const StorySessionRoot = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  padding: var(--space-8) 0;
  overflow-wrap: anywhere;

  & + & {
    border-top: var(--border-width) solid var(--divider);
  }

  &:first-child {
    padding-top: 0;
  }
`;

export const StorySessionHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);

  & a {
    ${quietLink};
  }
`;

export const StoryLog = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const StoryEntryTitle = styled.span`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  min-width: 0;
`;

export const StoryAuthor = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-normal);
`;

export const StoryLoadMore = styled.div`
  display: flex;
  justify-content: center;
`;
