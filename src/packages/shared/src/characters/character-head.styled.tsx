import { styled } from 'next-yak';

import { IconButton } from '@lorewyrm/design-system';

export const HeadAvatarRoot = styled.div`
  position: relative;
  display: flex;
`;

export const HeadAvatarEdit = styled(IconButton)`
  && {
    position: absolute;
    right: calc(var(--space-3) * -1);
    bottom: calc(var(--space-3) * -1);
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-full);
    background: var(--surface);
    color: var(--text);
  }

  &&:hover {
    background: var(--surface-3);
  }
`;

export const HeadNameBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--space-2) var(--space-4);
  min-width: 0;

  & > h1 {
    flex: 1 1 calc(var(--space-12) * 4);
    min-width: 0;
    max-width: max-content;
    text-wrap: wrap;
    overflow-wrap: anywhere;
  }
`;

export const HeadActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;
