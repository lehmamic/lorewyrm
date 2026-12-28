import { type CharacterDraft, meetsPrerequisite, type PluginPack, type Workflow } from '@lorewyrm/plugin-api';
import { characterForWorkflow, currentStep, visibleSteps, wizardSteps } from '@lorewyrm/shared/workflows';

import { newCharacterId } from './preview-address';
import type { PreviewCharacter, PreviewDraftFile } from './protocol';

export type OpenWorkflow = { workflow: string; step: string; character: CharacterDraft };

// The character of the page, in memory only. finished is null while it is created.
export type PlayedCharacter = { finished: CharacterDraft | null; name: string | null; open: OpenWorkflow | null };

// requestedStep is the step that the address asked for.
export type Beginning = { played: PlayedCharacter; requestedStep: string | null } | { failure: string };

export function asLoaded({ draft, open }: PreviewCharacter): PlayedCharacter {
  if (!open) {
    return { finished: draft, name: null, open: null };
  }
  const { workflow, step = '', name, finished } = open;
  return { finished: finished ?? null, name: name ?? null, open: { workflow, step, character: draft } };
}

function firstStep(workflow: Workflow, character: CharacterDraft): string {
  return currentStep(visibleSteps(workflow, character), '').id;
}

function withoutPlay({ play: _, ...character }: CharacterDraft): CharacterDraft {
  return character;
}

// character is the finished one with what was played. A workflow that creates treats it as its draft.
export function started(character: CharacterDraft, name: string | null, workflow: Workflow): PlayedCharacter {
  const isCreation = workflow.kind === 'create';
  const unplayed = withoutPlay(character);
  const draft = isCreation ? unplayed : characterForWorkflow(unplayed, workflow);

  return {
    finished: isCreation ? null : character,
    name,
    open: { workflow: workflow.id, step: firstStep(workflow, draft), character: draft },
  };
}

type Requested = { workflow: string | null; step: string | null };

export function beginningOf(pack: PluginPack, source: PreviewCharacter, { workflow, step }: Requested): Beginning {
  let played = asLoaded(source);
  const requested = workflow ?? played.open?.workflow ?? null;
  if (requested === null) {
    return step === null ? { played, requestedStep: null } : { failure: `The step ${step} needs a workflow.` };
  }
  const found = pack.workflows?.find(({ id }) => id === requested);
  if (!found) {
    return { failure: `There is no workflow ${requested}.` };
  }
  if (played.open?.workflow !== requested) {
    const character = played.finished ?? source.draft;
    if (found.when && !meetsPrerequisite(found.when, character)) {
      return { failure: `The workflow ${requested} is not available to this character.` };
    }
    played = started(character, played.name, found);
  }
  const open = played.open!;
  if (step !== null) {
    if (!wizardSteps(found, open.character).some(({ id }) => id === step)) {
      return { failure: `The workflow ${requested} has no step ${step} for this character.` };
    }
    played = { ...played, open: { ...open, step } };
  } else if (open.step === '') {
    played = { ...played, open: { ...open, step: firstStep(found, open.character) } };
  }
  return { played, requestedStep: step };
}

type SavedStep = { stepId: string; character: CharacterDraft; name: string | null };

export function saved(played: PlayedCharacter, workflow: string, draft: SavedStep): PlayedCharacter {
  const { open } = played;
  // Why: the runner saves once more when it closes.
  if (open?.workflow !== workflow) {
    return played;
  }
  const { additions } = open.character;
  return {
    ...played,
    name: draft.name,
    open: { workflow, step: draft.stepId, character: { ...draft.character, ...(additions && { additions }) } },
  };
}

export function completed(played: PlayedCharacter): PlayedCharacter {
  if (!played.open) {
    return played;
  }
  const play = played.finished?.play;
  return { finished: { ...played.open.character, ...(play && { play }) }, name: played.name, open: null };
}

// A workflow that is closed keeps the character from before. A draft alone has none, its sheet cannot be calculated.
export function closed(played: PlayedCharacter, source: PreviewCharacter): PlayedCharacter | null {
  const isDraft = source.open !== undefined || source.id === newCharacterId;
  const finished = played.finished ?? (isDraft ? null : source.draft);
  return finished && { finished, name: played.name, open: null };
}

export function outputOf(
  { finished, name, open }: PlayedCharacter,
  play: CharacterDraft['play'],
): CharacterDraft | PreviewDraftFile {
  const current = finished && {
    ...withoutPlay(finished),
    ...(play && Object.keys(play).length > 0 && { play }),
  };
  if (!open) {
    return current!;
  }
  const { workflow, step, character } = open;
  return { workflow, step, ...(name !== null && { name }), character, ...(current && { finished: current }) };
}
