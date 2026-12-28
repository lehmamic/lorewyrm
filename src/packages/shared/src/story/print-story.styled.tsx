import { styled } from 'next-yak';

export const PrintStoryRoot = styled.div`
  --font-size-xl: var(--print-font-size-lg);
  --font-size-lg: var(--print-font-size-lg);
  --font-size-md: var(--print-font-size-lg);
  --font-size-base: var(--print-font-size-lg);
  --font-size-sm: var(--print-font-size-lg);
  --line-height-relaxed: var(--line-height-normal);
  --measure-prose: none;

  width: var(--print-area-width);
  background: var(--print-paper);
  font-size: var(--print-font-size-lg);
  line-height: var(--line-height-normal);
  overflow-wrap: anywhere;

  & :where(h2, h3, h4, h5, h6) {
    margin: 0;
    break-after: avoid;
  }

  & h2 {
    font-size: 1.6em;
  }

  & h3 {
    font-size: 1.3em;
  }

  & :where(p) {
    orphans: 2;
    widows: 2;
  }

  & article pre {
    overflow: visible;
    white-space: pre-wrap;
  }

  & article table {
    display: table;
    width: 100%;
    overflow: visible;
  }

  & article :where(tr, img) {
    break-inside: avoid;
  }

  @media screen {
    padding: var(--space-6);
    box-shadow: var(--shadow-md);
  }
`;

export const PrintStorySessionRoot = styled.article`
  margin-top: var(--space-6);
`;

export const PrintStoryEntry = styled.section`
  margin-top: var(--space-3);

  & > section {
    margin-top: var(--space-2);
  }
`;

export const PrintStoryMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-1);
  color: var(--print-ink-muted);
  break-after: avoid;
`;
