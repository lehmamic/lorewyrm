import { styled } from 'next-yak';

import { DateVote } from './date-vote';

export const PollSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const DateCell = styled.span`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
  white-space: nowrap;
`;

export const ProposedBy = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
`;

export const VoteButtons = styled.div`
  display: flex;
  gap: var(--space-2);

  /* A vote never wraps: the column of the table gives way instead */
  & > button {
    flex: none;
  }
`;

export const VoteMark = styled.span<{ $vote: DateVote }>`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: ${({ $vote }) =>
    $vote === DateVote.Yes ? 'var(--success)' : $vote === DateVote.Maybe ? 'var(--warning)' : 'var(--danger)'};
  white-space: nowrap;

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const PollActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
`;

export const NewDate = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;
