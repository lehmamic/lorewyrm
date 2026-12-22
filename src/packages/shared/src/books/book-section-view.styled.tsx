import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const SectionLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, var(--measure-prose));
  gap: var(--space-8);

  @container ${mainArea.large} {
    grid-template-columns: minmax(0, var(--measure-prose)) minmax(0, var(--layout-document-aside-width));
  }
`;

export const SectionText = styled.div`
  min-width: 0;

  & :where(h1, h2, h3, h4, h5, h6) {
    scroll-margin-top: calc(var(--layout-shell-top-height) + var(--space-4));
  }

  & :where(h1, h2, h3, h4, h5, h6):focus {
    outline: none;
  }
`;

export const SectionArticle = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const SectionHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);

  & h1:focus {
    outline: none;
  }
`;

export const SectionMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const SectionNavigation = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--border);

  & > * {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  & > :last-child:not(:first-child) {
    margin-left: auto;
  }
`;
