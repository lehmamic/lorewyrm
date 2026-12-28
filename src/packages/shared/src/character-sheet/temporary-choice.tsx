import { useLingui } from '@lingui/react/macro';
import { useEffect, useId, useRef } from 'react';

import { Button, ButtonVariant, ControlSize, Text, TextSize } from '@lorewyrm/design-system';

import { ChoiceButtons, ChoiceRoot } from './temporary-choice.styled';
import type { TemporaryChoiceState } from './use-temporary-choice';

type TemporaryChoiceProps = { choice: TemporaryChoiceState; owner?: string };

export function TemporaryChoice({
  choice: { offered, temporary, takeHigher, takeOffered },
  owner,
}: TemporaryChoiceProps) {
  const { t } = useLingui();
  const hintId = useId();
  const higherRef = useRef<HTMLButtonElement>(null);
  const higher = Math.max(offered, temporary);
  const nameOf = (value: number) => (owner === undefined ? undefined : t`Use ${value} for ${owner}`);

  useEffect(() => {
    higherRef.current?.focus();
  }, []);

  return (
    <ChoiceRoot
      role="group"
      aria-label={owner === undefined ? t`Temporary hit points` : t`Temporary hit points of ${owner}`}
      aria-describedby={hintId}
    >
      <Text id={hintId} size={TextSize.Small}>
        {t`Temporary hit points do not add up. The higher value is suggested.`}
      </Text>
      <ChoiceButtons>
        <Button
          ref={higherRef}
          variant={ButtonVariant.Primary}
          size={ControlSize.Small}
          aria-label={nameOf(higher)}
          onClick={takeHigher}
        >
          {t`Use ${higher}`}
        </Button>
        {offered < temporary && (
          <Button size={ControlSize.Small} aria-label={nameOf(offered)} onClick={takeOffered}>
            {t`Use ${offered}`}
          </Button>
        )}
      </ChoiceButtons>
    </ChoiceRoot>
  );
}
