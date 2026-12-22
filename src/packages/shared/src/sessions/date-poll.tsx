import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { Check, CircleHelp, Trash2, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Alert,
  Badge,
  Button,
  ButtonVariant,
  ControlSize,
  Heading,
  HeadingSize,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  ToggleChip,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useDateFormat } from '../i18n/format-date';
import { parseLocalDateTime, serializeLocalDateTime } from '../relay/scalars';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type { datePoll_session$key } from './__generated__/datePoll_session.graphql';
import { DateCell, NewDate, PollActions, PollSection, ProposedBy, VoteButtons, VoteMark } from './date-poll.styled';
import { DateVote, dateVotes, voteTones } from './date-vote';
import { SessionDatePicker } from './session-date-picker';
import { useAddDateProposalMutation } from './use-add-date-proposal-mutation';
import { useFixSessionDateMutation } from './use-fix-session-date-mutation';
import { useProposeDateMutation } from './use-propose-date-mutation';
import { useRemoveDateProposalMutation } from './use-remove-date-proposal-mutation';
import { useRestoreDateProposalMutation } from './use-restore-date-proposal-mutation';
import { useSessionLabels } from './use-session-labels';
import { useVoteOnDateMutation } from './use-vote-on-date-mutation';

const voteIcons: Record<DateVote, ReactNode> = {
  YES: <Check aria-hidden />,
  MAYBE: <CircleHelp aria-hidden />,
  NO: <X aria-hidden />,
};

type DatePollProps = {
  session: datePoll_session$key;
  onChanged: () => void;
};

export function DatePoll({ session: sessionRef, onChanged }: DatePollProps) {
  const { t } = useLingui();
  const { formatDateTime } = useDateFormat();
  const { voteLabel, personName } = useSessionLabels();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const { enqueue } = useMutationQueue();
  const vote = useVoteOnDateMutation();
  const propose = useProposeDateMutation();
  const add = useAddDateProposalMutation();
  const removal = useRemoveDateProposalMutation();
  const restoring = useRestoreDateProposalMutation();
  const fixing = useFixSessionDateMutation();
  const [newDate, setNewDate] = useState<LocalDateTime | null>(null);
  const session = useFragment(
    graphql`
      fragment datePoll_session on Session {
        id
        viewerCanEdit
        viewerCanVote
        voters {
          userId
          displayName
          isViewer
        }
        proposals {
          proposalId
          date
          proposedBy {
            displayName
          }
          votes {
            userId
            vote
          }
        }
      }
    `,
    sessionRef,
  );
  const { id, viewerCanEdit, viewerCanVote, proposals } = session;
  const voters = [...session.voters].sort((first, second) => Number(second.isViewer) - Number(first.isViewer));
  const yesOf = (proposal: (typeof proposals)[number]) =>
    proposal.votes.filter((entry) => entry.vote === DateVote.Yes).length;
  const mostYes = Math.max(0, ...proposals.map(yesOf));

  const changeVote = (proposalId: string, next: DateVote | null) => {
    enqueue(() => vote.execute({ input: { id, proposalId, vote: next } })).catch(showError);
  };

  const submitDate = async () => {
    if (!newDate) {
      return;
    }
    const input = { id, date: serializeLocalDateTime(newDate) };
    try {
      await (viewerCanEdit ? add.execute({ input }) : propose.execute({ input }));
      setNewDate(null);
    } catch (error) {
      showError(error);
    }
  };

  const remove = async (proposalId: string, text: string) => {
    try {
      await removal.execute({ input: { id, proposalId } });
      showUndo({
        title: t`Removed ${text}`,
        onUndo: () => void restoring.execute({ input: { id, proposalId } }).catch(showError),
      });
    } catch (error) {
      showError(error);
    }
  };

  const fix = (proposalId: string) => {
    fixing.execute({ input: { id, proposalId } }).then(onChanged, showError);
  };

  return (
    <PollSection aria-labelledby="poll-heading">
      <Heading level={3} size={HeadingSize.Small} id="poll-heading">
        {t`Date poll`}
      </Heading>
      {viewerCanEdit && voters.length === 0 && (
        <Alert
          tone={Tone.Info}
          title={t`Nobody can vote yet`}
          description={t`Invite your players to the campaign, then they see this poll.`}
        />
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t`Date`}</TableHead>
            {voters.map((voter) => (
              <TableHead key={voter.userId}>{voter.isViewer ? t`You` : personName(voter.displayName)}</TableHead>
            ))}
            {viewerCanEdit && (
              <TableHead>
                <VisuallyHidden>{t`Actions`}</VisuallyHidden>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {proposals.map((proposal) => {
            const text = formatDateTime(parseLocalDateTime(proposal.date));
            const yes = yesOf(proposal);
            const voteOf = (userId: string) => proposal.votes.find((entry) => entry.userId === userId)?.vote;

            return (
              <TableRow key={proposal.proposalId}>
                <TableHead scope="row">
                  <DateCell>
                    {text}
                    {yes > 0 && yes === mostYes && <Badge tone={Tone.Success}>{t`Most votes`}</Badge>}
                    {proposal.proposedBy && (
                      <ProposedBy>{t`Proposed by ${personName(proposal.proposedBy.displayName)}`}</ProposedBy>
                    )}
                  </DateCell>
                </TableHead>
                {voters.map((voter) => {
                  const current = voteOf(voter.userId) as DateVote | undefined;

                  return (
                    <TableCell key={voter.userId}>
                      {voter.isViewer && viewerCanVote ? (
                        <VoteButtons role="group" aria-label={t`Your vote for ${text}`}>
                          {dateVotes.map((option) => (
                            <ToggleChip
                              key={option}
                              tone={voteTones[option]}
                              icon={voteIcons[option]}
                              pressed={current === option}
                              onPressedChange={(pressed) => changeVote(proposal.proposalId, pressed ? option : null)}
                            >
                              {voteLabel(option)}
                            </ToggleChip>
                          ))}
                        </VoteButtons>
                      ) : current ? (
                        <VoteMark $vote={current}>
                          {voteIcons[current]}
                          {voteLabel(current)}
                        </VoteMark>
                      ) : (
                        <>
                          <span aria-hidden>–</span>
                          <VisuallyHidden>{t`No vote yet`}</VisuallyHidden>
                        </>
                      )}
                    </TableCell>
                  );
                })}
                {viewerCanEdit && (
                  <TableCell>
                    <PollActions>
                      <Button
                        size={ControlSize.Small}
                        aria-label={t`Fix ${text}`}
                        disabled={fixing.isProcessing}
                        onClick={() => fix(proposal.proposalId)}
                      >
                        {t`Fix date`}
                      </Button>
                      {proposals.length > 1 && (
                        <IconButton
                          label={t`Remove ${text}`}
                          icon={<Trash2 aria-hidden />}
                          size={ControlSize.Small}
                          onClick={() => void remove(proposal.proposalId, text)}
                        />
                      )}
                    </PollActions>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {(viewerCanEdit || viewerCanVote) && (
        <NewDate>
          <SessionDatePicker label={t`Another date`} value={newDate} onChange={setNewDate} />
          <Button
            variant={ButtonVariant.Secondary}
            disabled={!newDate}
            isLoading={add.isProcessing || propose.isProcessing}
            onClick={() => void submitDate()}
          >
            {viewerCanEdit ? t`Add date` : t`Propose date`}
          </Button>
        </NewDate>
      )}
    </PollSection>
  );
}
