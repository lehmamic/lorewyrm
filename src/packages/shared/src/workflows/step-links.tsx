import { useLingui } from '@lingui/react/macro';

import type { OfferedChoice } from '../features/offered-choices';
import { useLocalize } from '../rule-engine/use-localize';
import { StepLink, StepLinkList } from './step-links.styled';

type StepLinksProps = { choices: readonly OfferedChoice[]; openStep: (stepId: string) => void };

// Leads to the steps that ask what belongs here.
export function StepLinks({ choices, openStep }: StepLinksProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const stepIds = [...new Set(choices.map(({ step }) => step.id))];

  if (stepIds.length === 0) {
    return null;
  }
  return (
    <StepLinkList>
      {stepIds.map((stepId) => {
        const there = choices.filter(({ step }) => step.id === stepId);
        const step = localize(there[0]!.step.label);
        const names = there.map(({ choice }) => (choice.label ? localize(choice.label) : choice.id)).join(', ');
        return (
          <li key={stepId}>
            <StepLink type="button" onClick={() => openStep(stepId)}>
              {t`Step “${step}”: ${names}`}
            </StepLink>
          </li>
        );
      })}
    </StepLinkList>
  );
}
