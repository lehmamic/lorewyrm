import { styled } from 'next-yak';

import { viewport } from '@lorewyrm/design-system';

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

export const LanguageSwitchRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const LanguageRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

// The accessible name of the option says it too.
export const MissingWord = styled.span`
  color: var(--muted);
  font-weight: var(--font-weight-regular);

  @media ${viewport.phone} {
    display: none;
  }
`;

export const LanguageTagText = styled.span`
  margin-left: var(--space-2);
  color: var(--muted);
  font-weight: var(--font-weight-regular);
  font-size: var(--font-size-xs);
`;
