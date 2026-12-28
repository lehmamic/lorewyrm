import '@lorewyrm/design-system/tokens.css';

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { Locale } from '../../i18n/locale';
import { campaignFixture, createFixtureApi, statblockFixture } from '../../test/api-fixtures';
import {
  caveToad,
  compendiumQueries,
  emberDart,
  type EntryFixture,
  entryFixture,
  frostVeil,
  lockedEntry,
} from '../../test/compendium-fixtures';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import {
  headingLookOf,
  plainHeading,
  surfaceOf,
  testSurface,
  themed,
  themedHeading,
  unthemed,
} from '../../test/themed-plugin';

const compendium = '/campaigns/campaign-1/compendium';
const print = `${compendium}/print`;
const dnd = testBundle('dnd-2024');
const secret = 'A secret of the deep.';

function renderCards(
  path: string,
  entries: EntryFixture[] = [caveToad, emberDart, frostVeil, lockedEntry],
  locale?: Locale,
  campaign = campaignFixture(),
) {
  const onMutation = vi.fn(() => ({}));
  const app = renderApp({
    path,
    locale,
    fetchGraphQL: createFixtureApi({ campaigns: [campaign], onQuery: compendiumQueries(entries), onMutation }),
  });
  return { ...app, onMutation };
}

describe('Printing compendium cards', () => {
  it('prints the cards of the filtered list', async () => {
    const { container, onMutation } = renderCards(`${print}?type=spell&f.level=Cantrip`);

    const card = await screen.findByRole('article', { name: 'Ember Dart' });
    expect(card).toHaveTextContent('You hurl a mote of fire.');
    expect(card).toHaveTextContent('60 ft');
    expect(card).toHaveTextContent('Source: sample-srd');
    expect(screen.queryByText('Frost Veil')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute(
      'href',
      `${compendium}?type=spell&f.level=Cantrip`,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());
    expect(onMutation).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('prints an unlisted entry only when the list is narrowed to it', async () => {
    const plusOne = { ...emberDart, id: 'dnd-2024:spell:ember-dart-1', name: 'Ember Dart +1', unlisted: true };
    const { router } = renderCards(`${print}?type=spell`, [emberDart, plusOne]);

    expect(await screen.findByRole('article', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Ember Dart +1' })).not.toBeInTheDocument();

    await act(() => router.navigate(`${print}?type=spell&q=dart`));

    expect(await screen.findByRole('article', { name: 'Ember Dart +1' })).toBeInTheDocument();
  });

  it('prints the cards in the light colors of the theme of the campaign', async () => {
    window.localStorage.setItem('dm-tool-theme', 'dark');
    const campaign = campaignFixture({ rulePlugin: rulePluginFixture(themed(dnd)) });
    renderCards(`${print}?id=${caveToad.id}`, undefined, undefined, campaign);

    expect(surfaceOf(await screen.findByRole('article', { name: 'Cave Toad' }))).toBe(testSurface.light);
  });

  it('waits for the heading font of the theme before it lays out the cards', async () => {
    const font = deferred<void>();
    const load = vi.fn((_font: string) => font.promise);
    Object.defineProperty(document, 'fonts', { configurable: true, value: { load, ready: Promise.resolve() } });
    onTestFinished(() => void Reflect.deleteProperty(document, 'fonts'));
    const campaign = campaignFixture({ rulePlugin: rulePluginFixture(themed(dnd)) });
    renderCards(`${print}?id=${emberDart.id}`, undefined, undefined, campaign);

    await waitFor(() => expect(load).toHaveBeenCalledWith(expect.stringContaining('Source Serif 4 Variable')));
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    font.resolve();

    expect(await screen.findByRole('article', { name: 'Ember Dart' })).toBeInTheDocument();
  });

  it('prints nothing without the attribution of rules that need an update', async () => {
    const campaign = campaignFixture({ rulePluginNeedsClientUpdate: true });
    renderCards(`${print}?id=${emberDart.id}`, undefined, undefined, campaign);

    expect(await screen.findByText('Reload the page to use this rule system')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });

  it('ignores unknown filters and restores the language', async () => {
    renderCards(`${print}?type=spell&f.school=Nothing&f.unknown=1&lang=de`);

    expect(await screen.findByRole('article', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Frost Veil' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
    expect(screen.getByRole('article', { name: 'Ember Dart' })).toHaveTextContent('18 m');
  });

  it('prints a monster with its values and without links', async () => {
    const { container } = renderCards(`${print}?id=${caveToad.id}`);

    const card = await screen.findByRole('article', { name: 'Cave Toad' });
    expect(within(card).getByRole('list', { name: 'Abilities' })).toHaveTextContent('12');
    expect(card).toHaveTextContent('The toad bites. See Ember Dart.');
    expect(card).toHaveTextContent('Darkvision 60 ft.');
    expect(within(card).queryByRole('link')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('prints the values and badges a view names', async () => {
    const label = { en: 'Draught' };
    const view = JSON.stringify({
      subtitle: { path: 'kind' },
      facts: [{ id: 'draught', label, path: 'draught' }],
      badges: [{ id: 'sworn', label: { en: 'Sworn' }, path: 'sworn' }],
      scores: [{ id: 'hull', label: { en: 'Hull' }, score: 'hull' }],
    });
    const data = JSON.stringify({ kind: 'Cog', draught: '10 feet', sworn: true, hull: 14 });
    const spell = { ...emberDart, view: JSON.stringify({ ...(JSON.parse(view) as object), scores: [] }), data };
    const statblock = { ...caveToad, description: 'It creaks.', view, data };
    const { unmount } = renderCards(`${print}?id=${caveToad.id}`, [statblock]);

    const monster = await screen.findByRole('article', { name: 'Cave Toad' });
    expect(within(monster).getByRole('list', { name: 'Abilities' })).toHaveTextContent('Hull14');
    expect(monster).toHaveTextContent('Cog · Sworn');
    expect(monster).toHaveTextContent('10 feet');
    unmount();
    renderCards(`${print}?id=${emberDart.id}`, [spell]);

    const card = await screen.findByRole('article', { name: 'Ember Dart' });
    expect(card).toHaveTextContent('Cog · Sworn');
    expect(card).toHaveTextContent('10 feet');
  });

  it.each([
    ['cards', `${print}?id=${emberDart.id}&paper=letter`, 'letter'],
    ['cards without a choice', `${print}?id=${emberDart.id}`, 'a4'],
  ])('lays out the %s for the chosen paper', async (_, at, format) => {
    renderCards(at);

    const card = await screen.findByRole('article');
    expect(card.closest('[data-print-paper]')).toHaveAttribute('data-print-paper', format);
  });

  it('numbers the cards of a long spell', async () => {
    const description = Array.from({ length: 6 }, (_, index) => `Part ${index}. ${'Waves rise and fall. '.repeat(25)}`);
    renderCards(`${print}?id=${emberDart.id}`, [{ ...emberDart, description: description.join('\n\n') }]);

    const cards = await screen.findAllByRole('article');
    expect(cards.length).toBeGreaterThan(1);
    expect(cards[0]).toHaveTextContent(`1/${cards.length}`);
    expect(cards.map(({ textContent }) => textContent).join(' ')).toContain('Part 5.');
  });

  it('shows that a single entry is locked and none of its text', async () => {
    renderCards(`${print}?id=${lockedEntry.id}`, [{ ...lockedEntry, description: secret }]);

    expect(await screen.findByText('This entry is locked')).toBeInTheDocument();
    expect(screen.getByText(/Deep Toad/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(secret);
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });

  it('refuses more cards than fit into one print', async () => {
    const many = Array.from({ length: 201 }, (_, index) =>
      entryFixture({ id: `dnd-2024:spell:wave-${index}`, name: `Wave ${index}` }),
    );
    renderCards(`${print}?type=spell`, many);

    expect(await screen.findByText('201 cards are too many to print at once')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });

  it('opens the print dialog only from the button', async () => {
    const user = userEvent.setup();
    const openDialog = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderCards(`${print}?id=${emberDart.id}`);

    await screen.findByRole('article');
    expect(openDialog).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Print' }));

    expect(openDialog).toHaveBeenCalledOnce();
    openDialog.mockRestore();
  });

  function renderWithPlugin(source: Promise<unknown>, rulePlugin = rulePluginFixture(dnd), packFailures = 0) {
    const failures = { left: packFailures };
    const queries = compendiumQueries([emberDart]);
    const fetchGraphQL = createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin })],
      onQuery: (name, variables) => {
        if (name === 'usePluginSourceQuery' && failures.left-- > 0) {
          throw new Error('offline');
        }
        return queries(name, variables);
      },
    });

    return renderApp({
      path: `${print}?id=${emberDart.id}`,
      fetchGraphQL: async (request) => {
        if (request.query.includes('query usePluginSourceQuery')) {
          await source;
        }
        return fetchGraphQL(request);
      },
    });
  }

  it('waits for the attribution before it can be printed', async () => {
    const source = deferred<void>();
    renderWithPlugin(source.promise);

    expect(await screen.findByRole('status', { name: 'Loading the rule system' })).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
    source.resolve();

    expect(await screen.findByRole('article', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.getByText(/System Reference Document 5\.2\.1/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Print' })).toBeEnabled());
  });

  it('prints no cards without the attribution when the rule system cannot be loaded', async () => {
    const user = userEvent.setup();
    renderWithPlugin(Promise.resolve(), rulePluginFixture(dnd), 1);

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Ember Dart' })).toBeInTheDocument();
  });

  it('prints no cards when the pack of the rule system is broken', async () => {
    renderWithPlugin(Promise.resolve(), { ...rulePluginFixture(dnd), pack: '{' });

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('is offered for spells, monsters and their lists but not for a locked entry', async () => {
    const { router } = renderCards(`${compendium}?type=spell`);

    expect(await screen.findByRole('link', { name: 'Print cards' })).toHaveAttribute('href', `${print}?type=spell`);
    await router.navigate(`${compendium}/entries/${encodeURIComponent(caveToad.id)}`);
    expect(await screen.findByRole('link', { name: 'Print card' })).toBeInTheDocument();
    await router.navigate(`${compendium}/entries/${encodeURIComponent(lockedEntry.id)}`);
    expect(await screen.findByText('This entry is locked')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Print card' })).not.toBeInTheDocument();
  });
});

describe('Printing a stat block', () => {
  const path = '/campaigns/campaign-1/statblocks/statblock-1/print';
  const guard = statblockFixture({
    name: 'Harbour Guard',
    notes: 'Takes bribes.',
    data: JSON.stringify({
      size: 'medium',
      type: 'Humanoid',
      cr: '1/2',
      ac: 14,
      hp: 11,
      abilities: { str: { score: 13 } },
      actions: '***Spear.*** The guard stabs.',
    }),
  });

  function renderStatblock(campaign: Partial<Record<string, unknown>> = {}, failedLoads = 0) {
    const failures = { left: failedLoads };
    return renderApp({
      path,
      createPluginHost: () => createTestPluginHost([dnd]),
      fetchGraphQL: createFixtureApi({
        campaigns: [
          campaignFixture({
            ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
            rulePlugin: rulePluginFixture(dnd),
            statblocks: [guard],
            ...campaign,
          }),
        ],
        onQuery: (name): Record<string, unknown> => {
          if (name === 'loadRuleEntriesByIdsQuery' && failures.left-- > 0) {
            throw new Error('offline');
          }
          return {};
        },
      }),
    });
  }

  it('prints its values but not the notes of the game master', async () => {
    const { container } = renderStatblock();

    const card = await screen.findByRole('article', { name: 'Harbour Guard' });
    expect(card).toHaveTextContent('The guard stabs.');
    expect(card).toHaveTextContent('13');
    expect(screen.queryByText('Takes bribes.')).not.toBeInTheDocument();
    expect(screen.getByText(/System Reference Document 5\.2\.1/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('offers a retry when the rules cannot be loaded', async () => {
    const user = userEvent.setup();
    const skilled = statblockFixture({
      name: 'Harbour Guard',
      data: JSON.stringify({ ...(JSON.parse(guard.data as string) as object), skills: [{ id: 'stealth', bonus: 5 }] }),
    });
    renderStatblock({ statblocks: [skilled] }, 1);

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Harbour Guard' })).toBeInTheDocument();
  });

  it('prints it in the light colors of the theme in dark mode', async () => {
    window.localStorage.setItem('dm-tool-theme', 'dark');
    renderStatblock({ rulePlugin: rulePluginFixture(themed(dnd)) });

    expect(surfaceOf(await screen.findByRole('article', { name: 'Harbour Guard' }))).toBe(testSurface.light);
  });

  it.each([
    ['the header line and the font of the theme', themed(dnd), themedHeading],
    ['the look of Lorewyrm without a theme', unthemed(dnd), plainHeading],
  ])('prints the heading of a section in %s', async (_, bundle, look) => {
    renderStatblock({ rulePlugin: rulePluginFixture(bundle) });

    const card = await screen.findByRole('article', { name: 'Harbour Guard' });

    expect(headingLookOf(within(card).getByRole('heading', { name: 'Actions' }))).toEqual(look);
  });

  it('does not show it to a player', async () => {
    renderStatblock({ viewerCanEdit: false });

    expect(await screen.findByText('Only the game masters see the stat blocks')).toBeInTheDocument();
    expect(screen.queryByText('Harbour Guard')).not.toBeInTheDocument();
  });
});
