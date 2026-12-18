import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import { serializeLocalDateTime } from '../relay/scalars';
import { useCancelDatePollMutation } from './use-cancel-date-poll-mutation';
import { useClearSessionDateMutation } from './use-clear-session-date-mutation';
import { useDeleteSessionMutation } from './use-delete-session-mutation';
import { useMarkSessionPlayedMutation } from './use-mark-session-played-mutation';
import { useOpenDatePollMutation } from './use-open-date-poll-mutation';
import { useReopenDatePollMutation } from './use-reopen-date-poll-mutation';
import { useReopenPlayedSessionMutation } from './use-reopen-played-session-mutation';
import { useRestoreSessionMutation } from './use-restore-session-mutation';
import { useScheduleSessionMutation } from './use-schedule-session-mutation';

type SessionActionsOptions = {
  id: string;
  title: string;
  onChanged: () => void;
  onGone: () => void;
  onRestored: () => void;
};

export function useSessionActions({ id, title, onChanged, onGone, onRestored }: SessionActionsOptions) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const scheduling = useScheduleSessionMutation();
  const clearing = useClearSessionDateMutation();
  const opening = useOpenDatePollMutation();
  const cancelling = useCancelDatePollMutation();
  const reopening = useReopenDatePollMutation();
  const playing = useMarkSessionPlayedMutation();
  const replanning = useReopenPlayedSessionMutation();
  const deletion = useDeleteSessionMutation();
  const restoring = useRestoreSessionMutation();
  const input = { id };

  const attempt = async (action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action();
      onChanged();
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  };

  const schedule = (date: LocalDateTime) =>
    attempt(() => scheduling.execute({ input: { id, date: serializeLocalDateTime(date) } }));
  const openPoll = (dates: readonly LocalDateTime[]) =>
    attempt(() => opening.execute({ input: { id, dates: dates.map(serializeLocalDateTime) } }));
  const reopenPoll = () => attempt(() => reopening.execute({ input }));
  const planAgain = () => attempt(() => replanning.execute({ input }));

  const clearDate = async (date: LocalDateTime) => {
    if (await attempt(() => clearing.execute({ input }))) {
      showUndo({ title: t`Removed the date of ${title}`, onUndo: () => void schedule(date) });
    }
  };

  const cancelPoll = async () => {
    if (await attempt(() => cancelling.execute({ input }))) {
      showUndo({ title: t`Cancelled the date poll of ${title}`, onUndo: () => void reopenPoll() });
    }
  };

  const markPlayed = async () => {
    if (await attempt(() => playing.execute({ input }))) {
      showUndo({ title: t`Marked ${title} as played`, onUndo: () => void planAgain() });
    }
  };

  const remove = async () => {
    if (await attempt(() => deletion.execute({ input }))) {
      onGone();
      showUndo({
        title: t`Deleted ${title}`,
        onUndo: () => void attempt(() => restoring.execute({ input })).then((isDone) => isDone && onRestored()),
      });
    }
  };

  return {
    schedule,
    clearDate,
    openPoll,
    cancelPoll,
    reopenPoll,
    markPlayed,
    planAgain,
    remove,
    isOpeningPoll: opening.isProcessing,
    isProcessing: [scheduling, clearing, opening, cancelling, reopening, playing, replanning, deletion].some(
      (mutation) => mutation.isProcessing,
    ),
  };
}
