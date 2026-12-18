import { styled } from 'next-yak';

export const NotificationPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: min(calc(var(--space-10) * 9), calc(100vw - var(--space-8)));
  max-height: var(--popover-max-height);
`;

export const NotificationHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: var(--control-height-sm);
`;

export const NotificationHint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const NotificationItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
`;

export const NotificationButton = styled.button`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2-5);
  width: 100%;
  padding: var(--space-2);
  border: 0;
  border-radius: var(--radius-md);
  background: none;
  color: var(--text);
  font: inherit;
  font-size: var(--font-size-md);
  text-align: left;
  cursor: pointer;
  transition: var(--transition-colors);

  & > :first-child {
    margin-top: var(--space-1-5);
  }

  &:hover {
    background: var(--hover);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
`;

export const NotificationText = styled.span<{ $isRead: boolean }>`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: ${({ $isRead }) => ($isRead ? 'var(--font-weight-regular)' : 'var(--font-weight-medium)')};
`;

export const NotificationMeta = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
`;
