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

  &[data-pinned] {
    position: sticky;
    bottom: 0;
    z-index: var(--z-raised);
    padding: var(--space-3) 0;
    border-top: var(--border-width) solid var(--border);
    background: var(--surface);
  }
`;
