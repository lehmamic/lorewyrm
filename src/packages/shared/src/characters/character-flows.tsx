import { useLingui } from '@lingui/react/macro';
import { ArrowUpRight, ListChecks } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Button, ButtonVariant } from '@lorewyrm/design-system';
import {
  type CharacterDraft,
  type CharacterPlay,
  type DerivedStats,
  meetsPrerequisite,
  type PluginPack,
  type Workflow,
} from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { boundNumber } from '../character-sheet/bind-value';
import { useLocalize } from '../rule-engine/use-localize';
import type { characterFlows_character$key } from './__generated__/characterFlows_character.graphql';
import { characterDraftOf } from './character-draft-of';
import { useLockedOptions } from './use-locked-options';

type CharacterFlowsProps = {
  character: characterFlows_character$key;
  pack: PluginPack;
  isProcessing: boolean;
  onStart: (workflow: Workflow) => void;
};

function hasReachedNext(pack: PluginPack, character: CharacterDraft, stats: DerivedStats): boolean {
  const fields = pack.sheet?.sections.flatMap((section) => section.fields) ?? [];
  const experience = fields.find((field) => field.widget === 'experience');
  const points = experience && boundNumber(experience.bind, { character, stats });
  const next = experience && boundNumber(experience.max, { character, stats });
  return typeof points === 'number' && typeof next === 'number' && next > 0 && points >= next;
}

function useCharacterFlows({ character: characterRef, pack }: Pick<CharacterFlowsProps, 'character' | 'pack'>) {
  const { id, state, play, additions, calculation, currentCampaign } = useFragment(
    graphql`
      fragment characterFlows_character on Character {
        id
        state
        play
        additions {
          entryId
          role
        }
        currentCampaign {
          campaignId
        }
        calculation {
          stats
        }
      }
    `,
    characterRef,
  );
  const isLocked = useLockedOptions(id, currentCampaign?.campaignId ?? null).some(
    ({ isChosen, isItem }) => isChosen || isItem,
  );
  const character = useMemo(
    () => (state ? characterDraftOf(state, play ? (JSON.parse(play) as CharacterPlay) : undefined, additions) : null),
    [additions, play, state],
  );
  const stats = useMemo(
    () => (calculation ? (JSON.parse(calculation.stats) as DerivedStats) : { values: {} }),
    [calculation],
  );
  const flows = useMemo(
    () =>
      (character ? (pack.workflows ?? []) : []).filter(
        (workflow) => workflow.kind !== 'create' && (!workflow.when || meetsPrerequisite(workflow.when, character!)),
      ),
    [character, pack],
  );

  return {
    flows,
    isReady: character !== null && hasReachedNext(pack, character, stats),
    isBlocked: (workflow: Workflow) => isLocked && workflow.kind === 'advance',
    isLocked,
  };
}

export function CharacterFlowCommands({ onStart, ...props }: Omit<CharacterFlowsProps, 'isProcessing'>) {
  const localize = useLocalize();
  const { flows, isLocked } = useCharacterFlows(props);
  const commands = useMemo(
    (): AppCommand[] =>
      flows.map((workflow) => ({
        id: `character.workflow.${workflow.id}`,
        title: localize(workflow.label),
        section: AppCommandSection.Character,
        effect: AppCommandEffect.Change,
        icon: workflow.kind === 'advance' ? <ArrowUpRight aria-hidden /> : <ListChecks aria-hidden />,
        parameters: noParameters,
        isAvailable: !(isLocked && workflow.kind === 'advance'),
        run: () => onStart(workflow),
      })),
    [flows, isLocked, localize, onStart],
  );
  useRegisterAppCommands(commands);

  return null;
}

export function CharacterFlows({ isProcessing, onStart, ...props }: CharacterFlowsProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { flows, isReady, isBlocked } = useCharacterFlows(props);

  return flows.map((workflow) => (
    <Button
      key={workflow.id}
      variant={workflow.kind === 'advance' && isReady ? ButtonVariant.Primary : undefined}
      iconStart={workflow.kind === 'advance' ? <ArrowUpRight aria-hidden /> : undefined}
      disabled={isProcessing || isBlocked(workflow)}
      title={isBlocked(workflow) ? t`Locked until what is missing is open again, replaced or removed` : undefined}
      onClick={() => onStart(workflow)}
    >
      {localize(workflow.label)}
    </Button>
  ));
}
