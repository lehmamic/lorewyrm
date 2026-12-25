import { styled } from 'next-yak';

export const MarkdownViewRoot = styled.div`
  max-width: var(--measure-prose);
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-base);
  line-height: var(--line-height-relaxed);
  overflow-wrap: break-word;

  & > :first-child {
    margin-top: 0;
  }

  & > :last-child {
    margin-bottom: 0;
  }

  & :where(p, ul, ol, blockquote, pre, table) {
    margin: 0 0 var(--space-3);
  }

  & :where(h1, h2, h3, h4, h5, h6) {
    margin: var(--space-5) 0 var(--space-2);
    padding: var(--header-padding, 0);
    border-radius: var(--radius-sm);
    background: var(--header-bg, transparent);
    color: var(--header-text, var(--text));
    font-family: var(--font-heading);
    font-weight: var(--font-weight-semibold);
    letter-spacing: var(--tracking-tight);
    line-height: var(--line-height-snug);
    text-wrap: balance;
  }

  & h1 {
    font-size: var(--font-size-xl);
  }

  & h2 {
    font-size: var(--font-size-lg);
  }

  & h3 {
    font-size: var(--font-size-md);
  }

  & :where(h4, h5, h6) {
    font-size: var(--font-size-base);
  }

  & :where(ul, ol) {
    padding-left: var(--space-5);
  }

  & li + li {
    margin-top: var(--space-1);
  }

  & li > :where(ul, ol) {
    margin: var(--space-1) 0 0;
  }

  & li.task-list-item {
    list-style: none;
  }

  & ul.contains-task-list {
    padding-left: var(--space-1);
  }

  & li.task-list-item input {
    margin: 0 var(--space-2) 0 0;
    vertical-align: middle;
    accent-color: var(--accent);
  }

  & a {
    color: var(--accent-text);
    text-decoration: underline;
    text-underline-offset: var(--underline-offset);
    text-decoration-color: var(--accent-soft);
    border-radius: var(--radius-xs);
    transition: var(--transition-colors);
  }

  & :where(h1, h2, h3, h4, h5, h6, th) a {
    color: var(--header-text, var(--accent-text));
    text-decoration-color: var(--header-text, var(--accent-soft));
  }

  & a:hover {
    text-decoration-color: currentcolor;
  }

  & a[data-quiet] {
    color: inherit;
    text-decoration-style: dotted;
    text-decoration-color: var(--muted);
  }

  & a[data-quiet]:hover {
    color: var(--accent-text);
    text-decoration-color: currentcolor;
  }

  & :where(h1, h2, h3, h4, h5, h6, th) a[data-quiet]:hover {
    color: var(--header-text, var(--accent-text));
  }

  & a:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & blockquote {
    padding: var(--space-0-5) 0 var(--space-0-5) var(--space-3);
    border-left: var(--border-width-thick) solid var(--border-strong);
    color: var(--text-2);
  }

  & code {
    padding: var(--space-0-5) var(--space-1);
    border-radius: var(--radius-xs);
    background: var(--surface-2);
    font-family: var(--font-mono);
    font-size: max(var(--print-font-size-min), 0.9em);
  }

  & :where(sup, sub, small) {
    font-size: max(var(--print-font-size-min), 0.83em);
  }

  & :where(h1, h2, h3, h4, h5, h6, th) code {
    color: var(--text);
  }

  & :where(h1, h2, h3, h4, h5, h6, th) :where(a:not([data-quiet]), a:hover) code {
    color: var(--accent-text);
  }

  & :where(h1, h2, h3, h4, h5, h6, th) del > code {
    color: inherit;
  }

  & pre {
    overflow-x: auto;
    padding: var(--space-3);
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    line-height: var(--line-height-normal);
  }

  & pre code {
    padding: 0;
    background: none;
  }

  & hr {
    margin: var(--space-5) 0;
    border: 0;
    border-top: var(--border-width) solid var(--divider);
  }

  & thead:not(:has(th)) {
    display: none;
  }

  & table {
    display: block;
    overflow-x: auto;
    border-collapse: collapse;
    font-size: var(--font-size-sm);
  }

  & :where(th, td) {
    padding: var(--space-1-5) var(--space-3);
    border: var(--border-width) solid var(--divider);
    text-align: left;
  }

  & th {
    background: var(--header-bg, var(--surface-2));
    color: var(--header-text, var(--text));
    font-weight: var(--font-weight-semibold);
  }

  & img {
    max-width: 100%;
    border-radius: var(--radius-sm);
  }

  & del {
    color: var(--muted);
  }
`;
