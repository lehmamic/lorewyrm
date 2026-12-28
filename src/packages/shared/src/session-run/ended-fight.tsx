import { useLingui } from '@lingui/react/macro';
import { Flag } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Button, EmptyState } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { FightActions } from './fight.styled';
import { useReopenSessionFightMutation } from './use-reopen-session-fight-mutation';

type EndedFightProps = {
  sessionId: string;
  encounterId: string;
  round: number;
  renderLineUp: (onCancel: () => void) => ReactNode;
};

export function EndedFight({ sessionId, encounterId, round, renderLineUp }: EndedFightProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { execute, isProcessing } = useReopenSessionFightMutation();
  const startAgainRef = useRef<HTMLButtonElement>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);

  useEffect(() => {
    if (isCancelled) {
      startAgainRef.current?.focus();
    }
  }, [isCancelled]);

  if (isChoosing) {
    return renderLineUp(() => {
      setIsChoosing(false);
      setIsCancelled(true);
    });
  }

  return (
    <EmptyState
      icon={<Flag />}
      title={t`This fight has ended`}
      description={t`It ended in round ${round}. Reopen it to go on, or start again with fresh values.`}
      action={
        <FightActions>
          <Button
            disabled={isProcessing}
            onClick={() => void execute({ input: { id: sessionId, encounterId } }).catch(showError)}
          >
            {t`Reopen`}
          </Button>
          <Button
            ref={startAgainRef}
            disabled={isProcessing}
            onClick={() => {
              setIsChoosing(true);
              setIsCancelled(false);
            }}
          >
            {t`Start again`}
          </Button>
        </FightActions>
      }
    />
  );
}
