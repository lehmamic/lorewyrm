import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import { type CharacterDraft, pluginKey } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { characterForWorkflow, keptChoicesOf } from './local/character-state';
import { StepInputsProvider } from './step-inputs';
import { WorkflowRunner } from './workflow-runner';

const weaver = 'charm-loom:calling:weaver';
const skillKey = 'charm-loom:charm:echo#skill';
const colorKey = (level: number) => `charm-loom:charm:kindle#color-charms-${level}`;
const charms = (...ids: string[]) => ({ entries: ids.map((id) => `charm-loom:charm:${id}`) });
const skill = (id: string) => ({ entries: [`charm-loom:skill:${id}`] });
const color = (id: string) => ({ options: [id] });

const gifts = { [`${weaver}#gift`]: { options: ['bell', 'spool'] } };
const finishedWith = (choices: CharacterDraft['choices']): CharacterDraft => ({
  systemId: 'charm-loom',
  level: 1,
  values: {},
  choices: { ...gifts, ...choices },
  entries: [{ id: weaver }],
});

async function setUp(character: CharacterDraft, workflowId: 'create' | 'level-up' = 'create') {
  const bundle = testBundle('charm-loom');
  const workflow = bundle.pack.workflows!.find(({ id }) => id === workflowId)!;
  const host = createTestPluginHost([bundle]);
  const isCreation = workflowId === 'create';
  let saved = isCreation ? character : characterForWorkflow(character, workflow);
  const { container } = render(
    <Providers>
      <PluginHostProvider createPluginHost={() => host}>
        <StepInputsProvider value={isCreation ? {} : { kept: keptChoicesOf(character, workflow) }}>
          <WorkflowRunner
            saving={{
              saveDraft: ({ state }) => {
                saved = JSON.parse(state) as CharacterDraft;
                return Promise.resolve();
              },
              complete: () => Promise.resolve(),
              autosaveDelay: 0,
            }}
            workflow={workflow}
            pack={bundle.pack}
            pluginId={pluginKey(bundle.manifest)}
            name="Ilva"
            savedStepId="charms"
            character={saved}
            finished={isCreation ? null : character}
          />
        </StepInputsProvider>
      </PluginHostProvider>
    </Providers>,
  );
  await screen.findAllByRole('checkbox', { name: 'Echo' });
  return { user: userEvent.setup(), container, choices: () => saved.choices };
}

const card = (name: string, group = /^Charms/) =>
  within(screen.getAllByRole('group', { name: group })[0]!).findByRole('checkbox', { name });

async function openRow(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  const row = await screen.findByRole('button', { name });
  if (row.getAttribute('aria-expanded') !== 'true') {
    await user.click(row);
  }
}

describe('an option that can be picked again in one choice', () => {
  it('is picked twice in the creation, each pick with its own choice, and unpicked one at a time', async () => {
    const { user, container, choices } = await setUp(finishedWith({}));
    expect(screen.queryByRole('checkbox', { name: 'Echo (2)' })).not.toBeInTheDocument();

    await user.click(await card('Echo'));
    await user.click(await card('Echo (2)'));
    expect(await card('Echo (2)')).toBeChecked();
    // The limit of the plugin allows two
    expect(screen.queryByRole('checkbox', { name: 'Echo (3)' })).not.toBeInTheDocument();

    await openRow(user, /^Echo/);
    const [first, second] = await Promise.all([
      screen.findByRole('group', { name: 'Skill of the echo' }),
      screen.findByRole('group', { name: 'Skill of the echo (2)' }),
    ]);
    await user.click(within(first).getByRole('radio', { name: 'Singing' }));
    await user.click(within(second).getByRole('radio', { name: 'Climbing' }));
    await waitFor(() =>
      expect(choices()).toMatchObject({ [skillKey]: skill('singing'), [`${skillKey}@2`]: skill('climbing') }),
    );
    expect(await card('Echo')).toHaveAccessibleDescription(/Singing/);
    expect(await card('Echo (2)')).toHaveAccessibleDescription('Climbing');
    await expectNoAxeViolations(container);

    await user.click(await card('Echo'));

    await waitFor(() =>
      expect(choices()).toEqual({
        ...gifts,
        [`${weaver}#charms-1`]: charms('echo'),
        [skillKey]: skill('climbing'),
      }),
    );
    expect(await card('Echo')).toBeChecked();
    expect(await card('Echo (2)')).not.toBeChecked();
  });

  it('offers no second pick of an option that the plugin does not name', async () => {
    const { user } = await setUp(finishedWith({}));

    await user.click(await card('Lantern'));

    expect(await card('Lantern')).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Lantern (2)' })).not.toBeInTheDocument();
  });

  it('works for a fixed option with a choice of its own', async () => {
    const { user, choices } = await setUp({ ...finishedWith({}), choices: {} });
    const gift = /^Gifts/;

    await user.click(await card('Glass pearl', gift));
    await user.click(await card('Glass pearl (2)', gift));
    await user.click(
      within(await screen.findByRole('group', { name: 'Color of the pearl' })).getByRole('radio', { name: 'Amber' }),
    );
    await user.click(
      within(await screen.findByRole('group', { name: 'Color of the pearl (2)' })).getByRole('radio', { name: 'Jade' }),
    );
    await user.click(await card('Glass pearl', gift));

    await waitFor(() =>
      expect(choices()).toEqual({
        [`${weaver}#gift`]: { options: ['pearl'] },
        [`${weaver}#pearl-color`]: { options: ['jade'] },
      }),
    );
  });

  it('is taken for both new picks of a level-up', async () => {
    const { user, choices } = await setUp(
      finishedWith({ [`${weaver}#charms-1`]: charms('mist', 'ward', 'lantern') }),
      'level-up',
    );

    await user.click(await card('Kindle'));
    await user.click(await card('Kindle (2)'));

    await waitFor(() => expect(choices()[`${weaver}#charms-2`]).toEqual(charms('kindle', 'kindle')));
    expect(await screen.findByRole('group', { name: 'Color of the spark (2)' })).toBeInTheDocument();
  });

  it('gives back one earlier pick at a level-up and keeps the choices of the other', async () => {
    const { user, choices } = await setUp(
      finishedWith({
        [`${weaver}#charms-1`]: charms('echo', 'kindle', 'echo'),
        [skillKey]: skill('singing'),
        [`${skillKey}@2`]: skill('climbing'),
        [colorKey(1)]: color('gold'),
      }),
      'level-up',
    );
    expect(await card('Echo (2)')).toBeChecked();

    await user.click(await card('Echo'));
    await waitFor(() =>
      expect(choices()).toEqual({
        ...gifts,
        [`${weaver}#charms-1`]: charms('echo', 'kindle'),
        [skillKey]: skill('climbing'),
        [colorKey(1)]: color('gold'),
      }),
    );

    // The same charm again is no other choice than before
    await user.click(await card('Echo (2)'));
    await waitFor(() =>
      expect(choices()).toMatchObject({ [skillKey]: skill('singing'), [`${skillKey}@2`]: skill('climbing') }),
    );
    expect(screen.queryByRole('group', { name: /^Skill of the echo/ })).not.toBeInTheDocument();
  });

  it('keeps the choices that the plugin names itself with their pick, also over two levels', async () => {
    const { user, choices } = await setUp(
      finishedWith({
        [`${weaver}#charms-1`]: charms('kindle', 'mist', 'kindle'),
        [colorKey(1)]: color('gold'),
        [`${colorKey(1)}@2`]: color('violet'),
      }),
      'level-up',
    );
    await user.click(await card('Kindle (3)'));
    await openRow(user, /^Kindle/);
    const third = (await screen.findAllByRole('group', { name: 'Color of the spark' }))[0]!;
    await user.click(within(third).getByRole('radio', { name: 'White' }));
    await waitFor(() => expect(choices()[colorKey(2)]).toEqual(color('white')));

    await user.click(await card('Kindle'));

    await waitFor(() =>
      expect(choices()).toEqual({
        ...gifts,
        [`${weaver}#charms-1`]: charms('kindle', 'mist'),
        [`${weaver}#charms-2`]: charms('kindle'),
        [colorKey(1)]: color('violet'),
        [colorKey(2)]: color('white'),
      }),
    );
  });
});
