import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft, CharacterEntry, PluginBundle, Shop, Workflow } from '@lorewyrm/plugin-api';

import type { PluginHost } from '../../rule-engine/plugin-host';
import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { createRuleEntries, type RuleEntries } from '../../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../../rule-engine/rule-entries/rule-entries-context';
import { deferred } from '../../test/deferred';
import { findUndoButton } from '../../test/find-undo-button';
import { Providers } from '../../test/render-app';
import { createTestPluginHost, testBundle } from '../../test/test-plugin-host';
import { WorkflowRunner } from '../workflow-runner';

const bundle = testBundle('drift-caravan');
const id = (name: string) => `drift-caravan:${name}`;

const bought = (name: string, quantity: number, bundleSize?: number): CharacterEntry => ({
  id: id(name),
  as: 'purchased',
  quantity,
  ...(bundleSize !== undefined && { bundle: bundleSize }),
});

// Both take the coins: 130 MK.
function drover(entries: CharacterEntry[] = [], kit = 'coins'): CharacterDraft {
  return {
    systemId: 'drift-caravan',
    level: 1,
    values: { stamina: 3 },
    choices: {
      [`${id('role:drover')}#craft`]: { entries: [id('tool:chisel')] },
      [`${id('role:drover')}#kit`]: { options: [kit] },
      [`${id('home:dune')}#kit`]: { options: ['coins'] },
    },
    entries: [{ id: id('role:drover') }, { id: id('home:dune') }, ...entries],
  };
}

type ShownShop = {
  character?: CharacterDraft;
  finished?: CharacterDraft | null;
  workflow?: string;
  step?: string;
  from?: PluginBundle;
  host?: Partial<PluginHost>;
  entries?: RuleEntries | null;
};

function renderShop({
  character = drover(),
  finished = null,
  workflow = 'create',
  step = 'gear',
  from = bundle,
  host: overrides,
  entries = null,
}: ShownShop = {}) {
  const host = createTestPluginHost([from], overrides);
  const complete = vi.fn(() => Promise.resolve());
  const saveDraft = vi.fn((_: { state: string }) => Promise.resolve());
  render(
    <Providers>
      <PluginHostProvider createPluginHost={() => host}>
        <RuleEntriesContext value={entries}>
          <WorkflowRunner
            saving={{ saveDraft, complete, autosaveDelay: 0 }}
            workflow={from.pack.workflows!.find((one) => one.id === workflow)!}
            pack={from.pack}
            pluginId={`${from.manifest.id}@${from.manifest.version}`}
            name="Ada"
            savedStepId={step}
            character={character}
            finished={finished}
          />
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
  const saved = () => (JSON.parse(saveDraft.mock.calls.at(-1)![0].state) as CharacterDraft).entries;
  const purchases = () => saved().filter((entry) => entry.as === 'purchased');
  return { user: userEvent.setup(), complete, saved, purchases };
}

function withSteps(change: (steps: Workflow['steps']) => Workflow['steps']): PluginBundle {
  const workflows = bundle.pack.workflows!.map((one) => ({ ...one, steps: change(one.steps) }));
  return { ...bundle, pack: { ...bundle.pack, workflows } };
}

const toggle = () => screen.findByRole('button', { name: 'Shopping' });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const quantity = (name: string) => screen.getByRole('spinbutton', { name: `${name}: quantity` });
const rowOf = (name: string) => screen.getByRole('rowheader', { name }).closest('tr')!;
const boughtList = () => within(screen.getByRole('list', { name: 'Bought' }));

async function openShop(shown: ReturnType<typeof renderShop>) {
  await shown.user.click(await toggle());
  return shown;
}

describe('shopping in an equipment step', () => {
  it('is closed at first and says what is left, also then', async () => {
    renderShop();

    expect(await toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(await toggle()).toHaveAccessibleDescription('130 MK of 130 MK left');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Bought' })).not.toBeInTheDocument();
  });

  it('shows the sold goods by kind with their facts, groups and prices', async () => {
    const { user } = await openShop(renderShop());

    const table = screen.getByRole('table', { name: 'Gear' });
    expect(within(table).getByRole('columnheader', { name: 'Travel goods' })).toBeInTheDocument();
    for (const column of ['Name', 'Weight', 'Carries', 'Lasts', 'Price', 'Quantity']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeInTheDocument();
    }
    expect(within(table).getAllByRole('columnheader', { name: /Price/ })).toHaveLength(1);
    expect(rowOf('Rope')).toHaveTextContent('Holds a loaded mule');
    expect(rowOf('Rope')).toHaveTextContent('2 MK');
    // The unit stands at each value, the column has none of its own.
    expect(rowOf('Rope')).toHaveTextContent('4 lb.');
    expect(rowOf('Sling pellets, 20 Clay')).toHaveTextContent('4 kn');
    expect(rowOf('Sling pellets, 10 Iron')).toHaveTextContent('3 MK');
    expect(screen.queryByRole('rowheader', { name: 'Whistle' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Tool' }));

    expect(rowOf('Hand loom')).toHaveTextContent('25 MK');
    expect(screen.queryByRole('rowheader', { name: 'Rope' })).not.toBeInTheDocument();
  });

  it('shows the badges of an entry beside its name', async () => {
    const views = bundle.pack.entryViews!;
    const gear = { ...views.gear!, badges: [{ id: 'sturdy', label: { en: 'Sturdy' }, path: 'sturdy' }] };
    const entries = bundle.pack.entries.map((entry) =>
      entry.id === id('gear:rope') ? { ...entry, data: { ...(entry.data as object), sturdy: true } } : entry,
    );
    await openShop(
      renderShop({ from: { ...bundle, pack: { ...bundle.pack, entryViews: { ...views, gear }, entries } } }),
    );

    expect(screen.getByRole('rowheader', { name: /^Rope/ })).toHaveTextContent('Sturdy');
    expect(screen.getByRole('rowheader', { name: 'Tent' })).not.toHaveTextContent('Sturdy');
  });

  it('buys by the piece and by the bundle, each bundle on its own', async () => {
    const shown = await openShop(renderShop());

    await shown.user.click(button('Add Rope'));
    await shown.user.click(button('Add Sling pellets, 20 Clay'));
    await shown.user.click(button('Add Sling pellets, 20 Clay'));
    await shown.user.click(button('Add Sling pellets, 10 Iron'));

    expect(quantity('Sling pellets, 20 Clay')).toHaveValue('40');
    expect(await toggle()).toHaveAccessibleDescription('124 MK 2 kn of 130 MK left');
    expect(
      boughtList()
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringMatching(/^Rope ×1/),
      expect.stringMatching(/^Sling pellets, 20 Clay ×40/),
      expect.stringMatching(/^Sling pellets, 10 Iron ×10/),
    ]);
    await waitFor(() =>
      expect(shown.purchases()).toEqual([
        bought('gear:rope', 1),
        bought('gear:sling-pellets', 40, 20),
        bought('gear:sling-pellets', 10, 10),
      ]),
    );
  });

  it('works with the keyboard', async () => {
    const { user } = renderShop();
    (await toggle()).focus();

    await user.keyboard('{Enter}');
    button('Add Rope').focus();
    await user.keyboard('{Enter}{Enter}');

    expect(quantity('Rope')).toHaveValue('2');
    await user.tab({ shift: true });
    expect(quantity('Rope')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(quantity('Rope')).toHaveValue('3');
  });

  it('keeps a button that the money does not reach for focusable and says what is missing', async () => {
    const shown = await openShop(renderShop({ character: drover([bought('gear:tent', 4)]) }));
    await shown.user.click(await screen.findByRole('tab', { name: 'Tool' }));

    const add = button('Add Hand loom');
    add.focus();
    await shown.user.keyboard('{Enter}');

    expect(add).toHaveFocus();
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('Needs 15 MK more');
    expect(quantity('Hand loom')).toHaveValue('0');
  });

  it('takes no typed quantity above what the money allows, and steps a bundle down to whole ones', async () => {
    const shown = await openShop(renderShop());

    await shown.user.clear(quantity('Rope'));
    await shown.user.type(quantity('Rope'), '500{Enter}');

    expect(quantity('Rope')).toHaveValue('65');
    expect(await toggle()).toHaveAccessibleDescription('0 MK of 130 MK left');

    await shown.user.clear(quantity('Rope'));
    await shown.user.type(quantity('Rope'), '0{Enter}');
    await shown.user.clear(quantity('Sling pellets, 20 Clay'));
    await shown.user.type(quantity('Sling pellets, 20 Clay'), '3999{Enter}');

    expect(quantity('Sling pellets, 20 Clay')).toHaveValue('3980');
  });

  it('finds goods of every kind by their name', async () => {
    const shown = await openShop(renderShop());

    await shown.user.type(screen.getByRole('searchbox', { name: 'Search the shop' }), 'l');

    expect(screen.getByRole('table', { name: 'Gear' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Tool' })).toBeInTheDocument();
    await shown.user.type(screen.getByRole('searchbox', { name: 'Search the shop' }), 'zz');
    expect(screen.getByText('Nothing in the shop matches this.')).toBeInTheDocument();
  });

  it('gives back from the list while the shop is closed, with an undo', async () => {
    const shown = renderShop({ character: drover([bought('gear:rope', 2), bought('gear:torch', 1)]) });
    await toggle();

    await shown.user.click(boughtList().getByRole('button', { name: 'Give back 1 of Rope' }));
    expect(await toggle()).toHaveAccessibleDescription('127 MK 8 kn of 130 MK left');
    expect(boughtList().getByRole('button', { name: 'Give back Rope' })).toHaveFocus();

    await shown.user.click(boughtList().getByRole('button', { name: 'Give back Rope' }));
    expect(boughtList().getByRole('button', { name: 'Give back Torch' })).toHaveFocus();
    await waitFor(() => expect(shown.purchases()).toEqual([bought('gear:torch', 1)]));

    await shown.user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(shown.purchases()).toEqual([bought('gear:rope', 1), bought('gear:torch', 1)]));
  });

  it('keeps the purchases when the package leaves too little money, says how much and blocks finishing', async () => {
    const shown = renderShop({ character: drover([bought('tool:loom', 3)]) });
    await toggle();

    await shown.user.click(screen.getByRole('radio', { name: 'Road package' }));

    const message = 'The purchases cost 10 MK more than the money of the character. Give something back.';
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(await toggle()).toHaveAccessibleDescription('10 MK short');
    expect(boughtList().getByRole('listitem')).toHaveTextContent('Hand loom ×3');
    await shown.user.click(button('Next'));
    expect(await screen.findByText(message)).toBeInTheDocument();
    await shown.user.click(button('Finish'));
    expect(shown.complete).not.toHaveBeenCalled();

    await shown.user.click(button('Back'));
    await shown.user.click(boughtList().getByRole('button', { name: 'Give back 1 of Hand loom' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await shown.user.click(button('Next'));
    await shown.user.click(button('Finish'));
    await waitFor(() => expect(shown.complete).toHaveBeenCalled());
  });

  it('names what is not sold in this shop and lets it go', async () => {
    const shown = renderShop({ character: drover([bought('gear:whistle', 1)]) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Whistle is not sold in this shop. Give it back.');
    expect(boughtList().getByRole('listitem')).toHaveTextContent('Not sold');

    await shown.user.click(boughtList().getByRole('button', { name: 'Give back Whistle' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('ticks nothing in the free list for what was bought', async () => {
    const earlier = drover([bought('gear:rope', 2)]);
    renderShop({ character: earlier, finished: earlier, workflow: 'level-up', step: 'pack' });

    expect(await screen.findByRole('checkbox', { name: 'Rope' })).not.toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Rope: equipped' })).not.toBeInTheDocument();
  });

  it('does not list what was bought where the step does not offer it', async () => {
    const earlier = drover([bought('gear:rope', 2), { id: id('gear:whistle') }]);
    const options = () => Promise.resolve({ entries: [] });
    renderShop({ character: earlier, finished: earlier, workflow: 'level-up', step: 'pack', host: { options } });

    expect(await screen.findByRole('checkbox', { name: 'Whistle' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Rope' })).not.toBeInTheDocument();
  });

  it('adds what undo brings back to what was bought since', async () => {
    const shown = await openShop(renderShop({ character: drover([bought('gear:rope', 2)]) }));

    await shown.user.click(boughtList().getByRole('button', { name: 'Give back Rope' }));
    for (let count = 0; count < 5; count++) {
      await shown.user.click(button('Add Rope'));
    }
    await shown.user.click(await findUndoButton((await screen.findByText('Rope given back')).closest('li')!));

    await waitFor(() => expect(shown.purchases()).toEqual([bought('gear:rope', 7)]));
  });

  it('names a problem once in the step, and counts it in the stepper', async () => {
    const shown = renderShop({ character: drover([bought('tool:loom', 6)]) });
    const message = /^The purchases cost 20 MK more/;
    await screen.findByText(message);

    await shown.user.click(button('Next'));
    expect(await screen.findAllByText(message)).toHaveLength(1);
    await shown.user.click(button('Back'));

    expect(await screen.findAllByText(message)).toHaveLength(1);
    expect(screen.queryByText('This step is not complete yet')).not.toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Steps' })).getByText(/current, 1 open/)).toBeInTheDocument();
  });

  it('names a problem once when the step is the last one and finishing fails', async () => {
    const shown = renderShop({
      character: drover([bought('tool:loom', 6)]),
      from: withSteps((steps) => steps.filter(({ kind }) => kind !== 'review')),
    });
    await toggle();

    await shown.user.click(button('Finish'));

    expect(await screen.findByRole('button', { name: /^Gear 1 open/ })).toBeVisible();
    expect(screen.getAllByText(/^The purchases cost 20 MK more/)).toHaveLength(1);
    expect(shown.complete).not.toHaveBeenCalled();
  });

  it('keeps a bought rope apart from the free one of the step', async () => {
    const shown = await openShop(renderShop({ character: drover([{ id: id('gear:whistle') }]) }));
    await shown.user.click(button('Add Rope'));

    expect(screen.getByRole('checkbox', { name: 'Whistle' })).toBeChecked();
    await shown.user.click(screen.getByRole('checkbox', { name: 'Whistle' }));
    await waitFor(() => expect(shown.purchases()).toEqual([bought('gear:rope', 1)]));
  });

  it('stays as it was for a step without a shop', async () => {
    renderShop({ workflow: 'level-up', step: 'pack', finished: drover() });

    await screen.findByRole('heading', { name: 'More equipment' });
    expect(screen.queryByRole('button', { name: 'Shopping' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Shopping' })).not.toBeInTheDocument();
  });

  it('lists earlier purchases where there is no shop, without a way to change them', async () => {
    const earlier = drover([bought('gear:rope', 2)]);
    renderShop({ character: earlier, finished: earlier, workflow: 'level-up', step: 'pack' });

    expect(await screen.findByRole('list', { name: 'Bought' })).toHaveTextContent('Rope ×2');
    expect(screen.queryByRole('button', { name: /^Give back/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Shopping' })).not.toBeInTheDocument();
  });
});

describe('bought entries of a book', () => {
  const saddle = {
    id: id('gear:ivory-saddle'),
    type: 'gear',
    name: { en: 'Ivory saddle' },
    data: { cost: { amount: 30, currency: 'mk' } },
  };
  const shop: Shop = {
    entries: { types: ['gear'] },
    price: 'cost',
    currencies: [
      { key: 'mk', label: { en: 'MK' }, value: 10 },
      { key: 'kn', label: { en: 'kn' }, value: 1 },
    ],
    budget: [{ currency: 'mk', amount: 130 }],
  };
  // The plugin itself needs no book here, as one that looks only at its own entries.
  const options: PluginHost['options'] = (_, { step }) => Promise.resolve(step === 'gear' ? { shop } : {});
  const character = drover([bought('gear:ivory-saddle', 2)]);
  const found = (isOpen: boolean) => [{ entry: saddle, isOpen, isInCompendium: true }];
  const book = (saddles: () => Promise<ReturnType<typeof found>>) =>
    createRuleEntries(bundle.pack, {
      byFilter: () => Promise.resolve([]),
      byIds: (ids) => (ids.includes(saddle.id) ? saddles() : Promise.resolve([])),
    });

  it('says what is left only when they are loaded', async () => {
    const loading = deferred<ReturnType<typeof found>>();
    const shown = await openShop(renderShop({ character, host: { options }, entries: book(() => loading.promise) }));

    expect(await toggle()).toHaveAccessibleDescription('Loading the money left');
    expect(screen.queryByText(/of 130 MK left/)).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    loading.resolve(found(true));

    await waitFor(async () => expect(await toggle()).toHaveAccessibleDescription('70 MK of 130 MK left'));
    await shown.user.click(await screen.findByRole('button', { name: 'Add Rope' }));
    expect(await toggle()).toHaveAccessibleDescription('68 MK of 130 MK left');
  });

  it.each(['gear', 'review'])('offers to load them again in the step %s when that failed', async (step) => {
    let isOnline = false;
    const entries = book(() => (isOnline ? Promise.resolve(found(true)) : Promise.reject(new Error('offline'))));
    const { user } = renderShop({ character, step, host: { options }, entries });

    expect(await screen.findByText('The purchases could not be loaded')).toBeInTheDocument();
    // The starting money needs no purchases and stays, only what is left of it would be a guess
    expect(screen.queryByText(/MK left|Money (left|missing)/)).not.toBeInTheDocument();

    isOnline = true;
    await user.click(button('Try again'));

    expect(
      (await screen.findAllByText(step === 'gear' ? '70 MK of 130 MK left' : 'Money left: 70 MK'))[0],
    ).toBeVisible();
    expect(screen.queryByText('The purchases could not be loaded')).not.toBeInTheDocument();
  });

  it('are called by their name when the book is locked', async () => {
    renderShop({ character, host: { options }, entries: book(() => Promise.resolve(found(false))) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Ivory saddle is not sold in this shop. Give it back.');
    expect(boughtList().getByRole('listitem')).toHaveTextContent('Ivory saddle ×2');
  });
});

describe('purchases without an equipment step', () => {
  const message = 'There is no shop, so nothing can be bought. Give the purchases back.';
  const from = withSteps((steps) =>
    steps.map((step) => (step.kind === 'equipment' ? { ...step, when: { value: 'level', min: 2 } } : step)),
  );

  it('are counted and named on the overview, and given back there', async () => {
    const shown = renderShop({
      character: drover([bought('gear:rope', 2), bought('gear:torch', 1)]),
      step: 'review',
      from,
    });

    expect(await screen.findAllByText(message)).toHaveLength(1);
    expect(screen.queryByText('Everything is chosen')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Review 1 open/ })).toBeVisible();
    expect(within(screen.getByRole('list', { name: 'Steps' })).getByText(/current, 1 open/)).toBeInTheDocument();

    await shown.user.click(boughtList().getByRole('button', { name: 'Give back Rope' }));
    await shown.user.click(boughtList().getByRole('button', { name: 'Give back Torch' }));

    expect(screen.getByRole('heading', { name: 'Review' })).toHaveFocus();
    expect(await screen.findByText('Everything is chosen')).toBeInTheDocument();
    await shown.user.click(button('Finish'));
    await waitFor(() => expect(shown.complete).toHaveBeenCalled());
    expect(shown.purchases()).toEqual([]);
  });

  it('go back to those of the finished character', async () => {
    const earlier = [bought('gear:rope', 2), bought('gear:torch', 1)];
    const shown = renderShop({
      character: drover([bought('gear:rope', 1)]),
      finished: drover(earlier),
      step: 'review',
      from,
    });

    await shown.user.click(await screen.findByRole('button', { name: 'Restore the earlier purchases' }));

    await waitFor(() => expect(shown.purchases()).toEqual(earlier));
    expect(await screen.findByText('Everything is chosen')).toBeInTheDocument();
  });
});

describe('bought things on the overview', () => {
  it('names them as bought and says what money is left', async () => {
    renderShop({ character: drover([bought('gear:rope', 2), bought('gear:sling-pellets', 20, 20)]), step: 'review' });

    const received = await screen.findByRole('region', { name: 'What you receive' });
    await waitFor(() => expect(received).toHaveTextContent('Money left: 125 MK 6 kn'));
    expect(received).toHaveTextContent('Rope ×2 Bought');
    expect(await screen.findByRole('region', { name: 'Gear' })).toHaveTextContent(
      'Rope ×2, Sling pellets, 20 Clay ×20',
    );
  });
});
