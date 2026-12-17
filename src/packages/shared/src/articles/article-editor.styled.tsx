import { styled } from 'next-yak';

export const ArticleEditorForm = styled.form`
  min-width: 0;
`;

export const MetaFields = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
`;

export const EditorActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
