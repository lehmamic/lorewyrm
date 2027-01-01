import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import {
  type CharacterDraft,
  type CharacterPlay,
  type Entry,
  type LocalizedText,
  type PluginBundle,
  pluginKey,
  type SheetField,
  type SheetHeader,
  type SheetSection,
} from '@lorewyrm/plugin-api';

import { AppCommandsProvider } from '../app-commands/app-commands-context';
import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { createLocalRuleEntries } from '../rule-engine/rule-entries/create-local-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import { createFixtureApi } from '../test/api-fixtures';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';
import { SheetPlayProvider } from './sheet-play';

const name = 'Tide sense';
const rule = 'lantern-guild:rule:wit';
const isRule = ({ id }: Entry) => id === rule;
const compendium = [{ originalLanguage: 'en', entries: testBundle('lantern-guild').pack.entries.filter(isRule) }];

type Answer = { linked: Omit<SheetField, 'id' | 'widget'> } | { plain: string };

const value = { linked: { bind: 'values.tide' } };
const monitor = { linked: { bind: 'values.tide', max: 'values.top' } };
const text = { linked: { bind: 'texts.tide' } };
const resource = { linked: { bind: 'resources.tide' } };
const notAValue = { plain: 'It is not bound to a value.' };

const answers = {
  number: value,
  stat: value,
  resource: value,
  ability: value,
  toggle: value,
  'value-list': value,
  track: monitor,
  'condition-monitor': monitor,
  text,
  markdown: text,
  'hit-points': resource,
  'resource-list': resource,
  'pool-roller': { linked: { bind: 'values.tide', action: { id: 'tide', type: 'pool', pool: ['tide'] } } },
  roll: { linked: { bind: 'values.tide', roll: 'tide' } },
  experience: { plain: 'Only its short name XP stands there, and that is tested below.' },
  'slot-grid': notAValue,
  entries: notAValue,
  tags: notAValue,
  conditions: notAValue,
  attacks: notAValue,
  inventory: notAValue,
  notes: notAValue,
  actions: notAValue,
  aliases: notAValue,
} satisfies Record<SheetField['widget'], Answer>;

const linked = Object.entries(answers as Record<SheetField['widget'], Answer>).flatMap(([widget, answer]) =>
  'linked' in answer ? [{ id: 'field', widget: widget as SheetField['widget'], ...answer.linked }] : [],
);

const character: CharacterDraft = { systemId: 'lantern-guild', level: 1, values: {}, choices: {}, entries: [] };

type Sheet = {
  fields: [SheetField, ...SheetField[]];
  label?: string;
  header?: SheetHeader;
  hasEntry?: boolean;
  more?: SheetSection[];
  uses?: number;
  play?: CharacterPlay;
  note?: LocalizedText;
};

function bundleWith({ fields, label = 'Own', header, hasEntry = true, more = [] }: Sheet): PluginBundle {
  const bundle = testBundle('lantern-guild');
  const section: SheetSection = { id: 'own', label: { en: label }, fields };
  const tide = { label: { en: name }, ...(hasEntry && { entry: rule }) };
  return {
    ...bundle,
    pack: {
      ...bundle.pack,
      entries: bundle.pack.entries.filter((entry) => !isRule(entry)),
      values: { tide, top: { label: { en: 'Top' } } },
      sheet: { header, sections: [section, ...more] },
    },
  };
}

function renderSheet(sheet: Sheet) {
  const bundle = bundleWith(sheet);
  const open = vi.fn();
  const change = vi.fn();
  const host = createTestPluginHost([bundle], {
    deriveStats: () =>
      Promise.resolve({
        values: { ...(!sheet.play && { tide: 2 }), top: 5 },
        resources: { ...(!sheet.play && { tide: { max: sheet.uses ?? 3, note: sheet.note } }), empty: { max: 4 } },
        texts: { tide: { en: 'High water' } },
      }),
    describeRolls: () => Promise.resolve([{ id: 'tide', type: 'check', text: '1d20', dice: '1d20' }]),
  });
  const entries = createLocalRuleEntries({ pack: bundle.pack, compendium, locale: 'en' });
  const view = render(
    <Providers>
      <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi())}>
        <PluginHostProvider createPluginHost={() => host}>
          <CompendiumPeekContext value={{ open, campaignId: null }}>
            <AppCommandsProvider>
              <RuleEntriesContext value={entries}>
                <SheetPlayProvider value={{ isFrozen: false, change, changeWithUndo: vi.fn(), changeCurrent: vi.fn() }}>
                  <CharacterSheet
                    pack={bundle.pack}
                    pluginId={pluginKey(bundle.manifest)}
                    character={{ ...character, play: sheet.play }}
                  />
                </SheetPlayProvider>
              </RuleEntriesContext>
            </AppCommandsProvider>
          </CompendiumPeekContext>
        </PluginHostProvider>
      </RelayEnvironmentProvider>
    </Providers>,
  );
  return { ...view, open, change };
}

const ruleLinks = (within_ = screen.queryAllByRole('button', { name })) =>
  within_.filter((button) => !button.hasAttribute('aria-pressed'));

const findRuleLink = () =>
  waitFor(() => {
    const [link, ...more] = ruleLinks();
    expect(more).toEqual([]);
    expect(link).toBeDefined();
    return link!;
  });

const nested = (container: HTMLElement) => container.querySelector(':is(a, button) :is(a, button)');

describe('the name of a value', () => {
  it.each(linked)('opens its rule on the widget $widget', async (field) => {
    const { container, open, change } = renderSheet({ fields: [field] });

    await userEvent.click(await findRuleLink());

    expect(open).toHaveBeenCalledWith(rule);
    expect(change).not.toHaveBeenCalled();
    expect(nested(container)).toBeNull();
    await expectNoAxeViolations(container);
  });

  it.each(linked)('is plain text on the widget $widget without a rule', async (field) => {
    renderSheet({ fields: [field], hasEntry: false });

    expect((await screen.findAllByText(name)).length).toBeGreaterThan(0);
    expect(ruleLinks()).toEqual([]);
  });

  it.each([
    ['a chip', []],
    ['a card', [{ id: 'other', widget: 'number', bind: 'values.top' } as const]],
  ])('stands apart from the toggle shown as %s', async (_, others) => {
    const user = userEvent.setup();
    const { open, change } = renderSheet({
      fields: [{ id: 'field', widget: 'toggle', bind: 'values.tide' }, ...others],
    });

    await user.click(await findRuleLink());
    await user.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(2);
    expect(change).not.toHaveBeenCalled();

    const toggle = screen.getByRole('button', { name, pressed: true });
    toggle.focus();
    await user.keyboard(' ');
    await user.click(toggle);
    expect(change).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['off', {}],
    ['on', { values: { tide: 1 } }],
  ])('opens its rule when only the player enters the value and it is %s', async (state, play) => {
    const { open, change } = renderSheet({ fields: [{ id: 'field', widget: 'toggle', bind: 'values.tide' }], play });

    await userEvent.click(await findRuleLink());
    expect(open).toHaveBeenCalledWith(rule);
    expect(change).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name, pressed: state === 'on' }));
    expect(change).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledOnce();
  });

  it.each([
    ['its widget', undefined],
    ['the head of the sheet', { progress: 'own' }],
  ])('opens the rule of the experience from %s before the character has any', async (_, header) => {
    const { container, open, change } = renderSheet({
      fields: [{ id: 'field', widget: 'experience', bind: 'values.tide', max: 'values.top' }],
      header,
      play: {},
    });

    const link = await screen.findByRole('button', { name: 'XP' });
    expect(link.parentElement).toHaveTextContent('0 of 5 XP');
    await userEvent.click(link);
    expect(open).toHaveBeenCalledWith(rule);
    expect(change).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('stands in the heading of a section that leaves out the label', async () => {
    renderSheet({ fields: [{ id: 'field', widget: 'text', bind: 'texts.tide' }], label: name });

    const heading = await screen.findByRole('heading', { name });
    expect(within(heading).getByRole('button', { name })).toBeInTheDocument();
    expect(ruleLinks()).toHaveLength(1);
  });

  it('stands in the heading of the card of the hit points', async () => {
    renderSheet({
      fields: [{ id: 'field', widget: 'hit-points', bind: 'resources.tide' }],
      label: 'Health',
      header: { hitPoints: 'own' },
    });

    const heading = await screen.findByRole('heading', { name: 'Health' });
    expect(within(heading).getByRole('button', { name: 'Health' })).toBeInTheDocument();
  });

  it.each([undefined, { hitPoints: 'own' }])(
    'says at the hit points what was chosen, with the header %o',
    async (header) => {
      const { open } = renderSheet({
        fields: [{ id: 'field', widget: 'hit-points', bind: 'resources.tide' }],
        header,
        note: { en: `Chosen: [Ebb](entry:${rule}).` },
      });

      await userEvent.click(await screen.findByRole('button', { name: 'Ebb' }));

      expect(open).toHaveBeenCalledWith(rule);
    },
  );

  it('links the name in the heading of the card at zero hit points', async () => {
    renderSheet({
      fields: [{ id: 'field', widget: 'hit-points', bind: 'resources.empty' }],
      header: { hitPoints: 'own', atZero: 'last' },
      more: [
        {
          id: 'last',
          label: { en: name },
          fields: [{ id: 'marks', widget: 'resource-list', bind: 'resources.tide', marks: true }],
        },
      ],
    });
    await userEvent.click(await screen.findByRole('button', { name: `Show ${name}` }));

    const heading = await screen.findByRole('heading', { name });
    expect(within(heading).getByRole('button', { name })).toBeInTheDocument();
  });

  it('opens its rule from a counter with too many uses for marks', async () => {
    const { open } = renderSheet({
      fields: [{ id: 'field', widget: 'resource-list', bind: 'resources.tide' }],
      uses: 20,
    });

    await userEvent.click(await findRuleLink());
    expect(open).toHaveBeenCalledWith(rule);
  });

  it('is linked once where a list names it under a heading of the same name', async () => {
    renderSheet({ fields: [{ id: 'field', widget: 'resource-list', bind: 'resources.tide' }], label: name });

    expect((await findRuleLink()).closest('h2, h3')).toBeNull();
  });

  it('keeps its value beside it in the identity line', async () => {
    const { container, open } = renderSheet({
      fields: [{ id: 'field', widget: 'number', bind: 'values.tide' }],
      header: { identity: 'own' },
    });

    const link = await findRuleLink();
    expect(link.closest('p')).toHaveTextContent(`${name} 2`);
    await userEvent.click(link);
    expect(open).toHaveBeenCalledWith(rule);
    await expectNoAxeViolations(container);
  });

  it('opens its rule from a fact of a detail group', async () => {
    renderSheet({
      fields: [
        { id: 'field', widget: 'text', bind: 'texts.tide' },
        { id: 'aliases', widget: 'aliases', bind: 'aliases' },
      ],
    });

    const link = await findRuleLink();
    expect(link.closest('dt')).not.toBeNull();
  });
});
