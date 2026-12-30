import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';

import { useErrorMessage } from '../feedback/use-error-message';

export type Problem = { title: string; description: string };

type Leaving = {
  flush: () => Promise<boolean>;
  isComplete: () => Promise<boolean>;
  complete: () => Promise<unknown>;
  returnToPreviousLevel: (() => Promise<unknown>) | undefined;
};

export function useLeaveWorkflow({ flush, isComplete, complete, returnToPreviousLevel }: Leaving) {
  const { t } = useLingui();
  const messageOf = useErrorMessage();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const isLeaving = useRef(false);
  const unsaved = t`The last changes are not saved yet. Try again.`;
  const notFinished = (description: string) => setProblem({ title: t`This could not be finished`, description });

  const finish = async () => {
    if (isLeaving.current) {
      return;
    }
    isLeaving.current = true;
    setIsFinishing(true);
    setProblem(null);
    try {
      if (!(await isComplete())) {
        return;
      }
      if (!(await flush())) {
        notFinished(unsaved);
        return;
      }
      await complete();
    } catch (error) {
      const isKept = await flush();
      notFinished(messageOf(error, isKept ? { kept: t`Your draft is kept.` } : {}));
    } finally {
      isLeaving.current = false;
      setIsFinishing(false);
    }
  };

  const goBackALevel = async () => {
    if (isLeaving.current) {
      return;
    }
    isLeaving.current = true;
    setIsReturning(true);
    setProblem(null);
    const title = t`Could not go back`;
    try {
      if (await flush()) {
        await returnToPreviousLevel?.();
      } else {
        setProblem({ title, description: unsaved });
      }
    } catch (error) {
      setProblem({ title, description: messageOf(error, { kept: t`Your draft is kept.` }) });
    } finally {
      isLeaving.current = false;
      setIsReturning(false);
    }
  };

  const close = async (leave: () => void) => {
    if (isLeaving.current) {
      return;
    }
    isLeaving.current = true;
    setIsClosing(true);
    setProblem(null);
    if (await flush()) {
      leave();
    } else {
      isLeaving.current = false;
      setIsClosing(false);
      setProblem({ title: t`This could not be saved`, description: unsaved });
    }
  };

  const forget = () => setProblem(null);

  return { problem, forget, finish, goBackALevel, close, isFinishing, isReturning, isClosing };
}
