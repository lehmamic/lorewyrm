import { Check } from 'lucide-react';
import type { RadioGroup } from 'radix-ui';
import type { ComponentProps, FocusEvent, MouseEvent } from 'react';

import { type ChoiceCardContent, ChoiceCardShell } from './choice-card-frame';
import { ChoiceCardGroupRoot, ChoiceCardIndicator, ChoiceCardItem } from './choice-card.styled';
import { useFieldLabelId } from './field-context';

export type ChoiceCardGroupProps = ComponentProps<typeof RadioGroup.Root>;

export function ChoiceCardGroup(props: ChoiceCardGroupProps) {
  const labelId = useFieldLabelId();

  return <ChoiceCardGroupRoot aria-labelledby={props['aria-label'] ? undefined : labelId} {...props} />;
}

export type ChoiceCardProps = Omit<ComponentProps<typeof RadioGroup.Item>, 'title'> &
  ChoiceCardContent & { choosesOnFocus?: boolean };

export function ChoiceCard({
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
  choosesOnFocus = true,
  onClick,
  onFocus,
  id,
  ...props
}: ChoiceCardProps) {
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (lockedReason) {
      event.preventDefault();
    }
  };
  const focus = (event: FocusEvent<HTMLButtonElement>) => {
    onFocus?.(event);
    if (lockedReason || !choosesOnFocus) {
      event.preventDefault();
    }
  };

  return (
    <ChoiceCardShell
      {...{ id, title, badge, facts, description, note, lockedReason, footer, icon, image, isWide }}
      control={(control) => (
        <ChoiceCardItem {...control} onClick={click} onFocus={focus} {...props}>
          <ChoiceCardIndicator aria-hidden>
            <Check />
          </ChoiceCardIndicator>
        </ChoiceCardItem>
      )}
    />
  );
}
