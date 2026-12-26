import { Check, Lock } from 'lucide-react';
import type { RadioGroup } from 'radix-ui';
import { type ComponentProps, type FocusEvent, type MouseEvent, type ReactNode, useId, useState } from 'react';

import { ChoiceLockedReason } from './choice.styled';
import {
  ChoiceCardDescription,
  ChoiceCardFrame,
  ChoiceCardGroupRoot,
  ChoiceCardIcon,
  ChoiceCardImage,
  ChoiceCardIndicator,
  ChoiceCardItem,
  ChoiceCardLabel,
  ChoiceCardText,
  ChoiceCardTitle,
} from './choice-card.styled';
import { useFieldLabelId } from './field-context';

export type ChoiceCardGroupProps = ComponentProps<typeof RadioGroup.Root>;

export function ChoiceCardGroup(props: ChoiceCardGroupProps) {
  const labelId = useFieldLabelId();

  return <ChoiceCardGroupRoot aria-labelledby={props['aria-label'] ? undefined : labelId} {...props} />;
}

export type ChoiceCardProps = Omit<ComponentProps<typeof RadioGroup.Item>, 'title'> & {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  image?: string;
  lockedReason?: ReactNode;
  choosesOnFocus?: boolean;
};

export function ChoiceCard({
  title,
  description,
  icon,
  badge,
  image,
  lockedReason,
  choosesOnFocus = true,
  onClick,
  onFocus,
  id,
  ...props
}: ChoiceCardProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const titleId = useId();
  const descriptionId = useId();
  const reasonId = useId();
  const [brokenImage, setBrokenImage] = useState<string>();
  const describedBy = [description ? descriptionId : undefined, lockedReason ? reasonId : undefined]
    .filter(Boolean)
    .join(' ');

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
    <ChoiceCardFrame>
      <ChoiceCardLabel htmlFor={controlId}>
        {image && image !== brokenImage && (
          <ChoiceCardImage src={image} alt="" loading="lazy" onError={() => setBrokenImage(image)} />
        )}
        {icon && <ChoiceCardIcon aria-hidden>{icon}</ChoiceCardIcon>}
        <ChoiceCardText>
          <ChoiceCardTitle id={titleId}>
            {title}
            {badge}
          </ChoiceCardTitle>
          {description && <ChoiceCardDescription id={descriptionId}>{description}</ChoiceCardDescription>}
          {lockedReason && (
            <ChoiceLockedReason id={reasonId}>
              <Lock aria-hidden />
              {lockedReason}
            </ChoiceLockedReason>
          )}
        </ChoiceCardText>
      </ChoiceCardLabel>
      <ChoiceCardItem
        id={controlId}
        aria-labelledby={titleId}
        aria-describedby={describedBy || undefined}
        aria-disabled={lockedReason ? true : undefined}
        onClick={click}
        onFocus={focus}
        {...props}
      >
        <ChoiceCardIndicator aria-hidden>
          <Check />
        </ChoiceCardIndicator>
      </ChoiceCardItem>
    </ChoiceCardFrame>
  );
}
