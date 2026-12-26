import { styled } from 'next-yak';

export const GeneralLine = styled.div`
  min-width: 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);

  @media (pointer: coarse) {
    line-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const GeneralLabel = styled.span`
  margin-right: var(--space-1-5);
  color: var(--muted);
`;

export const GeneralList = styled.ul`
  display: inline;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const GeneralItem = styled.li`
  display: inline-block;
  max-width: 100%;
  margin-right: var(--space-1-5);
  color: var(--text);
  overflow-wrap: anywhere;

  &:not(:last-child)::after {
    content: ',';
  }
`;

export const GeneralDetails = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
`;
