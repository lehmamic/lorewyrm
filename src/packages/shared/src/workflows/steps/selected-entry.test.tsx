import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { Entry, OptionDescriptions, PluginPack } from '@lorewyrm/plugin-api';

import type { PluginHost } from '../../rule-engine/plugin-host';
import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { createRuleEntries } from '../../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../../rule-engine/rule-entries/rule-entries-context';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { SelectedEntry } from './selected-entry';

const pluginId = 'demo@1.0.0';
const guard: Entry = { id: 'demo:calling:guard', type: 'calling', name: { en: 'Guard' } };
const watch: Entry = {
  id: 'demo:feature:watch',
  type: 'feature',
  name: { en: 'Long watch' },
  description: { en: 'You sleep lightly.' },
};
const bare: Entry = { id: 'demo:feature:hook', type: 'feature', name: { en: 'Fire hook' } };
const closed: Entry = { id: 'demo:feature:hidden', type: 'feature', name: { en: 'Hidden oath' } };

const answers: OptionDescriptions = {
  [guard.id]: { features: [watch.id, bare.id, closed.id, 'demo:feature:gone'] },
  [bare.id]: { subtitle: 'Pulls burning thatch', facts: [{ label: 'Reach', text: 'Long' }] },
};

async function setUp(more: Partial<Entry> = {}, described: OptionDescriptions = answers) {
  const shown: PluginPack = { entries: [{ ...guard, ...more }, watch, bare] };
  const describeOptions = vi.fn<PluginHost['describeOptions']>(async (_, { entries }) =>
    Object.fromEntries(entries.flatMap((id) => (described[id] ? [[id, described[id]]] : []))),
  );
  const entries = createRuleEntries(
    shown,
    {
      byFilter: async () => [],
      byIds: async (ids) => (ids.includes(closed.id) ? [{ entry: closed, isOpen: false, isInCompendium: true }] : []),
    },
    new Map(),
    pluginId,
  );
  const { container } = render(
    <Providers>
      <PluginHostProvider createPluginHost={() => createTestPluginHost({ describeOptions })}>
        <RuleEntriesContext value={entries}>
          <SelectedEntry entryId={guard.id} pack={shown} pluginId={pluginId} />
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
  await screen.findByRole('button', { name: 'Long watch' });

  return { container, describeOptions, user: userEvent.setup() };
}

describe('SelectedEntry', () => {
  it('lists every feature and explains one without a text through the plugin', async () => {
    const { user, container } = await setUp();

    await waitFor(() =>
      expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
        'Long watch',
        'Fire hook',
        'Hidden oath',
      ]),
    );

    await user.click(screen.getByRole('button', { name: 'Fire hook' }));

    expect(await screen.findByText('Pulls burning thatch')).toBeInTheDocument();
    expect(screen.getByRole('definition')).toHaveTextContent('Long');
    await expectNoAxeViolations(container);
  });

  it('does not explain a closed feature and does not ask the plugin about it', async () => {
    const { user, describeOptions } = await setUp();

    await user.click(await screen.findByRole('button', { name: 'Hidden oath' }));

    expect(await screen.findByText('This entry is not available.')).toBeInTheDocument();
    expect(describeOptions.mock.calls.flatMap(([, { entries }]) => entries)).not.toContain(closed.id);
  });

  it('keeps a text that may repeat the facts behind a button when the entry has no summary', async () => {
    const { user } = await setUp(
      { description: { en: '## Duty\n\nThe guard works at night.' } },
      { [guard.id]: { ...answers[guard.id], facts: [{ label: 'Duty', text: 'Nights' }] } },
    );

    expect(screen.getByText('Nights')).toBeInTheDocument();
    expect(screen.queryByText('The guard works at night.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Read the whole rule' }));

    expect(screen.getByText('The guard works at night.')).toBeInTheDocument();
  });
});
