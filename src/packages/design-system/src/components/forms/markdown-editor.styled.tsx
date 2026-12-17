import { styled } from 'next-yak';

export const MarkdownEditorRoot = styled.div<{ $minRows: number }>`
  width: 100%;
  min-width: 0;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font-size: var(--font-size-base);
  transition: var(--transition-colors);

  &:hover:not([data-disabled='true']) {
    border-color: var(--border-strong);
  }

  &:focus-within {
    border-color: var(--accent);
    box-shadow: var(--focus-halo);
  }

  &[data-invalid='true'] {
    border-color: var(--danger);
  }

  &[data-invalid='true']:focus-within {
    box-shadow: var(--focus-halo-danger);
  }

  &[data-disabled='true'] {
    opacity: 0.55;
    cursor: not-allowed;
  }

  & .cm-editor {
    max-height: 60vh;
    background: transparent;
    color: inherit;
  }

  & .cm-editor.cm-focused {
    outline: none;
  }

  & .cm-scroller {
    overflow: auto;
    font-family: var(--font-sans);
    line-height: var(--line-height-normal);
  }

  & .cm-content {
    min-height: calc(${({ $minRows }) => $minRows} * 1lh + var(--space-1-5) * 2);
    padding: var(--space-1-5) var(--space-2-5);
    caret-color: var(--accent);
  }

  & .cm-line {
    padding: 0;
  }

  & .cm-content ::selection {
    background: var(--accent-soft);
  }

  & .cm-placeholder {
    color: var(--muted);
  }

  & .md-heading {
    color: var(--text);
    font-weight: var(--font-weight-semibold);
  }

  & .md-strong {
    font-weight: var(--font-weight-semibold);
  }

  & .md-emphasis {
    font-style: italic;
  }

  & .md-strikethrough {
    text-decoration: line-through;
  }

  & .md-link {
    color: var(--accent-text);
  }

  & .md-code {
    font-family: var(--font-mono);
    font-size: 0.92em;
  }

  & .md-quote {
    color: var(--text-2);
  }

  & .md-mark {
    color: var(--muted);
  }
`;
