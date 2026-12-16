import { describe, expect, it } from 'vitest';

import { WorldDraftKind } from '../worlds/world-draft';
import {
  initialNewCampaignState,
  isStepValid,
  newCampaignReducer,
  NewCampaignStep,
  WorldChoice,
} from './new-campaign-flow';
import { RhythmKind } from './rhythm-draft';

const eberron = { id: 'w-eberron', kind: WorldDraftKind.OfficialSetting, ruleSystemId: 'dnd-2024' };
const aerthos = { id: 'w-aerthos', kind: WorldDraftKind.Own, ruleSystemId: null };

describe('newCampaignReducer', () => {
  it('starts on the world step and does not advance without a world', () => {
    const state = initialNewCampaignState({ defaultRuleSystemId: 'dnd-2024', worlds: [aerthos] });

    expect(state.step).toBe(NewCampaignStep.World);
    expect(newCampaignReducer(state, { type: 'next' }).step).toBe(NewCampaignStep.World);
  });

  it('skips to the basics when a world is preselected', () => {
    const state = initialNewCampaignState({
      defaultRuleSystemId: 'dnd-2024',
      worlds: [aerthos],
      preselectedWorldId: 'w-aerthos',
    });

    expect(state.step).toBe(NewCampaignStep.Basics);
  });

  it('offers a new world when there are none yet', () => {
    const state = initialNewCampaignState({ defaultRuleSystemId: 'dnd-2024', worlds: [] });

    expect(state.worldChoice).toBe(WorldChoice.New);
  });

  it('keeps values when going back and forth', () => {
    let state = initialNewCampaignState({ defaultRuleSystemId: 'dnd-2024', worlds: [aerthos] });
    state = newCampaignReducer(state, { type: 'selectWorld', world: aerthos });
    state = newCampaignReducer(state, { type: 'next' });
    state = newCampaignReducer(state, { type: 'changeBasics', basics: { ...state.basics, name: 'The Sunken Crown' } });
    state = newCampaignReducer(state, { type: 'next' });
    state = newCampaignReducer(state, { type: 'back' });
    state = newCampaignReducer(state, { type: 'back' });

    expect(state.step).toBe(NewCampaignStep.World);
    expect(state.worldId).toBe('w-aerthos');
    expect(state.basics.name).toBe('The Sunken Crown');
  });

  it('blocks the basics without a name', () => {
    const state = initialNewCampaignState({
      defaultRuleSystemId: 'dnd-2024',
      worlds: [aerthos],
      preselectedWorldId: 'w-aerthos',
    });

    expect(isStepValid(state, NewCampaignStep.Basics)).toBe(false);
    expect(newCampaignReducer(state, { type: 'next' }).step).toBe(NewCampaignStep.Basics);
  });

  it('takes the rule system of an official setting', () => {
    let state = initialNewCampaignState({ defaultRuleSystemId: 'other', worlds: [eberron] });
    state = newCampaignReducer(state, { type: 'selectWorld', world: eberron });

    expect(state.basics.ruleSystemId).toBe('dnd-2024');
  });

  it('only jumps back to steps already passed', () => {
    const state = initialNewCampaignState({ defaultRuleSystemId: 'dnd-2024', worlds: [aerthos] });

    expect(newCampaignReducer(state, { type: 'goTo', step: NewCampaignStep.Rhythm }).step).toBe(NewCampaignStep.World);
  });

  it('requires a slot for a weekly rhythm', () => {
    const state = initialNewCampaignState({ defaultRuleSystemId: 'dnd-2024', worlds: [] });
    const weekly = { ...state, rhythm: { kind: RhythmKind.Weekly, slots: [] } };

    expect(isStepValid(weekly, NewCampaignStep.Rhythm)).toBe(false);
  });
});
