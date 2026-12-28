import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { characterFixture, createFixtureApi, workflowDraftFixture } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const ledger: CharacterDraft = {
  systemId: 'salt-ledger',
  level: 1,
  values: { grit: 2 },
  choices: {},
  entries: [{ id: 'salt-ledger:kin:pitfolk' }],
};
const slow = { timeout: autosaveDelay * 4 };

function setUp(state: CharacterDraft) {
  const rulePlugin = rulePluginFixture(testBundleWithPackEntries('salt-ledger'));
  const characters = [
    characterFixture({
      rulePlugin,
      currentCampaign: null,
      assignments: [],
      ruleSystem: { __typename: 'RuleSystem', id: 'salt-ledger', name: 'Salt Ledger' },
      draft: workflowDraftFixture({ stepId: 'person', state: JSON.stringify(state) }),
    }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, ledger, rulePlugin);
  const app = renderApp({
    path: '/characters/character-1/workflow',
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [],
      characters,
      onMutation,
    }),
  });
  const lastState = () => {
    const saved = calls.filter(({ name }) => name === 'saveCharacterDraft').at(-1);
    return saved ? (JSON.parse(saved.input.state!) as CharacterDraft) : null;
  };

  return { ...app, user: userEvent.setup(), lastState };
}

describe('A text step with choices', () => {
  it('asks them beside its fields, marks what is optional and shows the pick in the summary', async () => {
    const { container, user, lastState } = setUp(ledger);

    const tide = await screen.findByRole('group', { name: 'Birth tide' });
    expect(within(tide).getByText('Born while the water came in.')).toBeInTheDocument();
    expect(tide).not.toHaveAccessibleDescription(/Optional/);
    expect(screen.getByRole('group', { name: 'Keepsake' })).toHaveAccessibleDescription('Optional');
    expect(screen.getByRole('textbox', { name: 'Eye colour' })).toHaveAccessibleDescription('Optional');
    await expectNoAxeViolations(container);

    await user.click(within(tide).getByRole('radio', { name: 'Flood' }));
    await waitFor(() => expect(lastState()?.choices).toEqual({ 'create#tide': { options: ['flood'] } }), slow);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    const summary = await screen.findByRole('region', { name: 'About you' });
    expect(within(summary).getByText('Birth tide')).toBeInTheDocument();
    expect(within(summary).getByText('Flood')).toBeInTheDocument();
  });
});
