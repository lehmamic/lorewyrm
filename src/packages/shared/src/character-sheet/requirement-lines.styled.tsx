import { styled } from 'next-yak';

export const RequirementList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const Requirement = styled.li<{ $isMet: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
  overflow-wrap: anywhere;

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    margin-top: var(--space-0-5);
    color: ${({ $isMet }) => ($isMet ? 'var(--success)' : 'var(--danger)')};
  }
`;
