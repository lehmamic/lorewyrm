import { styled } from 'next-yak';

export const SectionArticle = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  max-width: var(--measure-prose);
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
