import { styled } from 'next-yak';

import { MarkdownView } from '@lorewyrm/design-system';

export const AttributionFooter = styled.footer`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  max-width: var(--measure-prose);
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--border);
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: break-word;
`;

export const AttributionSource = styled.p`
  margin: 0;

  a {
    color: var(--accent-text);
    text-decoration: underline;
    text-underline-offset: var(--underline-offset);
  }

  a:hover {
    color: var(--accent-hover);
  }
`;

export const AttributionText = styled(MarkdownView)`
  && {
    color: inherit;
    font-size: inherit;
  }
`;
