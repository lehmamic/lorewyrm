import { styled } from 'next-yak';

export const EquipmentSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const EquipmentList = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const EquipmentRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  min-height: var(--space-10);
  padding: var(--space-2) 0;
  border-bottom: var(--border-width) solid var(--divider);

  &:last-child {
    border-bottom: 0;
  }
`;
