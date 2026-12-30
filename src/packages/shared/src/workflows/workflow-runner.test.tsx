import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { type CharacterDraft, pluginKey, type PluginPack, type Workflow } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { characterForWorkflow, keptChoicesOf } from './local/character-state';
import { StepInputsProvider } from './step-inputs';
import { WorkflowRunner } from './workflow-runner';

const pack: PluginPack = { entries: [{ id: 'demo:class:keeper', type: 'class', name: { en: 'Keeper' } }] };
const workflow: Workflow = {
  id: 'grow',
  kind: 'advance',
  label: { en: 'Grow' },
  steps: [
    { id: 'class', kind: 'select-entry', label: { en: 'Class' }, entries: { types: ['class'] } },
    { id: 'origin', kind: 'choices', label: { en: 'Origin' } },
    { id: 'notes', kind: 'choices', label: { en: 'Notes' } },
    { id: 'end', kind: 'choices', label: { en: 'End' } },
  ],
};

describe('the step bar', () => {
  it('calls a step done only when it was checked, and still counts the others', async () => {
    const host = createTestPluginHost({
      options: () => Promise.resolve({}),
      describeOptions: () => Promise.resolve({}),
      validateStep: async (_, { step }) => {
        if (step === 'class') {
          throw new Error('not ready');
        }
        return step === 'notes' ? [{ code: 'missing', message: 'Choose.' }] : [];
      },
    });
    render(
      <Providers>
        <PluginHostProvider createPluginHost={() => host}>
          <WorkflowRunner
            saving={{ saveDraft: () => Promise.resolve(), complete: () => Promise.resolve() }}
            workflow={workflow}
            pack={pack}
            pluginId="demo@1.0.0"
            name="Ada"
            savedStepId="end"
            character={{ systemId: 'demo', values: {}, choices: {}, entries: [{ id: 'demo:class:keeper' }] }}
            finished={null}
          />
        </PluginHostProvider>
      </Providers>,
    );

    const steps = await screen.findByRole('list', { name: 'Steps' });
    await waitFor(() => expect(within(steps).getByRole('button', { name: /^Origin/ })).toHaveTextContent('done'));
    expect(within(steps).getByRole('button', { name: /^Notes/ })).toHaveTextContent('1 open');
    expect(within(steps).getByRole('button', { name: /^Class/ })).not.toHaveTextContent('done');
  });
});

describe('a level-up that lets one of two trades rise', () => {
  const smith = 'twin-trades:trade:smith';
  const scout = 'twin-trades:trade:scout';
  const finished: CharacterDraft = {
    systemId: 'twin-trades',
    level: 3,
    values: {},
    choices: {
      [`${smith}#kit`]: { options: ['tongs-roll'] },
      [`${smith}#craft`]: { entries: ['twin-trades:craft:hinges'] },
      'level-up@1#trade': { entries: [scout] },
      [`${scout}#craft`]: { entries: ['twin-trades:craft:snares'] },
      [`${scout}#lesson`]: { options: ['stars'] },
      'level-up@2#trade': { entries: [smith] },
    },
    entries: ['folk:hillfolk', 'upbringing:mill', 'trade:smith', 'trade:scout'].map((id) => ({
      id: `twin-trades:${id}`,
    })),
  };

  it('opens the path at the third level of its trade and drops it when the other one rises', async () => {
    const user = userEvent.setup();
    const bundle = testBundle('twin-trades');
    const levelUp = bundle.pack.workflows!.find(({ id }) => id === 'level-up')!;
    const host = createTestPluginHost([bundle]);
    const inputs = { kept: keptChoicesOf(finished, levelUp) };
    let saved = characterForWorkflow(finished, levelUp);
    render(
      <Providers>
        <PluginHostProvider createPluginHost={() => host}>
          <StepInputsProvider value={inputs}>
            <WorkflowRunner
              saving={{
                saveDraft: ({ state }) => {
                  saved = JSON.parse(state) as CharacterDraft;
                  return Promise.resolve();
                },
                complete: () => Promise.resolve(),
                autosaveDelay: 0,
              }}
              workflow={levelUp}
              pack={bundle.pack}
              pluginId={pluginKey(bundle.manifest)}
              name="Tarn"
              savedStepId="trade"
              character={saved}
              finished={finished}
            />
          </StepInputsProvider>
        </PluginHostProvider>
      </Providers>,
    );
    const steps = within(await screen.findByRole('list', { name: 'Steps' }));

    await user.click(await screen.findByRole('radio', { name: /^Smith/ }));
    await user.click(await steps.findByRole('button', { name: /^New choices/ }));
    await user.click(await screen.findByRole('radio', { name: /^Bladewright/ }));
    expect(screen.queryByRole('radio', { name: /^Marsh eye/ })).not.toBeInTheDocument();
    await waitFor(() => expect(saved.choices[`${smith}#path`]).toEqual({ entries: ['twin-trades:path:bladewright'] }));

    await user.click(steps.getByRole('button', { name: /^Trade/ }));
    await user.click(await screen.findByRole('radio', { name: /^Scout/ }));

    await waitFor(() => expect(saved.choices).toEqual({ ...finished.choices, 'level-up#trade': { entries: [scout] } }));
    await waitFor(() => expect(steps.queryByRole('button', { name: /^New choices/ })).not.toBeInTheDocument());
  });
});

describe('a level-up that swaps a knack', () => {
  const trade = 'cinder-watch:calling:warden#trade';
  const drills = 'cinder-watch:calling:warden#drills';
  const tools = (...ids: string[]) => ({ entries: ids.map((id) => `cinder-watch:tool:${id}`) });
  const knack = (id: string) => ({ entries: [`cinder-watch:feature:${id}`] });
  const finished: CharacterDraft = {
    systemId: 'cinder-watch',
    level: 1,
    values: { might: 2, quickness: 1 },
    choices: { [drills]: tools('fire-hook', 'sling'), [trade]: knack('knot-lore') },
    entries: [{ id: 'cinder-watch:calling:warden' }],
  };

  it('says on the review what was swapped and puts back a change that nothing offers', async () => {
    const bundle = testBundle('cinder-watch');
    const levelUp = bundle.pack.workflows!.find(({ id }) => id === 'level-up')!;
    const host = createTestPluginHost([bundle]);
    const started = characterForWorkflow(finished, levelUp);
    let saved: CharacterDraft | undefined;
    render(
      <Providers>
        <PluginHostProvider createPluginHost={() => host}>
          <StepInputsProvider value={{ kept: keptChoicesOf(finished, levelUp) }}>
            <WorkflowRunner
              saving={{
                saveDraft: ({ state }) => {
                  saved = JSON.parse(state) as CharacterDraft;
                  return Promise.resolve();
                },
                complete: () => Promise.resolve(),
                autosaveDelay: 0,
              }}
              workflow={levelUp}
              pack={bundle.pack}
              pluginId={pluginKey(bundle.manifest)}
              name="Mira"
              savedStepId="review"
              character={{
                ...started,
                choices: { [drills]: tools('long-saw', 'sling'), [trade]: knack('ember-eye') },
              }}
              finished={finished}
            />
          </StepInputsProvider>
        </PluginHostProvider>
      </Providers>,
    );

    expect(await screen.findByText(/swapped for/)).toHaveTextContent('Knot lore swapped for Ember eye');
    await waitFor(() =>
      expect(saved?.choices).toEqual({ [drills]: finished.choices[drills], [trade]: knack('ember-eye') }),
    );
  });
});
