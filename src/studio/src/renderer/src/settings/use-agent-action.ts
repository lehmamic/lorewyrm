import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { toast, Tone } from '@lorewyrm/design-system';

export function useAgentAction<T = void>() {
  const { t } = useLingui();
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<T | null>(null);

  function run(action: () => Promise<T>) {
    setIsRunning(true);
    setResult(null);
    action()
      .then(setResult, () => toast({ title: t`That did not work`, tone: Tone.Danger }))
      .finally(() => setIsRunning(false));
  }

  return { run, isRunning, result };
}
