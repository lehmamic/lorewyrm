import { styled } from 'next-yak';

export const ArticleAsideSection = styled.div`
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--border);
`;

export const ArticleHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-5);
`;

export const CategoryLine = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--muted);
  font-size: var(--font-size-sm);

  & svg {
    width: var(--space-4);
    height: var(--space-4);
  }
`;

export const ArticleSummary = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-md);
`;

export const ArticleActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
`;

export const MetaValue = styled.span`
  color: var(--muted);
`;

export const PeekArticle = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const LanguageHint = styled.p`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);

  & svg {
    flex: none;
    width: var(--space-4);
    height: var(--space-4);
  }
`;
