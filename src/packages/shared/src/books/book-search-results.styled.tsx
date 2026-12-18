import { styled } from 'next-yak';

export const HitList = styled.ol`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const HitRow = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;

  & a {
    font-weight: var(--font-weight-semibold);
  }
`;

export const HitPlace = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const HitSnippet = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
  overflow-wrap: anywhere;
`;

export const HitMark = styled.mark`
  border-radius: var(--radius-xs);
  background: var(--accent-soft);
  color: var(--text);
`;
