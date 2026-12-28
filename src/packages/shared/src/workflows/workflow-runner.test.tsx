import { render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { PluginPack, Workflow } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost } from '../test/test-plugin-host';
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
