import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { CharacterDraft, StepIssue, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { packFind } from '../rule-engine/pack-find';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { deferred } from '../test/deferred';
import { Providers } from '../test/render-app';
import { createTestPluginHost } from '../test/test-plugin-host';
import { useStepProgress } from './use-step-progress';
import { wizardSteps } from './visible-steps';

const step = (id: string, kind: WorkflowStep['kind'] = 'choices'): WorkflowStep => ({ id, kind, label: { en: id } });
const workflow: Workflow = {
  id: 'create',
  kind: 'create',
  label: { en: 'Create' },
  steps: [step('class'), step('origin'), step('spells'), step('review', 'review')],
};
const character: CharacterDraft = { systemId: 'demo', values: {}, choices: {}, entries: [] };
const steps = wizardSteps(workflow, character);
const at = (id: string) => steps.find((candidate) => candidate.id === id)!;

function setUp(stepId: string, answers: Record<string, StepIssue[] | Error> = {}) {
  const host = createTestPluginHost({
    validateStep: async (_, request) => {
      const answer = answers[request.step] ?? [];
      if (answer instanceof Error) {
        throw answer;
      }
      return answer;
    },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Providers>
      <PluginHostProvider createPluginHost={() => host}>{children}</PluginHostProvider>
    </Providers>
  );
  return renderHook(
    () =>
      useStepProgress({
        pluginId: 'demo@1.0.0',
        workflow,
        steps,
        step: at(stepId),
        name: 'Ada',
        character,
        find: packFind(() => null, {}),
      }),
    { wrapper },
  ).result;
}

const missing = (more: Partial<StepIssue> = {}): StepIssue => ({ code: 'missing', message: 'Choose.', ...more });

describe('useStepProgress', () => {
  it('makes no claim about a step that cannot be checked, and keeps the others', async () => {
    const progress = setUp('class', { class: [missing()], origin: new Error('no class'), spells: [missing()] });

    await waitFor(() => expect(progress.current.openCountOf(at('class'))).toBe(1));
    expect(progress.current.openCountOf(at('spells'))).toBe(1);
    expect(progress.current.isChecked(at('spells'))).toBe(true);
    expect(progress.current.isChecked(at('origin'))).toBe(false);
    expect(progress.current.openCountOf(at('origin'))).toBe(0);
  });

  it('does not finish when a step cannot be checked', async () => {
    const progress = setUp('class', { spells: new Error('no class') });
    await waitFor(() => expect(progress.current.isChecked(at('class'))).toBe(true));

    await expect(progress.current.isComplete()).rejects.toThrow('no class');
  });

  it('counts a choice, a value and a code once each', async () => {
    const progress = setUp('class', {
      class: [
        missing({ choice: 'create#a' }),
        missing({ choice: 'create#a', code: 'other' }),
        missing({ value: 'str' }),
        missing({ value: 'str', code: 'other' }),
        missing(),
        missing(),
      ],
    });

    await waitFor(() => expect(progress.current.openCountOf(at('class'))).toBe(3));
  });

  it('leaves only the step it jumps from, until the last step is reached', async () => {
    const progress = setUp('class');
    await waitFor(() => expect(progress.current.isChecked(at('class'))).toBe(true));

    act(() => progress.current.reach('spells'));
    expect(steps.filter(progress.current.isLeft).map(({ id }) => id)).toEqual(['app.name', 'class']);

    act(() => progress.current.reach('review'));
    expect(steps.every(progress.current.isLeft)).toBe(true);
  });

  it('does not know whether another character is complete until every step is checked again', async () => {
    let answer = Promise.resolve([missing()]);
    const host = createTestPluginHost({ validateStep: () => answer });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <Providers>
        <PluginHostProvider createPluginHost={() => host}>{children}</PluginHostProvider>
      </Providers>
    );
    const { result, rerender } = renderHook(
      (made: CharacterDraft) =>
        useStepProgress({
          pluginId: 'demo@1.0.0',
          workflow,
          steps,
          step: at('review'),
          name: 'Ada',
          character: made,
          find: packFind(() => null, {}),
        }),
      { wrapper, initialProps: character },
    );
    await waitFor(() => expect(result.current.readiness).toBe('open'));

    const checked = deferred<StepIssue[]>();
    answer = checked.promise;
    rerender({ ...character, choices: { 'create#a': { options: ['a'] } } });
    expect(result.current.readiness).toBe('unknown');
    expect(result.current.openCountOf(at('class'))).toBe(1);

    checked.resolve([]);
    await waitFor(() => expect(result.current.readiness).toBe('complete'));
  });

  it('has left what stands before the step where a draft opens again', async () => {
    const progress = setUp('spells');
    await waitFor(() => expect(progress.current.isChecked(at('class'))).toBe(true));

    expect(steps.filter(progress.current.isLeft).map(({ id }) => id)).toEqual(['app.name', 'class', 'origin']);
  });
});
