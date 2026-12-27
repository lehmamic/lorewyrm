import { ArrowUpRight, ListChecks } from 'lucide-react';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  type CharacterDraft,
  type CharacterPlay,
  type DerivedStats,
  type PluginPack,
  type Workflow,
} from '@lorewyrm/plugin-api';

import { type AppCommand, AppCommandEffect, AppCommandSection, noParameters } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { useLocalize } from '../rule-engine/use-localize';
import type { characterFlows_character$key } from './__generated__/characterFlows_character.graphql';
import { characterDraftOf } from './character-draft-of';
import { FlowButtons, flowsOf, hasReachedNext } from './flow-buttons';
import { useLockedOptions } from './use-locked-options';

type CharacterFlowsProps = {
  character: characterFlows_character$key;
  pack: PluginPack;
  isProcessing: boolean;
  onStart: (workflow: Workflow) => void;
};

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
  const flows = useMemo(() => flowsOf(pack, character), [character, pack]);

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
  const { flows, isReady, isBlocked } = useCharacterFlows(props);

  return (
    <FlowButtons flows={flows} isReady={isReady} isBlocked={isBlocked} isProcessing={isProcessing} onStart={onStart} />
  );
}
