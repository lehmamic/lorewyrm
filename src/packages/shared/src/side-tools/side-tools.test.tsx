import { msg } from '@lingui/core/macro';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { viewport } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { articleFixture, campaignFixture, createFixtureApi, worldFixture } from '../test/api-fixtures';
import {
  caveToad,
  compendiumQueries,
  emberDart,
  entryFixture,
  frostVeil,
  lockedEntry,
  rulePluginFixture,
} from '../test/compendium-fixtures';
import { findDetails, queryDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { sideToolStorageKey, sideToolWidth } from './panel-storage';
import type { SideTool } from './side-tool';
import { isInSideTool, keepsEscape, takesFocus } from './side-tool-elements';

const campaign = '/campaigns/campaign-1';
const emberParams = `tool=details&entry=${encodeURIComponent(`compendium:${emberDart.id}`)}`;
const manySpells = Array.from({ length: 60 }, (_, index) =>
  entryFixture({ id: `dnd-2024:spell:mist-${index}`, name: `Mist ${String(index).padStart(2, '0')}` }),
);
const port = articleFixture({ id: 'port', name: 'Port Lantern', content: 'Fish.' });

afterEach(() => vi.restoreAllMocks());

function useScreen(...queries: string[]) {
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ ...real(query), matches: queries.includes(query) }) as MediaQueryList,
  );
}

function open(
  path = campaign,
  {
    entries = [caveToad, emberDart, lockedEntry],
    sideTools,
    isAdministrator = false,
    hasCampaigns = true,
  }: {
    entries?: Parameters<typeof compendiumQueries>[0];
    sideTools?: readonly SideTool[];
    isAdministrator?: boolean;
    hasCampaigns?: boolean;
  } = {},
) {
  const pitch = `Look at [the dart](entry:${emberDart.id}) and [the toad](entry:${caveToad.id}).`;
  const campaigns = [
    campaignFixture({ pitch, rulePlugin: rulePluginFixture }),
    campaignFixture({ id: 'campaign-2', name: 'The Second Tide', rulePlugin: rulePluginFixture }),
  ];
  const app = renderApp({
    path,
    sideTools,
    fetchGraphQL: createFixtureApi({
      campaigns: hasCampaigns ? campaigns : [],
      worlds: [worldFixture()],
      articles: [port],
      isAdministrator,
      onQuery: compendiumQueries(entries),
    }),
  });
  const params = () => new URLSearchParams(app.router.state.location.search);

  return { ...app, user: userEvent.setup(), params };
}

const rail = () => screen.findByRole('navigation', { name: 'Tools' });
const railButton = async (name: string) => within(await rail()).getByRole('button', { name });
const findCompendium = () => screen.findByRole('complementary', { name: 'Tool: Compendium' });

describe('tool panel', () => {
  it('opens, switches and closes the tools from the rail and keeps them in the URL', async () => {
    const { user, params, container } = open();
    await screen.findByRole('link', { name: 'the dart' });
    expect(queryDetails()).not.toBeInTheDocument();

    await user.click(await railButton('Details'));
    expect(await screen.findByText('Nothing chosen yet')).toBeInTheDocument();
    expect(params().get('tool')).toBe('details');
    expect(await railButton('Details')).toHaveAttribute('aria-expanded', 'true');
    await expectNoAxeViolations(container);

    await user.click(await railButton('Compendium'));
    expect(await findCompendium()).toBeInTheDocument();
    expect(params().get('tool')).toBe('compendium');

    await user.click(await railButton('Compendium'));
    await waitFor(() => expect(screen.queryByRole('complementary', { name: /^Tool:/ })).not.toBeInTheDocument());
    expect(params().has('tool')).toBe(false);
    expect(window.localStorage.getItem(sideToolStorageKey)).toBe('');
  });

  it('follows Back and Forward of the browser', async () => {
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name: 'the dart' }));
    await findDetails('Ember Dart');
    await user.click(screen.getByRole('link', { name: 'the toad' }));
    await findDetails('Cave Toad');

    await act(() => router.navigate(-1));
    await findDetails('Ember Dart');
    await act(() => router.navigate(-1));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    await act(() => router.navigate(1));
    expect(await findDetails('Ember Dart')).toBeInTheDocument();
  });

  it('goes along to other pages of the campaign, but not after it was closed', async () => {
    const { user, router, params } = open(`${campaign}?${emberParams}`);
    await findDetails('Ember Dart');
    expect(screen.getByRole('link', { name: 'the toad' })).toBeInTheDocument();

    await act(() => router.navigate(`${campaign}/npcs`));
    expect(await findDetails('Ember Dart')).toBeInTheDocument();
    await waitFor(() => expect(params().get('tool')).toBe('details'));

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    await act(() => router.navigate(campaign));
    await screen.findByRole('link', { name: 'the dart' });
    expect(queryDetails()).not.toBeInTheDocument();
    expect(params().has('tool')).toBe(false);
  });

  it('drops the entry when another campaign opens', async () => {
    const { router, params } = open(`${campaign}?${emberParams}`);
    await findDetails('Ember Dart');

    await act(() => router.navigate('/campaigns/campaign-2'));

    expect(await screen.findByText('Nothing chosen yet')).toBeInTheDocument();
    await waitFor(() => expect(params().get('tool')).toBe('details'));
    expect(params().has('entry')).toBe(false);
  });

  it.each(['dragons', 'agent'])('ignores the unknown tool %s in the URL and keeps the rest', async (tool) => {
    const { user, params } = open(`/campaigns?q=tide&tool=${tool}`);
    await screen.findByRole('heading', { level: 1 });
    await rail();
    expect(screen.queryByRole('complementary', { name: /^Tool:/ })).not.toBeInTheDocument();

    await user.click(await railButton('Details'));
    await screen.findByText('Nothing chosen yet');
    expect(params().get('q')).toBe('tide');
  });

  it('remembers the open tool and the width', async () => {
    window.localStorage.setItem(sideToolStorageKey, 'compendium');
    window.localStorage.setItem(sideToolWidth.storageKey, '512');
    const { params } = open();

    await findCompendium();
    await waitFor(() => expect(params().get('tool')).toBe('compendium'));
    const handle = screen.getByRole('separator', { name: 'Width of the tool panel' });
    expect(handle).toHaveAttribute('aria-valuenow', '512');

    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(Number(window.localStorage.getItem(sideToolWidth.storageKey))).toBeGreaterThan(512);
  });

  it('shows a tool from the registry only where it is available', async () => {
    const dice: SideTool = {
      id: 'dice',
      icon: <svg aria-hidden />,
      title: msg`Dice`,
      Content: () => <p>Roll here</p>,
      isAvailable: ({ campaignId }) => campaignId !== null,
    };
    const { user, router } = open(campaign, { sideTools: [dice] });

    await user.click(await railButton('Dice'));
    expect(await screen.findByText('Roll here')).toBeInTheDocument();

    await act(() => router.navigate('/worlds'));
    await waitFor(() => expect(screen.queryByText('Roll here')).not.toBeInTheDocument());
    expect(within(await rail()).queryByRole('button', { name: 'Dice' })).not.toBeInTheDocument();
  });

  it('is an overlay below 1024 px that does not open or go along by itself', async () => {
    window.localStorage.setItem(sideToolStorageKey, 'compendium');
    useScreen(viewport.belowLaptop);
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name: 'the dart' }));
    await findDetails('Ember Dart');
    expect(window.localStorage.getItem(sideToolStorageKey)).toBe('compendium');

    await act(() => router.navigate(`${campaign}/npcs`));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
  });

  it('is a sheet from below on a phone', async () => {
    useScreen(viewport.belowLaptop, viewport.phone);
    const { user } = open();
    await screen.findByRole('link', { name: 'the dart' });
    expect(screen.queryByRole('navigation', { name: 'Tools' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tools' }));
    const sheet = await screen.findByRole('dialog', { name: 'Compendium' });
    expect(document.querySelector('[data-side-tools]')).toHaveFocus();
    await user.click(within(sheet).getByRole('button', { name: 'Details' }));
    expect(await within(sheet).findByText('Nothing chosen yet')).toBeInTheDocument();
    await expectNoAxeViolations(sheet);

    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tools' })).toHaveFocus());
  });
});

function Workbench() {
  const [count, setCount] = useState(0);

  return (
    <>
      <button type="button" onClick={() => setCount(count + 1)}>
        Count {count}
      </button>
      <div {...keepsEscape}>
        <button type="button">Program</button>
      </div>
      <input aria-label="Prompt" {...takesFocus} />
    </>
  );
}

const workbench: SideTool = {
  id: 'workbench',
  icon: <svg aria-hidden />,
  title: msg`Workbench`,
  Content: Workbench,
  width: { storageKey: 'workbench-width', min: 340, initial: 660, max: 900 },
};
const withWorkbench = { sideTools: [workbench] };
const findWorkbench = () => screen.findByRole('complementary', { name: 'Tool: Workbench' });
const widthHandle = () => screen.getByRole('separator', { name: 'Width of the tool panel' });

describe('tool of a host app', () => {
  it('has its own width that leaves the width of the others alone', async () => {
    const { user } = open(campaign, withWorkbench);
    await user.click(await railButton('Workbench'));
    await findWorkbench();
    expect(widthHandle()).toHaveAttribute('aria-valuenow', '660');
    fireEvent.keyDown(widthHandle(), { key: 'ArrowLeft' });

    await user.click(await railButton('Compendium'));
    await findCompendium();
    expect(widthHandle()).toHaveAttribute('aria-valuenow', '480');
    fireEvent.keyDown(widthHandle(), { key: 'ArrowRight' });
    await user.click(await railButton('Workbench'));

    expect(widthHandle()).toHaveAttribute('aria-valuenow', '684');
    expect(window.localStorage.getItem('workbench-width')).toBe('684');
    expect(window.localStorage.getItem(sideToolWidth.storageKey)).toBe('456');
  });

  it.each([
    ['docked', [], 'complementary'],
    ['as a sheet', [viewport.belowLaptop, viewport.phone], 'dialog'],
  ])('stays open on Escape only where an element keeps it, %s', async (_, queries, role) => {
    useScreen(...queries);
    const { user } = open(`${campaign}?tool=workbench`, withWorkbench);
    const panel = within(await screen.findByRole(role, { name: /Workbench$/ }));

    act(() => panel.getByRole('button', { name: 'Program' }).focus());
    await user.keyboard('{Escape}');
    expect(screen.getByRole(role, { name: /Workbench$/ })).toBeInTheDocument();

    act(() => panel.getByRole('button', { name: 'Count 0' }).focus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole(role, { name: /Workbench$/ })).not.toBeInTheDocument());
  });

  it.each([
    ['docked', []],
    ['as a sheet', [viewport.belowLaptop, viewport.phone]],
  ])('gives the focus to the element that takes it, %s', async (_, queries) => {
    useScreen(...queries);
    const { user } = open(campaign, withWorkbench);
    await screen.findByRole('link', { name: 'the dart' });
    const isSheet = queries.length > 0;
    const switchTo = async (name: string) =>
      user.click(isSheet ? within(screen.getByRole('dialog')).getByRole('button', { name }) : await railButton(name));

    if (isSheet) {
      await user.click(screen.getByRole('button', { name: 'Tools' }));
      await screen.findByRole('dialog');
    }
    await switchTo('Workbench');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Prompt' })).toHaveFocus());

    await switchTo('Details');
    await waitFor(() => expect(document.querySelector('[data-side-tools]')).toHaveFocus());
    await switchTo('Workbench');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Prompt' })).toHaveFocus());
  });

  it('takes the focus when it is the tool that opens the sheet', async () => {
    useScreen(viewport.belowLaptop, viewport.phone);
    const { router } = open(campaign, withWorkbench);
    await screen.findByRole('link', { name: 'the dart' });

    await act(() => router.navigate(`${campaign}?tool=workbench`));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Prompt' })).toHaveFocus());
  });

  it.each([
    ['keeps', true, 'Count 1'],
    ['drops', false, 'Count 0'],
  ])('%s its state across campaigns when outlivesContext is %s', async (_, outlivesContext, expected) => {
    const { user, router } = open(campaign, { sideTools: [{ ...workbench, outlivesContext }] });
    await user.click(await railButton('Workbench'));
    await user.click(await screen.findByRole('button', { name: 'Count 0' }));

    await act(() => router.navigate('/campaigns/campaign-2'));
    await screen.findByRole('heading', { level: 1, name: 'The Second Tide' });

    expect(await screen.findByRole('button', { name: expected })).toBeInTheDocument();
  });

  it('knows which elements belong to the shown tool', async () => {
    const { user } = open(campaign, withWorkbench);
    await user.click(await railButton('Workbench'));
    const prompt = await screen.findByRole('textbox', { name: 'Prompt' });

    expect(isInSideTool(prompt, 'workbench')).toBe(true);
    expect(isInSideTool(widthHandle(), 'workbench')).toBe(true);
    expect(isInSideTool(prompt, 'compendium')).toBe(false);
    expect(isInSideTool(await railButton('Workbench'), 'workbench')).toBe(false);

    await user.click(await railButton('Compendium'));
    await findCompendium();
    expect(isInSideTool(widthHandle(), 'workbench')).toBe(false);
  });
});

describe('details tool', () => {
  it('has its own Back and Forward', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('link', { name: 'the dart' }));
    await findDetails('Ember Dart');
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    await user.click(screen.getByRole('link', { name: 'the toad' }));
    await findDetails('Cave Toad');

    await user.click(screen.getByRole('button', { name: 'Back' }));
    await findDetails('Ember Dart');
    await user.click(screen.getByRole('button', { name: 'Forward' }));
    expect(await findDetails('Cave Toad')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Forward' })).toBeDisabled();
  });

  it('takes the focus, and gives it back when Escape closes it', async () => {
    const { user } = open();
    const link = await screen.findByRole('link', { name: 'the dart' });
    await user.click(link);
    const panel = await findDetails('Ember Dart');
    expect(panel).toContainElement(document.activeElement as HTMLElement);

    act(() => link.focus());
    await user.keyboard('{Escape}');
    expect(queryDetails()).toBeInTheDocument();

    act(() => within(panel).getByRole('button', { name: 'Close' }).focus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'the dart' })).toHaveFocus();
  });
});

describe('compendium tool', () => {
  it('searches, opens an entry inside the tool and comes back to the same search', async () => {
    const { user, params, container } = open(`${campaign}?tool=compendium`);
    const panel = within(await findCompendium());
    const search = await panel.findByRole('searchbox', { name: 'Search the compendium' });
    expect(await panel.findByRole('button', { name: /Cave Toad/ })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.type(search, 'ember');
    await waitFor(() => expect(panel.queryByRole('button', { name: /Cave Toad/ })).not.toBeInTheDocument());
    await user.click(panel.getByRole('button', { name: /Ember Dart/ }));

    expect(await panel.findByRole('heading', { level: 2, name: 'Ember Dart' })).toBeInTheDocument();
    expect(params().get('tool')).toBe('compendium');
    expect(params().get('entry')).toBe(emberDart.id);

    await user.click(panel.getByRole('button', { name: 'Back' }));
    expect(await panel.findByRole('searchbox', { name: 'Search the compendium' })).toHaveValue('ember');
    expect(params().has('entry')).toBe(false);
  });

  it('reads the short text as the description of a row, not as its name', async () => {
    const bare = { ...frostVeil, description: null };
    open(`${campaign}?tool=compendium`, { entries: [{ ...emberDart, summary: 'A spark.' }, caveToad, bare] });
    const panel = within(await findCompendium());

    expect(await panel.findByRole('button', { name: /^Ember Dart ?Spell$/ })).toHaveAccessibleDescription('A spark.');
    expect(panel.getByRole('button', { name: /Cave Toad/ })).toHaveAccessibleDescription(/The toad bites/);
    expect(panel.getByRole('button', { name: /Frost Veil/ })).not.toHaveAttribute('aria-describedby');
  });

  it('keeps a link inside an entry in the tool', async () => {
    const { user, params } = open(`${campaign}?tool=compendium&entry=${encodeURIComponent(caveToad.id)}`);
    const panel = within(await findCompendium());

    await user.click(await panel.findByRole('link', { name: 'Ember Dart' }));

    expect(await panel.findByRole('heading', { level: 2, name: 'Ember Dart' })).toBeInTheDocument();
    expect(params().get('tool')).toBe('compendium');
  });

  it('filters by type', async () => {
    const { user } = open(`${campaign}?tool=compendium`);
    const panel = within(await findCompendium());

    await user.click(await panel.findByRole('combobox', { name: 'Entry type' }));
    await user.click(await screen.findByRole('option', { name: /Monsters/ }));

    await waitFor(() => expect(panel.queryByRole('button', { name: /Ember Dart/ })).not.toBeInTheDocument());
    expect(panel.getByRole('button', { name: /Cave Toad/ })).toBeInTheDocument();
  });

  it('leaves unlisted entries out of the list and the type counts until a search', async () => {
    const plusOne = { ...emberDart, id: 'dnd-2024:spell:ember-dart-1', name: 'Ember Dart +1', unlisted: true };
    const { user } = open(`${campaign}?tool=compendium`, { entries: [emberDart, plusOne] });
    const panel = within(await findCompendium());
    expect(await panel.findByRole('button', { name: /Ember Dart/ })).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: /Ember Dart \+1/ })).not.toBeInTheDocument();

    await user.click(panel.getByRole('combobox', { name: 'Entry type' }));
    expect(await screen.findByRole('option', { name: 'Spells (1)' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.type(panel.getByRole('searchbox', { name: 'Search the compendium' }), 'dart');

    expect(await panel.findByRole('button', { name: /Ember Dart \+1/ })).toBeInTheDocument();
  });

  it('keeps the search and the loaded pages in a refresh', async () => {
    const entries = [caveToad, ...manySpells].map((entry) => ({ ...entry }));
    const { user } = open(`${campaign}?tool=compendium`, { entries });
    const panel = within(await findCompendium());
    await user.type(await panel.findByRole('searchbox', { name: 'Search the compendium' }), 'mist');
    await panel.findByText('60 entries');
    await user.click(await panel.findByRole('button', { name: 'Load more' }));
    await panel.findByRole('button', { name: /Mist 59/ });
    expect(panel.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    entries[60].name = 'Mist changed';

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await panel.findByRole('button', { name: /Mist changed/ })).toBeInTheDocument();
    expect(panel.getByRole('button', { name: /Mist 00/ })).toBeInTheDocument();
    expect(panel.getByRole('searchbox', { name: 'Search the compendium' })).toHaveValue('mist');
  });

  it('shows a locked entry without its content', async () => {
    open(`${campaign}?tool=compendium&entry=${encodeURIComponent(lockedEntry.id)}`);

    expect(await within(await findCompendium()).findByText('This entry is locked')).toBeInTheDocument();
  });

  it.each([
    ['a player', false],
    ['an administrator', true],
  ])('works for %s outside a campaign', async (_, isAdministrator) => {
    open('/campaigns?tool=compendium', { isAdministrator });

    expect(await within(await findCompendium()).findByRole('button', { name: /Ember Dart/ })).toBeInTheDocument();
  });

  it('says so when nothing is found or there is no content', async () => {
    const { user, unmount } = open(`${campaign}?tool=compendium`);
    const panel = within(await findCompendium());
    await user.type(await panel.findByRole('searchbox', { name: 'Search the compendium' }), 'zzz');
    expect(await panel.findByText('No entries found')).toBeInTheDocument();
    unmount();

    open(`${campaign}?tool=compendium`, { entries: [] });
    expect(await screen.findByText('The compendium is empty')).toBeInTheDocument();
  });
});
