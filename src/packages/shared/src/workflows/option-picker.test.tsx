import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import type { RuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import { createRuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost } from '../test/test-plugin-host';
import { OptionPicker } from './option-picker';
import type { StepOption } from './step-option';

const pack: PluginPack = {
  entries: [
    { id: 'demo:skill:lore', type: 'skill', name: { en: 'Lore' }, description: { en: 'Old tales.' } },
    { id: 'demo:skill:knots', type: 'skill', name: { en: 'Knots' }, summary: { en: 'Ties that hold.' } },
  ],
};

const option = (id: string, extra: Partial<StepOption> = {}): StepOption => ({
  id,
  label: id,
  status: { kind: 'open' },
  ...extra,
});

const names = [
  'Ash',
  'Birch',
  'Cedar',
  'Date',
  'Elm',
  'Fir',
  'Gum',
  'Hazel',
  'Ivy',
  'Juniper',
  'Koa',
  'Larch',
  'Maple',
];
const trees = names.map((name) => option(name));
const sealed = option('Yew', { facts: 'poisonous', status: { kind: 'unavailable', reason: 'Too high for you.' } });

type SetUp = {
  options?: StepOption[];
  initial?: string[];
  count?: { min: number; max: number } | null;
  optional?: boolean;
  startsOpen?: boolean;
  entries?: RuleEntries;
};

async function setUp({ options = trees, initial = [], count = { min: 1, max: 1 }, ...rest }: SetUp = {}) {
  const { entries = null, ...props } = rest;
  const changes = vi.fn();
  function Harness() {
    const [picked, setPicked] = useState(initial);
    return (
      <OptionPicker
        label="Trees"
        options={options}
        picked={picked}
        count={count}
        pack={pack}
        onChange={(ids) => {
          changes(ids);
          setPicked(ids);
        }}
        {...props}
      />
    );
  }
  const { container } = render(
    <Providers>
      <PluginHostProvider createPluginHost={() => createTestPluginHost()}>
        <RuleEntriesContext value={entries}>
          <Harness />
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
  await screen.findByText(options[0]!.label);
  return { user: userEvent.setup(), container, changes };
}

const radio = (name: string) => screen.getByRole('radio', { name });
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('OptionPicker', () => {
  it('says how many to choose and how many are chosen, and how to swap', async () => {
    const { user, container } = await setUp({ options: trees.slice(0, 3), count: { min: 2, max: 2 } });
    expect(screen.getByText('Choose 2')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Ash' }));
    expect(screen.getByText('1 of 2 chosen')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Birch' }));

    expect(screen.getByText('2 of 2 chosen')).toBeInTheDocument();
    expect(screen.getByText('To swap, remove one first.')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Cedar' })).toBeDisabled();
    await expectNoAxeViolations(container);
  });

  it('collapses a complete long list to what is chosen and opens it again, keeping the focus', async () => {
    const { user, changes, container } = await setUp();

    radio('Cedar').focus();
    await user.keyboard('{ArrowDown}');
    expect(changes).not.toHaveBeenCalled();
    expect(radio('Date')).toHaveFocus();
    await user.keyboard(' ');

    expect(screen.getAllByRole('radio')).toEqual([radio('Date')]);
    expect(radio('Date')).toHaveFocus();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(button('Change selection'));
    expect(screen.getAllByRole('radio')).toHaveLength(13);
    await user.click(radio('Elm'));
    expect(screen.getAllByRole('radio')).toHaveLength(13);
    await user.click(button('Done'));
    expect(screen.getAllByRole('radio')).toEqual([radio('Elm')]);
  });

  it('starts an already complete long list open where it is meant to be changed', async () => {
    await setUp({ initial: ['Ash'], startsOpen: true });

    expect(screen.getAllByRole('radio')).toHaveLength(13);
    expect(button('Done')).toBeInTheDocument();
  });

  it('keeps a short list open and without a search', async () => {
    await setUp({ options: trees.slice(0, 12), initial: ['Ash'] });

    expect(screen.getAllByRole('radio')).toHaveLength(12);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change selection' })).not.toBeInTheDocument();
  });

  it('keeps what is not available yet closed below, and opens it for a search that finds it by its facts', async () => {
    const { user, changes, container } = await setUp({ options: [...trees, sealed] });
    expect(screen.queryByRole('radio', { name: 'Yew' })).not.toBeInTheDocument();
    expect(button('Not available (1)')).toHaveAttribute('aria-expanded', 'false');

    await user.type(screen.getByRole('searchbox', { name: 'Search in Trees' }), 'poison');

    expect(radio('Yew')).toHaveAccessibleDescription('poisonous Too high for you.');
    expect(screen.queryByRole('radio', { name: 'Ash' })).not.toBeInTheDocument();
    await user.click(radio('Yew'));
    expect(changes).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);

    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing found');
  });

  it('opens what is not available when nothing else is offered', async () => {
    await setUp({ options: [sealed] });

    expect(radio('Yew')).toBeInTheDocument();
  });

  it('stays open when what was chosen is no longer offered', async () => {
    await setUp({ initial: ['Willow'] });

    expect(screen.getAllByRole('radio')).toHaveLength(13);
    expect(screen.queryByRole('button', { name: 'Change selection' })).not.toBeInTheDocument();
  });

  it('names an option by its label alone and describes it with its bonus', async () => {
    const roll = { id: 'ash', type: 'check', text: '1d20 + 2', proficiency: 'none', modifier: 2 } as const;
    await setUp({ options: [option('Ash', { roll, facts: 'Wisdom' })] });

    expect(radio('Ash')).toHaveAccessibleDescription(/\+2 Wisdom$/);
  });

  it('shows the short text again when an entry has no longer text', async () => {
    const { user } = await setUp({ options: [option('Knots', { more: { entryId: 'demo:skill:knots' } })] });

    await user.click(button('More about it: Knots'));

    expect(await screen.findByText('Ties that hold.')).toBeInTheDocument();
    expect(screen.queryByText('No short version yet.')).not.toBeInTheDocument();
  });

  it('clears an optional pick of one', async () => {
    const { user, changes } = await setUp({ options: trees.slice(0, 2), initial: ['Ash'], optional: true });

    await user.click(button('Clear the selection'));

    expect(changes).toHaveBeenLastCalledWith([]);
  });

  it('shows no text of an entry whose book is not open', async () => {
    const closed = { id: 'demo:skill:oath', type: 'skill', name: { en: 'Oath' } };
    const entries = createRuleEntries(
      pack,
      {
        byFilter: async () => [],
        byIds: async () => [{ entry: closed, isOpen: false, isInCompendium: true }],
      },
      new Map(),
      'demo@1.0.0',
    );
    const { user } = await setUp({ options: [option('Oath', { more: { entryId: closed.id } })], entries });

    await user.click(button('More about it: Oath'));

    expect(await screen.findByText('This entry is not available.')).toBeInTheDocument();
  });

  it('keeps the heading of a group when the other one is closed', async () => {
    const options = [
      option('Ash', { group: { order: 1, label: 'Near' } }),
      option('Yew', { group: { order: 2, label: 'Far' }, status: { kind: 'unavailable', reason: 'Too far.' } }),
    ];
    await setUp({ options });

    expect(screen.getByRole('heading', { name: 'Near' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Far' })).not.toBeInTheDocument();
  });

  it('opens the whole text in the card without choosing it', async () => {
    const options = [
      option('Short', { more: { text: 'The whole **story**.' } }),
      option('Lore', { more: { entryId: 'demo:skill:lore' } }),
    ];
    const { user, changes, container } = await setUp({ options });
    const more = button('More about it: Short');
    expect(more).toHaveAttribute('aria-expanded', 'false');

    await user.click(more);

    const open = button('Less: Short');
    expect(open).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(open.getAttribute('aria-controls')!)!;
    await waitFor(() => expect(panel).toHaveTextContent('The whole story.'));
    await user.click(button('More about it: Lore'));
    expect(await screen.findByText('Old tales.')).toBeInTheDocument();
    expect(changes).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
    await user.click(open);
    expect(within(panel).queryByText(/whole/)).not.toBeInTheDocument();
  });

  describe('with an option that can be picked again', () => {
    const options = [option('Ash', { further: {} }), option('Birch')];
    const box = (name: string) => screen.getByRole('checkbox', { name });

    it('has a card per pick and one more, and takes back only the one that is unchecked', async () => {
      const { user, changes, container } = await setUp({ options, initial: ['Ash'], count: { min: 1, max: 3 } });
      expect(box('Ash (2)')).toHaveAccessibleDescription('Choose this once more');
      await expectNoAxeViolations(container);

      await user.click(box('Ash (2)'));
      expect(changes).toHaveBeenLastCalledWith(['Ash', 'Ash']);
      expect(box('Ash (3)')).not.toBeChecked();
      await user.click(box('Birch'));
      expect(screen.queryByRole('checkbox', { name: 'Ash (3)' })).not.toBeInTheDocument();

      await user.click(box('Ash'));
      expect(changes).toHaveBeenLastCalledWith(['Ash', 'Birch']);
      expect(box('Ash')).toBeChecked();
    });

    it('shows picks that a plugin counts itself one by one, without offering another', async () => {
      const { user, changes } = await setUp({
        options: [option('Ash'), option('Birch')],
        initial: ['Ash', 'Ash'],
        count: { min: 1, max: 3 },
      });
      expect(box('Ash (2)')).toBeChecked();

      await user.click(box('Ash (2)'));

      expect(changes).toHaveBeenLastCalledWith(['Ash']);
      expect(screen.queryByRole('checkbox', { name: 'Ash (2)' })).not.toBeInTheDocument();
    });
  });
});
