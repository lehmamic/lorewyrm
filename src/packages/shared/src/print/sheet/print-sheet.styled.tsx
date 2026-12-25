import { styled } from 'next-yak';

export const PrintPartRoot = styled.div<{ $height: string }>`
  display: flex;
  flex: ${({ $height }) => $height};
  flex-direction: column;
  min-height: 0;

  & + & {
    border-top: calc(var(--print-unit) * 0.5) solid var(--print-frame-border);
  }
`;

export const PrintRest = styled.section`
  width: var(--print-sheet-width);
  background: var(--print-paper);
  font-size: calc(var(--print-unit) * 8);
  line-height: var(--line-height-snug);
  break-before: page;

  @media screen {
    margin-bottom: var(--space-6);
    padding: var(--print-card-gap);
    box-shadow: var(--shadow-md);
  }
`;

export const PrintRestBlock = styled.section`
  margin-bottom: calc(var(--print-unit) * 12);
`;

export const PrintRestTitle = styled.h2`
  margin: 0 0 calc(var(--print-unit) * 4);
  padding: var(--print-header-padding, 0);
  padding-bottom: calc(var(--print-unit) * 2);
  border-bottom: calc(var(--print-unit) * 0.75) solid var(--print-title-line);
  background: var(--print-header-bg, transparent);
  color: var(--print-header-text, var(--print-ink));
  font-family: var(--print-heading-font);
  font-size: calc(var(--print-unit) * 9);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
  break-after: avoid;
`;

export const PrintRestList = styled.ul`
  margin: 0;
  padding: 0;
  columns: 2;
  column-gap: calc(var(--print-unit) * 14);
  list-style: none;

  & > li {
    margin-bottom: calc(var(--print-unit) * 3);
    break-inside: avoid;
    overflow-wrap: anywhere;
  }
`;

export const PrintAttribution = styled.footer`
  width: var(--print-sheet-width);
  margin-top: var(--print-space-sm);
  --font-size-base: var(--print-font-size-xs);
  --line-height-relaxed: var(--line-height-tight);
  --measure-prose: none;
`;

export const PrintFallbackRoot = styled.section`
  width: var(--print-sheet-width);
  background: var(--print-paper);
  font-size: var(--print-font-size-md);
  line-height: var(--line-height-snug);
  columns: 2;
  column-gap: var(--print-card-gap);

  @media screen {
    margin-bottom: var(--space-6);
    padding: var(--print-card-gap);
    box-shadow: var(--shadow-md);
  }
`;

export const PrintFallbackTitle = styled.h2`
  margin: 0 0 var(--print-space-md);
  padding: var(--print-header-padding, 0);
  column-span: all;
  background: var(--print-header-bg, transparent);
  color: var(--print-header-text, var(--print-ink));
  font-family: var(--print-heading-font);
  font-size: var(--font-size-xl);
  line-height: var(--line-height-tight);
`;

export const PrintFallbackSection = styled.section`
  margin-bottom: var(--print-card-gap);
`;

export const PrintFallbackFacts = styled.dl`
  margin: 0;
`;

export const PrintFallbackFact = styled.div`
  display: flex;
  justify-content: space-between;
  gap: var(--print-space-md);
  padding: var(--print-space-xs) 0;
  border-bottom: var(--border-width) solid var(--print-row-line);
  break-inside: avoid;

  & > dt {
    color: var(--print-ink-muted);
  }

  & > dd {
    margin: 0;
    font-weight: var(--font-weight-semibold);
    text-align: right;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
`;

export const PrintFallbackList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const PrintFallbackAction = styled.li`
  padding: var(--print-space-xs) 0;
  border-bottom: var(--border-width) solid var(--print-row-line);
  break-inside: avoid;
  overflow-wrap: anywhere;
`;

export const PrintCircumstanceShort = styled.sup`
  margin-left: calc(var(--print-unit) * 1);
  font-size: 0.7em;
  font-weight: var(--font-weight-bold);
`;

export const PrintCircumstanceList = styled.ul`
  width: var(--print-sheet-width);
  margin: var(--print-space-sm) 0;
  padding: 0;
  color: var(--print-ink);
  font-size: var(--print-font-size-sm);
  line-height: var(--line-height-tight);
  list-style: none;
  column-span: all;
  overflow-wrap: anywhere;
  break-inside: avoid;
`;
