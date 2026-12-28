import { useLingui } from '@lingui/react/macro';

import { Alert, Button, ButtonVariant, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft, OpenChoice, PluginPack, WorkflowStep } from '@lorewyrm/plugin-api';

import { useOfferedEntries } from '../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { baseTargets, bonusesByBase, offersBonus } from './bonus-choices';
import { hasScoreCards } from './choices/score-cards';
import { ownedIdsOfStep } from './owned-ids-of-step';

type StepNoticeProps = {
  step: WorkflowStep;
  targets: readonly string[];
  character: CharacterDraft;
  pack: PluginPack;
  openStep: (stepId: string) => void;
};

function StepNotice({ step, targets, character, pack, openStep }: StepNoticeProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const { items } = useOfferedEntries(pack, step.entries ?? {});
  const label = localize(step.label);

  if (!items.some(({ entry }) => offersBonus(entry, character, targets, find))) {
    return null;
  }
  return (
    <Alert
      tone={Tone.Info}
      title={t`A bonus for these values comes with your choice in the step ${label}.`}
      action={
        <Button variant={ButtonVariant.Link} onClick={() => openStep(step.id)}>
          {t`Go to ${label}`}
        </Button>
      }
    />
  );
}

type MissingBonusNoticeProps = Omit<StepNoticeProps, 'step' | 'targets'> & {
  steps: readonly WorkflowStep[];
  current: WorkflowStep;
  choices: readonly OpenChoice[];
};

// Tiles without a bonus, while an earlier step that would bring one has no pick yet.
export function MissingBonusNotice({ steps, current, choices, ...context }: MissingBonusNoticeProps) {
  const find = useFindEntry(context.pack);
  const bonuses = bonusesByBase(choices, (targets) => hasScoreCards(context.pack, targets));
  const targets = [...bonuses].flatMap(([key, found]) => {
    const base = choices.find((open) => open.key === key)!.choice;
    return found.length === 0 ? (baseTargets(base) ?? []) : [];
  });
  if (targets.length === 0) {
    return null;
  }
  return steps
    .slice(
      0,
      steps.findIndex(({ id }) => id === current.id),
    )
    .filter((step) => step.kind === 'select-entry')
    .filter((step) => ownedIdsOfStep(step.entries, context.character, find).length === 0)
    .map((step) => <StepNotice key={step.id} step={step} targets={targets} {...context} />);
}
