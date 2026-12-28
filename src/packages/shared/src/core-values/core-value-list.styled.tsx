import { styled } from 'next-yak';

export const CoreValueRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const CoreValueItems = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 6rem), 1fr));
  gap: var(--space-2) var(--space-3);
  margin: 0;
`;

export const CoreValueItem = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;

  & dt {
    color: var(--muted);
    font-size: var(--font-size-xs);
    line-height: var(--line-height-snug);
    overflow-wrap: anywhere;
    hyphens: auto;
  }

  & dd {
    margin: 0;
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-bold);
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
`;
