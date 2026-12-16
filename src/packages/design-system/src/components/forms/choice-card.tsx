import type { RadioGroup } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import {
  ChoiceCardDescription,
  ChoiceCardGroupRoot,
  ChoiceCardIcon,
  ChoiceCardItem,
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
};

export function ChoiceCard({ title, description, icon, badge, ...props }: ChoiceCardProps) {
  return (
    <ChoiceCardItem {...props}>
      {icon && <ChoiceCardIcon aria-hidden>{icon}</ChoiceCardIcon>}
      <ChoiceCardText>
        <ChoiceCardTitle>
          {title}
          {badge}
        </ChoiceCardTitle>
        {description && <ChoiceCardDescription>{description}</ChoiceCardDescription>}
      </ChoiceCardText>
    </ChoiceCardItem>
  );
}
