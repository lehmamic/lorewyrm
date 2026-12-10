import { styled } from 'next-yak';

export const ProfileIdentity = styled.span`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  text-transform: none;
  letter-spacing: normal;
`;

export const ProfileName = styled.span`
  overflow: hidden;
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const ProfileEmail = styled.span`
  overflow: hidden;
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
  text-overflow: ellipsis;
  white-space: nowrap;
`;
