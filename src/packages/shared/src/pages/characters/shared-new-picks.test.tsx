import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, PluginBundle } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import { campaignFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const loft = testBundleWithPackEntries('knot-loft');
const smallKey = 'knot-loft:calling:rigger#small-knot';
const greatKey = 'knot-loft:calling:rigger#great-knot';
const rigger: CharacterDraft = {
  systemId: 'knot-loft',
  level: 1,
  values: {},
  choices: {
    [smallKey]: { entries: ['knot-loft:knot:thumb-loop'] },
    [greatKey]: { entries: ['knot-loft:knot:barge-cradle'] },
    'knot-loft:calling:rigger#rope': { options: ['hemp'] },
  },
  entries: [{ id: 'knot-loft:calling:rigger' }],
};

function withGreatKnot(more: Partial<Choice>): PluginBundle {
  const entries = loft.pack.entries.map((entry) => ({
    ...entry,
    choices: entry.choices?.map((choice) => (choice.id === 'great-knot' ? ({ ...choice, ...more } as Choice) : choice)),
  }));
  return { ...loft, pack: { ...loft.pack, entries } };
}

function setUp(bundle = loft, locale?: Locale) {
  const ruleSystem = { __typename: 'RuleSystem', id: 'knot-loft', name: 'Knot Loft' };
  const rulePlugin = rulePluginFixture(bundle);
  const state = JSON.stringify(rigger);
  const characters = [characterFixture({ name: 'Tove', status: 'ACTIVE', state, draft: null, ruleSystem, rulePlugin })];
  const { onMutation, calls } = createCharacterMutations(characters, rigger, rulePlugin);
  const app = renderApp({
    path: '/campaigns/campaign-1/characters/character-1',
    locale,
    createPluginHost: () => createTestPluginHost([bundle]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters })],
      onMutation,
    }),
  });
  const changes = () =>
    calls
      .filter(({ name }) => name === 'changeCharacterChoices')
      .flatMap(({ input }) => (input as { changes: { key: string; selection: string }[] }).changes)
      .map(({ key, selection }) => ({ key, selection: JSON.parse(selection) as unknown }));
  return { ...app, user: userEvent.setup(), changes };
}

type User = ReturnType<typeof userEvent.setup>;

const offers = async () =>
  within((await screen.findByText(/^You can change these choices after/)).closest<HTMLElement>('[role=status]')!)
    .getAllByRole('button', { name: /^Change / })
    .map((button) => button.getAttribute('aria-label'));

async function dialog(name: string) {
  const shown = within(await screen.findByRole('dialog', { name: `Change ${name}` }));
  await shown.findAllByRole('radio');
  return shown;
}

async function changeAfterNight(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: "Night's rest" }));
  await user.click(await screen.findByRole('button', { name: `Change ${name}` }));
  return dialog(name);
}

async function pressPencil(user: User, name: string) {
  await user.click(await screen.findByRole('tab', { name: 'Features' }));
  await user.click(await screen.findByRole('button', { name: `Change ${name}` }));
}

const isLocked = (option: HTMLElement) => option.getAttribute('aria-disabled') === 'true';
const reason = 'Only 1 new pick is possible on this occasion for Small knot and Great knot together.';

describe('Choices of one list with other options', () => {
  it('are offered once after a rest and shown as two fields with their own options', async () => {
    const { user } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Breather' }));
    expect(screen.queryByText(/You can change these choices after/)).not.toBeInTheDocument();

    const shown = await changeAfterNight(user, 'Practised fingers');
    const knots = {
      'Small knot': [/Button bend/, /Minnow hitch/, /Thumb loop/],
      'Great knot': [/Barge cradle/, /Heron splice/, /Storm crown/],
    };
    for (const [name, options] of Object.entries(knots)) {
      const field = within(shown.getByRole('radiogroup', { name }));
      expect(options.map((option) => field.getByRole('radio', { name: option }))).toHaveLength(3);
      expect(field.getAllByRole('radio')).toHaveLength(3);
    }
    expect(shown.queryByRole('radiogroup', { name: 'Rope' })).not.toBeInTheDocument();
    expect(shown.getAllByText(reason, { ignore: '.sr-only, [hidden]' })).toHaveLength(1);
    await expectNoAxeViolations(document.body);
  });

  it('lock each other as soon as the shared amount is used, and free each other again', async () => {
    const { user } = setUp();
    const shown = await changeAfterNight(user, 'Practised fingers');
    const option = (name: RegExp) => shown.getByRole('radio', { name });

    await user.click(option(/Minnow hitch/));

    expect(option(/Heron splice/)).toHaveAttribute('aria-disabled', 'true');
    expect(option(/Heron splice/)).toHaveAccessibleDescription(expect.stringContaining(reason));
    expect(isLocked(option(/Storm crown/))).toBe(true);
    expect([/Barge cradle/, /Button bend/, /Thumb loop/].map((name) => isLocked(option(name)))).toEqual([
      false,
      false,
      false,
    ]);

    await user.click(option(/Thumb loop/));
    expect(isLocked(option(/Heron splice/))).toBe(false);

    await user.click(option(/Heron splice/));
    expect(isLocked(option(/Minnow hitch/))).toBe(true);
    expect(isLocked(option(/Thumb loop/))).toBe(false);
  });

  it('save only the one that changed, and undo it', async () => {
    const { user, changes } = setUp();
    const shown = await changeAfterNight(user, 'Practised fingers');

    await user.click(shown.getByRole('radio', { name: /Storm crown/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changes()).toEqual([{ key: greatKey, selection: { entries: ['knot-loft:knot:storm-crown'] } }]);
    expect(await offers()).toEqual(['Change Rope']);

    const toast = (await screen.findByText('Practised fingers changed')).closest('li')!;
    await user.click(await findUndoButton(toast));
    await waitFor(() => expect(changes()).toHaveLength(2));
    expect(changes()[1]).toEqual({ key: greatKey, selection: { entries: ['knot-loft:knot:barge-cradle'] } });
  });

  it('share the amount with the pencil too, and the dialog names it', async () => {
    const { user } = setUp();
    await pressPencil(user, 'Great knot');
    const shown = await dialog('Practised fingers');

    expect(shown.getByText(/normally changes after: Night's rest \(up to 1 new pick\)/)).toBeInTheDocument();
    await user.click(shown.getByRole('radio', { name: /Storm crown/ }));
    expect(isLocked(shown.getByRole('radio', { name: /Minnow hitch/ }))).toBe(true);
  });

  it.each([
    ['another feature', { feature: 'knot-loft:feature:favourite-rope' }],
    ['no feature', { feature: undefined }],
  ])('stay together when one of them has %s', async (_, more) => {
    const { user } = setUp(withGreatKnot(more));

    await user.click(await screen.findByRole('button', { name: "Night's rest" }));
    expect(await offers()).toEqual(['Change Small knot and Great knot', 'Change Rope']);

    await pressPencil(user, 'Small knot');
    const shown = await dialog('Small knot and Great knot');
    await user.click(shown.getByRole('radio', { name: /Minnow hitch/ }));
    expect(isLocked(shown.getByRole('radio', { name: /Storm crown/ }))).toBe(true);
  });

  it('say the plain amount when both have the same name', async () => {
    const { user } = setUp(withGreatKnot({ label: { en: 'Small knot' } }));
    const shown = await changeAfterNight(user, 'Practised fingers');

    expect(
      shown.getAllByText('Only 1 new pick is possible on this occasion.', { ignore: '.sr-only, [hidden]' }),
    ).toHaveLength(1);
  });

  it('are named in German', async () => {
    const { user } = setUp(loft, Locale.German);

    await user.click(await screen.findByRole('button', { name: 'Nachtruhe' }));
    await user.click(await screen.findByRole('button', { name: 'Geübte Finger ändern' }));

    expect(
      await screen.findByText(
        'Bei diesem Anlass ist für Kleiner Knoten und Grosser Knoten zusammen nur 1 neue Wahl möglich.',
      ),
    ).toBeInTheDocument();
  });
});
