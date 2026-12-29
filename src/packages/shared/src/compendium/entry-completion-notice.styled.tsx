import { styled } from 'next-yak';

import { MarkdownView } from '@lorewyrm/design-system';

export const CompletionNotice = styled.aside`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: break-word;

  p {
    margin: 0;
  }

  a {
    color: var(--accent-text);
    text-decoration: underline;
    text-underline-offset: var(--underline-offset);
  }

  a:hover {
    color: var(--accent-hover);
  }
`;

export const CompletionAttribution = styled(MarkdownView)`
  && {
    color: inherit;
    font-size: inherit;
  }
`;
