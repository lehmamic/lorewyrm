import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { expect, it, vi } from 'vitest';

import { useServerWorkflowSaving } from '../characters/use-server-workflow-saving';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import { packFind } from '../rule-engine/pack-find';
import { characterFixture, createFixtureApi } from '../test/api-fixtures';
import { useWorkflowDraft } from './use-workflow-draft';

it('sends the version it was opened with after a refresh brought a newer one', async () => {
  const onMutation = vi.fn(() => ({ saveCharacterDraft: { character: characterFixture(), errors: null } }));
  const environment = createRelayEnvironment(createFixtureApi({ onMutation }));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RelayEnvironmentProvider environment={environment}>{children}</RelayEnvironmentProvider>
  );
  const character = { systemId: 'dnd-2024', level: 1, values: {}, choices: {}, entries: [] };
  const find = packFind(() => null, {});
  const { result, rerender } = renderHook(
    ({ stateVersion }) =>
      useWorkflowDraft(
        useServerWorkflowSaving('character-1', stateVersion, 'en', 1),
        { stepId: 'class', name: '', character, startValues: {} },
        'class',
        find,
      ),
    { wrapper, initialProps: { stateVersion: '1.0.0' } },
  );

  rerender({ stateVersion: '1.1.0' });
  act(() => result.current.goTo('background'));

  await waitFor(() =>
    expect(onMutation).toHaveBeenCalledWith('useSaveCharacterDraftMutation', {
      input: expect.objectContaining({ stepId: 'background', stateVersion: '1.0.0' }) as unknown,
    }),
  );
});
