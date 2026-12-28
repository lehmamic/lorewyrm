import { useLingui } from '@lingui/react/macro';

import type { OfferedChoice } from '../features/offered-choices';
import { useLocalize } from '../rule-engine/use-localize';
import { withJoinedLists } from './bonus-choices';
import { StepLink, StepLinkList } from './step-links.styled';
import type { StepGrant } from './step-rows';

type StepLinksProps = {
  choices: readonly OfferedChoice[];
  grants?: readonly StepGrant[];
  openStep: (stepId: string) => void;
};

export function StepLinks({ choices, grants = [], openStep }: StepLinksProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const steps = new Map([...choices, ...grants].map(({ step }) => [step.id, step]));

  if (steps.size === 0) {
    return null;
  }
  return (
    <StepLinkList>
      {[...steps.values()].map((there) => {
        const step = localize(there.label);
        const asked = withJoinedLists(
          choices.filter((open) => open.step.id === there.id),
          there,
        ).map(({ choice }) => (choice.label ? localize(choice.label) : choice.id));
        const given = grants.filter((grant) => grant.step.id === there.id).map(({ name }) => name);
        const names = [...asked, ...given].join(', ');
        return (
          <li key={there.id}>
            <StepLink type="button" onClick={() => openStep(there.id)}>
              {t`Step “${step}”: ${names}`}
            </StepLink>
          </li>
        );
      })}
    </StepLinkList>
  );
}
