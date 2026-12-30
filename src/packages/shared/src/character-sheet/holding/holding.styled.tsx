import { styled } from 'next-yak';

export const HoldingRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;

  @media (pointer: coarse) {
    & button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const TurnBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3) var(--space-4);
  min-width: 0;
  max-width: 50rem;
  padding: var(--space-3) var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
`;

export const TurnText = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
`;

export const ButtonRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const LimitList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const TurnList = styled.ol`
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 50rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const TurnEntry = styled.li`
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

export const TurnLines = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  margin: 0;
  padding: 0;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
  overflow-wrap: anywhere;
  list-style: none;
`;

export const Muted = styled.span`
  color: var(--text-muted);
`;

export const OrderFields = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;
