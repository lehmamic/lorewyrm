import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Button, Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { FightActions, FightBar } from './fight.styled';
import { EndedStatus } from './fight-loot.styled';
import { useReopenSessionFightMutation } from './use-reopen-session-fight-mutation';

type EndedFightProps = {
  sessionId: string;
  encounterId: string;
  round: number;
  renderLineUp: (onCancel: () => void) => ReactNode;
  children: ReactNode;
};

export function EndedFight({ sessionId, encounterId, round, renderLineUp, children }: EndedFightProps) {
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
    <>
      <FightBar>
        <EndedStatus>
          <Heading level={2} size={HeadingSize.Medium}>
            {t`This fight has ended`}
          </Heading>
          <Text color={TextColor.Secondary}>
            {t`It ended in round ${round}. Reopen it to go on, or start again with fresh values and unmarked loot.`}
          </Text>
        </EndedStatus>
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
      </FightBar>
      {children}
    </>
  );
}
