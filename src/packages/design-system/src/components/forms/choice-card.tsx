import { Check } from 'lucide-react';
import type { RadioGroup } from 'radix-ui';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';

import {
  ChoiceCardDescription,
  ChoiceCardGroupRoot,
  ChoiceCardIcon,
  ChoiceCardImage,
  ChoiceCardIndicator,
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
  image?: string;
};

export function ChoiceCard({ title, description, icon, badge, image, ...props }: ChoiceCardProps) {
  const titleId = useId();
  const descriptionId = useId();
  const [brokenImage, setBrokenImage] = useState<string>();

  return (
    <ChoiceCardItem aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} {...props}>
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
      </ChoiceCardText>
      <ChoiceCardIndicator aria-hidden>
        <Check />
      </ChoiceCardIndicator>
    </ChoiceCardItem>
  );
}
