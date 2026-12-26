import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Entry, PluginPack } from '@lorewyrm/plugin-api';

import { type CompendiumPeek, CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { Providers } from '../test/render-app';
import { createRuleEntries, type RuleEntries } from './rule-entries/create-rule-entries';
import { RuleEntriesContext } from './rule-entries/rule-entries-context';
import { ValueName } from './value-name';

const rule = (slug: string) => ({ id: `demo:rule:${slug}`, type: 'rule', name: { en: slug } }) as Entry;
const pack: PluginPack = {
  entries: [rule('dusk')],
  values: {
    dusk: { label: { en: 'Dusk sight' }, entry: 'demo:rule:dusk' },
    sealed: { label: { en: 'Sealed sight' }, entry: 'demo:rule:sealed' },
    lost: { label: { en: 'Lost sight' }, entry: 'demo:rule:lost' },
    plain: { label: { en: 'Plain sight' } },
  },
};

async function closedSources(): Promise<RuleEntries> {
  const entries = createRuleEntries(pack, {
    byFilter: async () => [],
    byIds: async () => [{ entry: rule('sealed'), isOpen: false, isInCompendium: true }],
  });
  await entries.load(['demo:rule:sealed']);
  return entries;
}

function renderName(valueKey: string, peek: CompendiumPeek | null, entries: RuleEntries | null = null) {
  return render(
    <Providers>
      <RuleEntriesContext value={entries}>
        <CompendiumPeekContext value={peek}>
          <ValueName pack={pack} valueKey={valueKey}>
            Sight
          </ValueName>
        </CompendiumPeekContext>
      </RuleEntriesContext>
    </Providers>,
  );
}

const peekWith = (open: CompendiumPeek['open']): CompendiumPeek => ({ open, campaignId: null });

describe('ValueName', () => {
  it('opens the entry that explains the value, with the keyboard too', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    renderName('dusk', peekWith(open));

    await screen.findByRole('button', { name: 'Sight' });
    await user.tab();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');

    expect(screen.getByRole('button', { name: 'Sight' })).toHaveFocus();
    expect(open.mock.calls).toEqual([['demo:rule:dusk'], ['demo:rule:dusk']]);
  });

  it('opens an entry of a closed book, which the compendium then explains as not available', async () => {
    const user = userEvent.setup();
    const open = vi.fn();
    renderName('sealed', peekWith(open), await closedSources());

    await user.click(await screen.findByRole('button', { name: 'Sight' }));

    expect(open).toHaveBeenCalledWith('demo:rule:sealed');
  });

  it.each(['plain', 'lost', 'unknown'])('shows the value %s as plain text', async (valueKey) => {
    renderName(valueKey, peekWith(vi.fn()));

    expect(await screen.findByText('Sight')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows plain text where there is no compendium', async () => {
    renderName('dusk', null);

    expect(await screen.findByText('Sight')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
