import { Check } from 'lucide-react';
import type { Checkbox } from 'radix-ui';
import type { ComponentProps, MouseEvent } from 'react';

import { ChoiceCardBox, ChoiceCardBoxIndicator } from './choice-card.styled';
import { type ChoiceCardContent, ChoiceCardShell } from './choice-card-frame';

export type ChoiceCheckCardProps = Omit<ComponentProps<typeof Checkbox.Root>, 'title'> & ChoiceCardContent;

export function ChoiceCheckCard({
  title,
  badge,
  facts,
  description,
  note,
  lockedReason,
  footer,
  icon,
  image,
  isWide,
  onClick,
  id,
  ...props
}: ChoiceCheckCardProps) {
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (lockedReason) {
      event.preventDefault();
    }
  };

  return (
    <ChoiceCardShell
      {...{ id, title, badge, facts, description, note, lockedReason, footer, icon, image, isWide }}
      control={(control) => (
        <ChoiceCardBox {...control} onClick={click} {...props}>
          <ChoiceCardBoxIndicator aria-hidden>
            <Check />
          </ChoiceCardBoxIndicator>
        </ChoiceCardBox>
      )}
    />
  );
}
