import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentType, useReducer } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, PluginPack, StepOptions, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { workflowDraftReducer } from '../workflow-draft';
import { ChoicesStep } from './choices-step';
import { EquipmentStep } from './equipment-step';
import { ReviewStep } from './review-step';
import { SelectEntryStep } from './select-entry-step';
import type { StepProps } from './step-props';

const pack: PluginPack = {
  entries: ['Rope', 'Lamp', 'Tent'].map((name) => ({
    id: `demo:item:${name.toLowerCase()}`,
    type: 'item',
    name: { en: name },
  })),
};

const gear: WorkflowStep = { id: 'gear', kind: 'equipment', label: { en: 'Gear' }, entries: { types: ['item'] } };
const pick: WorkflowStep = { ...gear, id: 'pick', kind: 'select-entry', label: { en: 'Keepsake' } };
const review: WorkflowStep = { id: 'review', kind: 'review', label: { en: 'Review' } };
const workflow: Workflow = { id: 'create', kind: 'create', label: { en: 'Create' }, steps: [gear, review] };

const offer: StepOptions['offer'] = {
  description: 'Pack your bag.',
  owned: [{ id: 'demo:item:tent', label: 'Tent', origin: 'Scout' }],
  options: {
    'demo:item:rope': { description: 'Ten paces', confirm: { title: 'Carry it?' } },
    'demo:item:lamp': { group: { order: 0, label: 'Light' } },
  },
  limits: [{ options: ['demo:item:rope', 'demo:item:lamp'], max: 1, reason: 'One hand is full.' }],
};

function renderStep(Step: ComponentType<StepProps>, step: WorkflowStep, options: StepOptions = { offer }) {
  let character!: CharacterDraft;
  function Harness() {
    const [state, dispatch] = useReducer(workflowDraftReducer, {
      stepId: step.id,
      name: 'Ada',
      character: { systemId: 'demo', values: {}, choices: {}, entries: [] },
      startValues: {},
    });
    character = state.character;
    return (
      <Step
        workflow={workflow}
        steps={[gear, review]}
        step={step}
        label={step.label.en}
        state={state}
        options={options}
        areOptionsCurrent
        issues={[]}
        openIssues={[]}
        optionsByStep={{ [gear.id]: { options, hasFailed: false } }}
        offered={[]}
        pack={pack}
        pluginId="demo@1.0.0"
        sheet={null}
        finished={null}
        openStep={() => undefined}
        dispatch={dispatch}
      />
    );
  }
  const { container } = render(
    <Providers>
      <PluginHostProvider
        createPluginHost={() =>
          createTestPluginHost({
            options: () => Promise.resolve(options),
            describeOptions: () => Promise.resolve({}),
          })
        }
      >
        <Harness />
      </PluginHostProvider>
    </Providers>,
  );
  return { user: userEvent.setup(), container, entries: () => character.entries.map(({ id }) => id) };
}

describe('steps with an offer state', () => {
  it('shows text, group, owned list, lock and confirmation for equipment', async () => {
    const { user, container, entries } = renderStep(EquipmentStep, gear);
    const rope = await screen.findByRole('checkbox', { name: /^Rope/ });

    expect(screen.getByText('Pack your bag.')).toBeInTheDocument();
    const tent = screen.getByRole('checkbox', { name: 'Tent' });
    expect(tent).toHaveAccessibleDescription('You already have this from Scout');
    expect(tent).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('list', { name: 'Already yours' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'More equipment: Light' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(rope);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(entries()).toEqual([]);
    await user.click(rope);
    await user.click(screen.getByRole('button', { name: 'Choose' }));
    expect(entries()).toEqual(['demo:item:rope']);

    const lamp = screen.getByRole('checkbox', { name: 'Lamp' });
    expect(lamp).toHaveAccessibleDescription('One hand is full.');
    await user.click(lamp);
    expect(entries()).toEqual(['demo:item:rope']);
  });

  it('lets the selected entry change although the limit allows one', async () => {
    const { user, entries } = renderStep(SelectEntryStep, pick);

    await user.click(await screen.findByRole('radio', { name: 'Lamp' }));
    await user.click(screen.getByRole('button', { name: 'Change Lamp' }));
    await user.click(screen.getByRole('radio', { name: 'Rope' }));
    await user.click(screen.getByRole('button', { name: 'Choose' }));

    expect(entries()).toEqual(['demo:item:rope']);
    await user.click(screen.getByRole('button', { name: 'Change Rope' }));
    expect(screen.getByRole('radio', { name: 'Tent' })).toHaveAccessibleDescription('You already have this from Scout');
  });

  it('lists what is already owned in the review', async () => {
    renderStep(ReviewStep, review);

    const summary = await screen.findByRole('region', { name: 'Gear' });
    expect(within(summary).getByText('Already yours')).toBeInTheDocument();
    expect(within(summary).getByText('Tent (Scout)')).toBeInTheDocument();
  });
});

describe('ChoicesStep', () => {
  const asked = (id: string, feature?: string) => ({
    key: `demo:item:rope#${id}`,
    ownerId: 'demo:item:rope',
    choice: {
      id,
      type: 'pick' as const,
      count: 1,
      label: { en: id },
      ...(feature && { feature }),
      options: [{ id: 'one', label: { en: 'One' }, grants: [] }],
    },
  });
  const knots = asked('Knots');
  const light = asked('Light', 'demo:item:lamp');
  const training: WorkflowStep = { ...gear, id: 'training', kind: 'choices' };

  it.each([
    { first: 'the entry of the character', choices: [knots, light], order: ['Rope', 'Lamp'] },
    { first: 'a feature', choices: [light, knots], order: ['Lamp', 'Rope'] },
  ])('starts with the block of $first when the plugin lists it first', async ({ choices, order }) => {
    renderStep(ChoicesStep, training, { choices });

    await screen.findByRole('button', { name: /^Lamp/ });
    const rows = within(screen.getByRole('group', { name: 'Features and choices' })).getAllByRole('heading');
    expect(rows.map((row) => order.find((name) => row.textContent.startsWith(name)))).toEqual(order);
  });
});
