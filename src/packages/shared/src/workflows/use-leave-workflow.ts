import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { useErrorMessage } from '../feedback/use-error-message';

export type Problem = { title: string; description: string };

type Leaving = {
  flush: () => Promise<boolean>;
  // Answers whether the plugin and the app find nothing open.
  isComplete: () => Promise<boolean>;
  complete: () => Promise<unknown>;
};

// The two ways out of a workflow, neither leaves while the last change is unsaved.
export function useLeaveWorkflow({ flush, isComplete, complete }: Leaving) {
  const { t } = useLingui();
  const messageOf = useErrorMessage();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const unsaved = t`The last changes are not saved yet. Try again.`;
  const notFinished = (description: string) => setProblem({ title: t`This could not be finished`, description });

  const finish = async () => {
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
      setIsFinishing(false);
    }
  };

  const close = async (leave: () => void) => {
    setIsClosing(true);
    setProblem(null);
    const isSaved = await flush();
    setIsClosing(false);
    if (isSaved) {
      leave();
    } else {
      setProblem({ title: t`This could not be saved`, description: unsaved });
    }
  };

  const forget = () => setProblem(null);

  return { problem, forget, finish, close, isFinishing, isClosing };
}
