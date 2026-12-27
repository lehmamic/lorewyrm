import { useLingui } from '@lingui/react/macro';
import { ArrowUpRight } from 'lucide-react';

import { Button, ButtonVariant } from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type DerivedStats,
  meetsPrerequisite,
  type PluginPack,
  type Workflow,
} from '@lorewyrm/plugin-api';

import { boundNumber } from '../character-sheet/bind-value';
import { useLocalize } from '../rule-engine/use-localize';

export function flowsOf(pack: PluginPack, character: CharacterDraft | null): Workflow[] {
  return (character ? (pack.workflows ?? []) : []).filter(
    (workflow) => workflow.kind !== 'create' && (!workflow.when || meetsPrerequisite(workflow.when, character!)),
  );
}

export function hasReachedNext(pack: PluginPack, character: CharacterDraft, stats: DerivedStats): boolean {
  const fields = pack.sheet?.sections.flatMap((section) => section.fields) ?? [];
  const experience = fields.find((field) => field.widget === 'experience');
  const points = experience && boundNumber(experience.bind, { character, stats });
  const next = experience && boundNumber(experience.max, { character, stats });
  return typeof points === 'number' && typeof next === 'number' && next > 0 && points >= next;
}

type FlowButtonsProps = {
  flows: readonly Workflow[];
  isReady: boolean;
  isBlocked?: (workflow: Workflow) => boolean;
  isProcessing?: boolean;
  onStart: (workflow: Workflow) => void;
};

export function FlowButtons({ flows, isReady, isBlocked, isProcessing = false, onStart }: FlowButtonsProps) {
  const { t } = useLingui();
  const localize = useLocalize();

  return flows.map((workflow) => (
    <Button
      key={workflow.id}
      variant={workflow.kind === 'advance' && isReady ? ButtonVariant.Primary : undefined}
      iconStart={workflow.kind === 'advance' ? <ArrowUpRight aria-hidden /> : undefined}
      disabled={isProcessing || isBlocked?.(workflow)}
      title={isBlocked?.(workflow) ? t`Locked until what is missing is open again, replaced or removed` : undefined}
      onClick={() => onStart(workflow)}
    >
      {localize(workflow.label)}
    </Button>
  ));
}
