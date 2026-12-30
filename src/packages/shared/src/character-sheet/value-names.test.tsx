import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import {
  type CharacterDraft,
  type PluginBundle,
  pluginKey,
  type SheetField,
  type SheetHeader,
  type SheetSection,
} from '@lorewyrm/plugin-api';

import { AppCommandsProvider } from '../app-commands/app-commands-context';
import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';
import { SheetPlayProvider } from './sheet-play';

const name = 'Tide sense';
const rule = 'lantern-guild:rule:wit';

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
  experience: { plain: 'Its name is only an aria-label, nothing shows it.' },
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
};

function bundleWith({ fields, label = 'Own', header, hasEntry = true }: Sheet): PluginBundle {
  const bundle = testBundle('lantern-guild');
  const section: SheetSection = { id: 'own', label: { en: label }, fields };
  const tide = { label: { en: name }, ...(hasEntry && { entry: rule }) };
  return {
    ...bundle,
    pack: { ...bundle.pack, values: { tide, top: { label: { en: 'Top' } } }, sheet: { header, sections: [section] } },
  };
}

function renderSheet(sheet: Sheet) {
  const bundle = bundleWith(sheet);
  const open = vi.fn();
  const change = vi.fn();
  const host = createTestPluginHost([bundle], {
    deriveStats: () =>
      Promise.resolve({
        values: { tide: 2, top: 5 },
        resources: { tide: { max: 3 } },
        texts: { tide: { en: 'High water' } },
      }),
    describeRolls: () => Promise.resolve([{ id: 'tide', type: 'check', text: '1d20', dice: '1d20' }]),
  });
  const view = render(
    <Providers>
      <PluginHostProvider createPluginHost={() => host}>
        <CompendiumPeekContext value={{ open, campaignId: null }}>
          <AppCommandsProvider>
            <SheetPlayProvider value={{ isFrozen: false, change, changeWithUndo: vi.fn(), changeCurrent: vi.fn() }}>
              <CharacterSheet pack={bundle.pack} pluginId={pluginKey(bundle.manifest)} character={character} />
            </SheetPlayProvider>
          </AppCommandsProvider>
        </CompendiumPeekContext>
      </PluginHostProvider>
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
