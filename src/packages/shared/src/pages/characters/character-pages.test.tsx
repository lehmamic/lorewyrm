import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';
import type { CharacterDraft, Choice, PluginBundle } from '@dm-tool/system-api';

import { Locale } from '../../i18n/locale';
import type { PluginHost } from '../../rule-engine/plugin-host';
import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const list = '/campaigns/campaign-1/characters';
const page = `${list}/character-1`;
const workflow = `${page}/workflow`;
const dnd = testBundle('dnd-2024');
const mausritter = testBundle('mausritter');

const empty: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {},
  entries: [],
};
const fighter: CharacterDraft = { ...empty, entries: [{ id: 'dnd-2024:class:fighter' }] };

function draftAt(stepId: string, state: CharacterDraft = empty, workflowId = 'create') {
  return workflowDraftFixture({ workflowId, stepId, state: JSON.stringify(state) });
}

function setUp(
  path: string,
  characters: CharacterFixture[],
  {
    bundle = dnd,
    host,
    locale,
    campaign = {},
  }: {
    bundle?: PluginBundle;
    host?: Partial<PluginHost>;
    locale?: Locale;
    campaign?: Partial<Record<string, unknown>>;
  } = {},
) {
  const { onMutation, calls, fail } = createCharacterMutations(characters, empty);
  const campaigns = [
    campaignFixture({
      ruleSystem: { __typename: 'RuleSystem', id: bundle.manifest.id, name: 'Rules' },
      rulePlugin: rulePluginFixture(bundle),
      characters,
      ...campaign,
    }),
  ];
  const app = renderApp({
    path,
    locale,
    createPluginHost: () => createTestPluginHost([], host),
    fetchGraphQL: createFixtureApi({ campaigns, onMutation }),
  });

  return { ...app, user: userEvent.setup(), calls, fail, saves: () => calls.filter(isSave).map(({ input }) => input) };
}

function isSave({ name }: { name: string }) {
  return name === 'saveCharacterDraft';
}

function stateOf(save: { state?: string } | undefined) {
  return JSON.parse(save!.state!) as CharacterDraft;
}

describe('CampaignCharactersPage', () => {
  it('shows the characters and continues a draft', async () => {
    const { container, user, router } = setUp(list, [
      characterFixture(),
      characterFixture({ id: 'character-2', name: 'Aria', status: 'READY', state: '{}', draft: null }),
    ]);

    const characters = await screen.findByRole('list', { name: 'Characters' });
    const [draft, ready] = within(characters).getAllByRole('listitem');
    expect(draft).toHaveTextContent('Unnamed character');
    expect(draft).toHaveTextContent('In creation');
    expect(ready).toHaveTextContent('Aria');
    expect(within(ready!).queryByRole('link', { name: /Continue/ })).not.toBeInTheDocument();
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Characters' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);

    await user.click(within(draft!).getByRole('link', { name: 'Continue Unnamed character' }));
    expect(router.state.location.pathname).toBe(workflow);
  });

  it('creates a character and opens the first step', async () => {
    const { user, router, calls } = setUp(list, []);

    await user.click(await screen.findByRole('button', { name: 'Create character' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Class' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(workflow);
    expect(calls[0]).toEqual({
      name: 'startCharacter',
      input: { campaignId: 'campaign-1', workflowId: 'create' },
    });
  });

  it('explains why no character can be created', async () => {
    setUp(list, [], { bundle: testBundle('shadowrun-6') });

    expect(await screen.findByText(/cannot create characters yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create character' })).not.toBeInTheDocument();
  });

  it('deletes at once and restores on undo', async () => {
    const { user, calls } = setUp(list, [characterFixture({ name: 'Aria' })]);

    await user.click(await screen.findByRole('button', { name: 'Delete Aria' }));
    expect(await screen.findByText('Deleted Aria')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Aria' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('link', { name: 'Aria' })).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['deleteCharacter', 'restoreCharacter']);
  });

  it('gives no way to change the character of someone else', async () => {
    setUp(list, [characterFixture({ name: 'Aria', viewerCanEdit: false })]);

    expect(await screen.findByRole('link', { name: 'Aria' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Aria' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Continue/ })).not.toBeInTheDocument();
  });
});

describe('CharacterPage', () => {
  it('shows the sheet of a finished character', async () => {
    const { container } = setUp(page, [
      characterFixture({ name: 'Aria', status: 'READY', state: JSON.stringify(fighter), draft: null }),
    ]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent('Armor Class');
    expect(screen.queryByRole('link', { name: 'Continue' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('offers to continue an open draft', async () => {
    setUp(page, [characterFixture({ draft: draftAt('background', fighter) })]);

    expect(await screen.findByText('This character is not finished yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', workflow);
  });

  it('starts a flow of the plugin', async () => {
    const mouse = { systemId: 'mausritter', values: {}, choices: {}, entries: [{ id: 'mausritter:body:mouse' }] };
    const { user, router, calls } = setUp(
      page,
      [characterFixture({ ruleSystemId: 'mausritter', status: 'READY', state: JSON.stringify(mouse), draft: null })],
      { bundle: mausritter },
    );

    await user.click(await screen.findByRole('button', { name: 'Rest' }));

    expect(await screen.findByRole('radio', { name: 'Short rest' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(workflow);
    expect(calls[0]?.input).toEqual({ id: 'character-1', workflowId: 'rest' });
  });

  it('shows not found for an unknown character', async () => {
    setUp(`${list}/unknown`, []);

    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
  });

  it('says when the campaign has no plugin', async () => {
    setUp(page, [characterFixture()], { campaign: { rulePlugin: null } });

    expect(await screen.findByText('The rule system of this campaign has no plugin')).toBeInTheDocument();
  });
});

describe('CharacterWorkflowPage', () => {
  it('resumes an interrupted creation at its step with its choices', async () => {
    const characters = [characterFixture()];
    const first = setUp(workflow, characters);

    await first.user.click(await screen.findByRole('radio', { name: /Fighter/ }));
    await first.user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Background' })).toHaveFocus();
    await waitFor(() => expect(first.saves().at(-1)?.stepId).toBe('background'));
    first.unmount();

    const { user } = setUp(workflow, characters);
    expect(await screen.findByRole('heading', { level: 2, name: 'Background' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Class/ }));
    expect(await screen.findByRole('radio', { name: /Fighter/ })).toBeChecked();
  });

  it('saves the last input when the page is left', async () => {
    const { user, saves, router } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    expect(saves()).toEqual([]);
    await router.navigate('/campaigns');

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(stateOf(saves()[0]).entries).toEqual([{ id: 'dnd-2024:class:wizard' }]);
  });

  it('saves the last input when the tab is closed', async () => {
    const { user, saves } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    window.dispatchEvent(new Event('pagehide'));

    await waitFor(() => expect(saves()).toHaveLength(1));
  });

  it('saves a moment after a change and says so', async () => {
    const { user, saves } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));

    expect(await screen.findByText('Saved', undefined, { timeout: autosaveDelay * 4 })).toBeInTheDocument();
    expect(saves()).toHaveLength(1);
  });

  it('keeps the input after a failed save and sends it with the next change', async () => {
    const { user, saves, fail } = setUp(workflow, [characterFixture()]);
    fail.set('saveCharacterDraft', 'No connection.');

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    expect(await screen.findByText(/^Could not save/, undefined, { timeout: autosaveDelay * 4 })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Wizard/ })).toBeChecked();

    fail.clear();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(stateOf(saves().at(-1)).entries).toEqual([{ id: 'dnd-2024:class:wizard' }]);
  });

  it('shows and focuses what is missing and stays on the step', async () => {
    const { container, user } = setUp(workflow, [characterFixture()]);

    await user.click(await screen.findByRole('button', { name: 'Next' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Choose a class.');
    expect(alert).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2, name: 'Class' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows an issue next to the value it names and goes back without a check', async () => {
    const { user } = setUp(workflow, [
      characterFixture({ draft: draftAt('abilities', { ...fighter, values: { ...fighter.values, str: 2 } }) }),
    ]);

    await user.click(await screen.findByRole('button', { name: 'Next' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('spinbutton', { name: 'Strength' })).toHaveAccessibleDescription(/between 3 and 20/);

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Background' })).toBeInTheDocument();
  });

  it('drops the skills of a class that is replaced', async () => {
    const chosen = {
      ...fighter,
      choices: { 'dnd-2024:class:fighter#skills': { entries: ['dnd-2024:skill:athletics'] } },
    };
    const { user, saves } = setUp(workflow, [characterFixture({ draft: draftAt('class', chosen) })]);

    await user.click(await screen.findByRole('radio', { name: /Wizard/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => expect(saves().length).toBeGreaterThan(0));
    expect(stateOf(saves().at(-1)).choices).toEqual({});
  });

  it('names and finishes the character', async () => {
    const { user, router, calls } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })]);

    await user.type(await screen.findByRole('textbox', { name: 'Character name' }), 'Aria');
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
    expect(calls.map(({ name }) => name)).toEqual(['saveCharacterDraft', 'completeCharacterWorkflow']);
  });

  it('asks for a name instead of finishing without one', async () => {
    const { container, user, calls } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })]);

    const name = await screen.findByRole('textbox', { name: 'Character name' });
    expect(name).toHaveAccessibleDescription('The character needs a name before you can finish.');
    expect(name).toHaveAttribute('maxlength', '120');
    await user.type(name, ' ');
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Give the character a name to finish.');
    expect(alert).toHaveFocus();
    expect(name).toBeInvalid();
    expect(calls.map((call) => call.name)).not.toContain('completeCharacterWorkflow');
    await expectNoAxeViolations(container);
  });

  it('gives a value back as it was before the flow when its roll is cleared', async () => {
    const roll: Choice = { id: 'strength', type: 'roll', dice: '1d1+1', targets: ['str'], arrange: 'free' };
    const bundle: PluginBundle = {
      ...mausritter,
      pack: {
        ...mausritter.pack,
        values: { ...mausritter.pack.values, str: { label: { en: 'Strength' }, default: 3 } },
        workflows: [
          {
            id: 'rest',
            kind: 'rest',
            label: { en: 'Rest' },
            steps: [{ id: 'recover', kind: 'choices', label: { en: 'Recover' }, choices: [roll] }],
          },
        ],
      },
    };
    const before: CharacterDraft = { systemId: 'mausritter', values: { str: 9 }, choices: {}, entries: [] };
    const { user, saves } = setUp(
      workflow,
      [
        characterFixture({
          ruleSystemId: 'mausritter',
          name: 'Pip',
          status: 'READY',
          state: JSON.stringify(before),
          draft: draftAt(
            'recover',
            { ...before, values: { str: 2 }, choices: { 'rest#strength': { rolls: [2], assign: { str: 2 } } } },
            'rest',
          ),
        }),
      ],
      { bundle },
    );

    await user.click(await screen.findByRole('button', { name: 'Roll 1d1+1 again' }));

    await waitFor(() => expect(saves()).toHaveLength(1), { timeout: autosaveDelay * 4 });
    expect(stateOf(saves()[0]).values).toEqual({ str: 9 });
  });

  it('shows why the server does not finish the character', async () => {
    const { user, fail } = setUp(workflow, [characterFixture({ draft: draftAt('review', fighter) })]);
    fail.set('completeCharacterWorkflow', 'Choose a background.');

    await user.type(await screen.findByRole('textbox', { name: 'Character name' }), 'Aria');
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('Choose a background.')).toBeInTheDocument();
  });

  it('starts at the first step when the plugin no longer has the saved one', async () => {
    setUp(workflow, [characterFixture({ draft: draftAt('gone', fighter) })]);

    expect(await screen.findByRole('heading', { level: 2, name: 'Class' })).toBeInTheDocument();
    expect(await screen.findByRole('radio', { name: /Fighter/ })).toBeChecked();
  });

  it('explains a changed rule system and a flow that is gone', async () => {
    const changed = setUp(workflow, [characterFixture({ ruleSystemId: 'mausritter' })]);
    expect(await screen.findByText('This character belongs to another rule system')).toBeInTheDocument();
    changed.unmount();

    setUp(workflow, [characterFixture({ draft: draftAt('class', empty, 'gone') })]);
    expect(await screen.findByText('The rule system no longer offers this flow')).toBeInTheDocument();
  });

  it('offers everything when the plugin cannot narrow a step down', async () => {
    const options = vi.fn(() => Promise.reject(new Error('broken')));
    setUp(workflow, [characterFixture()], { host: { options } });

    expect(await screen.findByText('The rule system could not narrow down this step')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Fighter/ })).toBeInTheDocument();
  });

  it('opens the sheet when nothing is open', async () => {
    const { router } = setUp(workflow, [
      characterFixture({ status: 'READY', state: JSON.stringify(fighter), draft: null }),
    ]);

    await waitFor(() => expect(router.state.location.pathname).toBe(page));
  });

  it('shows the flow in German', async () => {
    setUp(workflow, [characterFixture()], { locale: Locale.German });

    expect(await screen.findByRole('heading', { level: 1, name: 'Charakter erstellen' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Weiter' })).toBeInTheDocument();
  });
});
