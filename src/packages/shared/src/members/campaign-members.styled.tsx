import { styled } from 'next-yak';

export const MemberRoleSelect = styled.div`
  flex: none;
  width: calc(var(--space-12) * 3);
`;

export const MemberCharacters = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  margin: var(--space-1) 0 0;
  padding: 0;
  list-style: none;

  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--control-height-lg);
    color: var(--accent-text);
    font-size: var(--font-size-sm);
    overflow-wrap: anywhere;
  }

  a:hover {
    color: var(--accent-hover);
  }
`;
