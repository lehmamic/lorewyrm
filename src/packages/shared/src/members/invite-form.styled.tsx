import { styled } from 'next-yak';

export const InviteFormRoot = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--space-3);
`;

export const InviteeField = styled.div`
  flex: 1 1 calc(var(--space-12) * 5);
  min-width: 0;
`;

export const RoleField = styled.div`
  flex: 0 1 calc(var(--space-12) * 4);
  min-width: 0;
`;
