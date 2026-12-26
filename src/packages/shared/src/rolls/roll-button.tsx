import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';

import { ControlSize } from '@lorewyrm/design-system';

import { RollButtonRoot } from './roll-button.styled';

type RollButtonProps = {
  label: string;
  text: string;
  expression?: string;
  className?: string;
  onRoll: () => void;
};

export function RollButton({ label, text: shown, expression, className, onRoll }: RollButtonProps) {
  const { t } = useLingui();
  const text = expression ?? shown;

  return (
    <RollButtonRoot
      className={className}
      size={ControlSize.Small}
      iconStart={<Dices aria-hidden />}
      aria-label={t`Roll ${label}: ${text}`}
      onClick={onRoll}
    >
      {shown}
    </RollButtonRoot>
  );
}
