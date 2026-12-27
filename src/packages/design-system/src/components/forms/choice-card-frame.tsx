import { Lock } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';

import { ChoiceLockedReason } from './choice.styled';
import {
  ChoiceCardDescription,
  ChoiceCardFacts,
  ChoiceCardFooter,
  ChoiceCardFrame,
  ChoiceCardIcon,
  ChoiceCardImage,
  ChoiceCardLabel,
  ChoiceCardNote,
  ChoiceCardText,
  ChoiceCardTitle,
} from './choice-card.styled';

export type ChoiceCardContent = {
  title: ReactNode;
  badge?: ReactNode;
  facts?: ReactNode;
  description?: ReactNode;
  note?: ReactNode;
  lockedReason?: ReactNode;
  footer?: ReactNode;
  icon?: ReactNode;
  image?: string;
  isWide?: boolean;
};

export type ChoiceCardControlProps = {
  id: string;
  'data-choice-control': true;
  'aria-labelledby': string;
  'aria-describedby': string | undefined;
  'aria-disabled': true | undefined;
};

type ChoiceCardShellProps = ChoiceCardContent & {
  id: string | undefined;
  control: (props: ChoiceCardControlProps) => ReactNode;
};

export function ChoiceCardShell({
  id,
  control,
  title,
  badge,
  facts,
  description,
  note,
  lockedReason,
  footer,
  icon,
  image,
  isWide = false,
}: ChoiceCardShellProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const titleId = useId();
  const badgeId = useId();
  const factsId = useId();
  const descriptionId = useId();
  const noteId = useId();
  const reasonId = useId();
  const [brokenImage, setBrokenImage] = useState<string>();
  const describedBy = [
    badge && badgeId,
    facts && factsId,
    description && descriptionId,
    note && noteId,
    lockedReason && reasonId,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <ChoiceCardFrame $isWide={isWide}>
      <ChoiceCardLabel htmlFor={controlId}>
        {image && image !== brokenImage && (
          <ChoiceCardImage src={image} alt="" loading="lazy" onError={() => setBrokenImage(image)} />
        )}
        {icon && <ChoiceCardIcon aria-hidden>{icon}</ChoiceCardIcon>}
        <ChoiceCardText>
          <ChoiceCardTitle>
            <span id={titleId}>{title}</span>
            {badge && <span id={badgeId}>{badge}</span>}
          </ChoiceCardTitle>
          {facts && <ChoiceCardFacts id={factsId}>{facts}</ChoiceCardFacts>}
          {description && <ChoiceCardDescription id={descriptionId}>{description}</ChoiceCardDescription>}
          {note && <ChoiceCardNote id={noteId}>{note}</ChoiceCardNote>}
          {lockedReason && (
            <ChoiceLockedReason id={reasonId}>
              <Lock aria-hidden />
              <span>{lockedReason}</span>
            </ChoiceLockedReason>
          )}
        </ChoiceCardText>
      </ChoiceCardLabel>
      {control({
        id: controlId,
        'data-choice-control': true,
        'aria-labelledby': titleId,
        'aria-describedby': describedBy || undefined,
        'aria-disabled': lockedReason ? true : undefined,
      })}
      {footer && <ChoiceCardFooter>{footer}</ChoiceCardFooter>}
    </ChoiceCardFrame>
  );
}
