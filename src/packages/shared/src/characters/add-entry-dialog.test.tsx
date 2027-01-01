import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it, vi } from 'vitest';

import type { AdditionTermsRequest } from '@lorewyrm/plugin-api';

import { createRelayEnvironment } from '../relay/create-relay-environment';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { createFixtureApi } from '../test/api-fixtures';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundleWithPackEntries } from '../test/test-plugin-host';
import { AddEntryDialog } from './add-entry-dialog';

const cinder = testBundleWithPackEntries('cinder-watch').pack;

const additionTerms = (_: string, { entries }: AdditionTermsRequest) =>
  Promise.resolve({
    offered: true,
    entries: Object.fromEntries(
      entries.map((entry) => [
        entry,
        { ways: [{ id: 'drill', label: 'By drill', roll: { label: 'Grip', target: 10, loses: [] } }] },
      ]),
    ),
  });

function renderDialog(onSubmit = vi.fn()) {
  render(
    <Providers>
      <PluginHostProvider createPluginHost={() => createTestPluginHost({ additionTerms })}>
        <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi())}>
          <AddEntryDialog
            pack={cinder}
            pluginId="cinder"
            character={{ systemId: 'cinder', values: {}, choices: {}, entries: [] }}
            stats={{ values: {} }}
            nameOf={(entryId) => entryId}
            kinds={[{ id: 'tool', label: { en: 'Tool' }, from: { types: ['tool'] }, terms: true }]}
            has={new Set()}
            isProcessing={false}
            refusal={null}
            onSubmit={onSubmit}
            onClose={() => {}}
            onReturnFocus={() => {}}
          />
        </RelayEnvironmentProvider>
      </PluginHostProvider>
    </Providers>,
  );
  return onSubmit;
}

describe('the roll total of a way', () => {
  it('counts while typing, so Add and Enter work before the field is left', async () => {
    const onSubmit = renderDialog();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('radio', { name: /Fire hook/ }));

    const total = await screen.findByRole('spinbutton', { name: /Roll total/ });
    await user.type(total, '12');
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled();
    await user.type(total, '{Enter}');

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ way: 'drill', rollTotal: 12 }), []);
  });

  it('takes no fraction as a total', async () => {
    renderDialog();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('radio', { name: /Fire hook/ }));

    await user.type(await screen.findByRole('spinbutton', { name: /Roll total/ }), '12.5');
    await user.tab();

    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  });
});
