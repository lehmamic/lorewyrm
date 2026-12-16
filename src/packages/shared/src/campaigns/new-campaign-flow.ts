import { emptyWorldDraft, isWorldDraftValid, type WorldDraft, WorldDraftKind } from '../worlds/world-draft';
import { type CampaignBasicsDraft, emptyCampaignBasics, isCampaignBasicsValid } from './campaign-basics-draft';
import { emptyParty, type PartyDraft } from './party-draft';
import { byArrangement, isRhythmValid, type RhythmDraft } from './rhythm-draft';

export const NewCampaignStep = {
  World: 'world' as NewCampaignStep,
  Basics: 'basics' as NewCampaignStep,
  Party: 'party' as NewCampaignStep,
  Rhythm: 'rhythm' as NewCampaignStep,
};
export type NewCampaignStep = 'world' | 'basics' | 'party' | 'rhythm';

export const newCampaignSteps: NewCampaignStep[] = Object.values(NewCampaignStep);

export const WorldChoice = {
  Existing: 'existing' as WorldChoice,
  New: 'new' as WorldChoice,
};
export type WorldChoice = 'existing' | 'new';

export type ExistingWorld = {
  id: string;
  kind: string;
  ruleSystemId: string | null;
};

export type NewCampaignState = {
  step: NewCampaignStep;
  worldChoice: WorldChoice;
  worldId: string | null;
  newWorld: WorldDraft;
  basics: CampaignBasicsDraft;
  party: PartyDraft;
  rhythm: RhythmDraft;
};

export type NewCampaignAction =
  | { type: 'goTo'; step: NewCampaignStep }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'chooseWorld'; choice: WorldChoice }
  | { type: 'selectWorld'; world: ExistingWorld }
  | { type: 'changeNewWorld'; world: WorldDraft }
  | { type: 'changeBasics'; basics: CampaignBasicsDraft }
  | { type: 'changeParty'; party: PartyDraft }
  | { type: 'changeRhythm'; rhythm: RhythmDraft };

export function initialNewCampaignState(options: {
  defaultRuleSystemId: string;
  worlds: ReadonlyArray<ExistingWorld>;
  preselectedWorldId?: string | null;
}): NewCampaignState {
  const preselected = options.worlds.find((world) => world.id === options.preselectedWorldId);
  const hasWorlds = options.worlds.length > 0;
  const basics = emptyCampaignBasics(preselected?.ruleSystemId ?? options.defaultRuleSystemId);

  return {
    step: preselected ? NewCampaignStep.Basics : NewCampaignStep.World,
    worldChoice: hasWorlds ? WorldChoice.Existing : WorldChoice.New,
    worldId: preselected?.id ?? null,
    newWorld: emptyWorldDraft(options.defaultRuleSystemId),
    basics,
    party: emptyParty,
    rhythm: byArrangement,
  };
}

export function lockedRuleSystemId(state: NewCampaignState, worlds: ReadonlyArray<ExistingWorld>): string | null {
  if (state.worldChoice === WorldChoice.New) {
    return state.newWorld.kind === WorldDraftKind.OfficialSetting ? state.newWorld.ruleSystemId : null;
  }

  const world = worlds.find((candidate) => candidate.id === state.worldId);

  return world?.kind === WorldDraftKind.OfficialSetting ? world.ruleSystemId : null;
}

export function isStepValid(state: NewCampaignState, step: NewCampaignStep): boolean {
  switch (step) {
    case NewCampaignStep.World:
      return state.worldChoice === WorldChoice.Existing ? state.worldId !== null : isWorldDraftValid(state.newWorld);
    case NewCampaignStep.Basics:
      return isCampaignBasicsValid(state.basics);
    case NewCampaignStep.Party:
      return true;
    default:
      return isRhythmValid(state.rhythm);
  }
}

function withLockedRuleSystem(state: NewCampaignState, ruleSystemId: string | null): NewCampaignState {
  return ruleSystemId ? { ...state, basics: { ...state.basics, ruleSystemId } } : state;
}

export function newCampaignReducer(state: NewCampaignState, action: NewCampaignAction): NewCampaignState {
  const index = newCampaignSteps.indexOf(state.step);

  switch (action.type) {
    case 'goTo':
      return newCampaignSteps.indexOf(action.step) < index ? { ...state, step: action.step } : state;
    case 'next':
      return isStepValid(state, state.step) && index < newCampaignSteps.length - 1
        ? { ...state, step: newCampaignSteps[index + 1] }
        : state;
    case 'back':
      return index > 0 ? { ...state, step: newCampaignSteps[index - 1] } : state;
    case 'chooseWorld':
      return withLockedRuleSystem(
        { ...state, worldChoice: action.choice },
        action.choice === WorldChoice.New && state.newWorld.kind === WorldDraftKind.OfficialSetting
          ? state.newWorld.ruleSystemId
          : null,
      );
    case 'selectWorld':
      return withLockedRuleSystem(
        { ...state, worldId: action.world.id },
        action.world.kind === WorldDraftKind.OfficialSetting ? action.world.ruleSystemId : null,
      );
    case 'changeNewWorld':
      return withLockedRuleSystem(
        { ...state, newWorld: action.world },
        action.world.kind === WorldDraftKind.OfficialSetting ? action.world.ruleSystemId : null,
      );
    case 'changeBasics':
      return { ...state, basics: action.basics };
    case 'changeParty':
      return { ...state, party: action.party };
    case 'changeRhythm':
      return { ...state, rhythm: action.rhythm };
  }
}
