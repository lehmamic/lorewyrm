import { styled } from 'next-yak';

export const PartnerList = styled.ul`
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 50rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const Partner = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding-block: var(--space-3);
  border-bottom: var(--border-width) solid var(--divider);

  &:first-child {
    padding-top: 0;
  }
`;

export const PartnerHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  min-width: 0;
  overflow-wrap: anywhere;
`;
