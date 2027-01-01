import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useReducer } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, Choice, ChoiceState, OptionDescriptions, PluginPack } from '@lorewyrm/plugin-api';

import { AddEquipment } from '../character-sheet/widgets/inventory-adding';
import { AddEntryDialog } from '../characters/add-entry-dialog';
import { Locale } from '../i18n/locale';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { createFixtureApi } from '../test/api-fixtures';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundleWithPackEntries } from '../test/test-plugin-host';
import { ChoiceField } from './choices/choice-field';
import { workflowDraftReducer } from './workflow-draft';

const cinder = testBundleWithPackEntries('cinder-watch').pack;
const unordered: PluginPack = { ...cinder, entryViews: undefined };

const drills: Choice = {
  id: 'drills',
  type: 'pick',
  count: 2,
  from: { types: ['tool'] },
  label: { en: 'Drilled tools', de: 'Eingeübtes Werkzeug' },
};

function renderListed(children: ReactNode, { locale = Locale.English, descriptions = {} as OptionDescriptions } = {}) {
  return render(
    <Providers locale={locale}>
      <PluginHostProvider
        createPluginHost={() => createTestPluginHost({ describeOptions: () => Promise.resolve(descriptions) })}
      >
        <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi())}>
          {children}
        </RelayEnvironmentProvider>
      </PluginHostProvider>
    </Providers>,
  );
}

function Drills({ pack, choice, state, picked }: DrillsProps) {
  const [draft, dispatch] = useReducer(workflowDraftReducer, {
    stepId: 'choices',
    name: '',
    character: {
      systemId: 'cinder-watch',
      values: {},
      choices: { 'create#drills': { entries: picked ?? [] } },
      entries: [],
    } as CharacterDraft,
    startValues: {},
  });
  return (
    <ChoiceField
      open={{ key: 'create#drills', choice }}
      state={state}
      error={undefined}
      character={draft.character}
      pack={pack}
      pluginId="cinder-watch@0.11.0"
      sheet={null}
      dispatch={dispatch}
    />
  );
}

type DrillsProps = { pack: PluginPack; choice: Choice; state?: ChoiceState; picked?: string[] };

const headings = () => screen.queryAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
const boxes = (names: readonly string[]) => names.map((name) => screen.getByRole('checkbox', { name }));

const inOrder = ['Ember sling', 'Roof hatchet', 'Ash lance', 'Fire hook', 'Long saw', 'Storm lantern', 'Smoke pot'];

describe('lists of entries in the order of the plugin', () => {
  it('shows a choice under the headings of the groups, in their order, with the facts of each entry', async () => {
    const { container } = renderListed(<Drills pack={cinder} choice={drills} />);

    await screen.findByRole('checkbox', { name: 'Ember sling' });

    expect(headings()).toEqual(['Throwing tools', 'Hand tools', 'Other']);
    expect(screen.getAllByRole('checkbox')).toEqual(boxes(inOrder));
    expect(screen.getByRole('checkbox', { name: 'Fire hook' })).toHaveAccessibleDescription(/Heft: 5/);
    await expectNoAxeViolations(container);
  });

  it('keeps the order of the numbers in German', async () => {
    renderListed(<Drills pack={cinder} choice={drills} />, { locale: Locale.German });

    await screen.findByRole('checkbox', { name: 'Glutschleuder' });

    expect(headings()).toEqual(['Wurfgerät', 'Handgerät', 'Sonstiges']);
    expect(screen.getAllByRole('checkbox')).toEqual(
      boxes(['Glutschleuder', 'Dachbeil', 'Aschenlanze', 'Feuerhaken', 'Zugsäge', 'Sturmlaterne', 'Rauchtopf']),
    );
  });

  it('is alphabetical without headings and facts where the plugin says nothing', async () => {
    renderListed(<Drills pack={unordered} choice={drills} />);

    await screen.findByRole('checkbox', { name: 'Ember sling' });

    expect(headings()).toEqual([]);
    expect(screen.getAllByRole('checkbox')).toEqual(
      boxes([...inOrder].sort((left, right) => left.localeCompare(right))),
    );
    expect(screen.queryByText(/Heft/)).not.toBeInTheDocument();
  });

  it('takes only the groups of the plugin when it states one for the choice', async () => {
    const state: ChoiceState = {
      options: { 'cinder-watch:tool:smoke-pot': { group: { order: 1, label: 'Burning' } } },
    };
    renderListed(<Drills pack={cinder} choice={drills} state={state} />);

    await screen.findByRole('checkbox', { name: 'Ember sling' });

    expect(headings()).toEqual(['Burning', 'Other']);
  });

  it('sorts a pick which is no longer offered into its group', async () => {
    const hand: Choice = { ...drills, from: { types: ['tool'], tags: ['hand'] } };
    renderListed(<Drills pack={cinder} choice={hand} picked={['cinder-watch:tool:sling']} />);

    await screen.findByRole('checkbox', { name: 'Ember sling' });

    expect(headings()).toEqual(['Throwing tools', 'Hand tools']);
    expect(screen.getAllByRole('checkbox')[0]).toHaveAccessibleName('Ember sling');
  });

  it('finds a group by its name and drops the empty groups', async () => {
    const many: PluginPack = {
      entries: Array.from({ length: 14 }, (_, index) => ({
        id: `demo:tool:${index}`,
        type: 'tool',
        name: { en: `Tool ${index + 10}` },
        tags: index < 7 ? ['left'] : ['right'],
      })),
      entryViews: {
        tool: {
          groups: [
            { id: 'left', label: { en: 'Portside' }, tags: ['left'] },
            { id: 'right', label: { en: 'Starboard' }, tags: ['right'] },
          ],
        },
      },
    };
    renderListed(<Drills pack={many} choice={drills} />);
    const user = userEvent.setup();

    await user.type(await screen.findByRole('searchbox'), 'starb');

    expect(headings()).toEqual(['Starboard']);
    expect(screen.getAllByRole('checkbox')).toHaveLength(7);
  });

  it('adds an item from its group, found by the name of the group, with its facts', async () => {
    renderListed(
      <AddEquipment
        field={{ id: 'items', widget: 'inventory', bind: 'entries', from: { types: ['wear', 'gear', 'supply'] } }}
        pack={cinder}
        localize={(text) => (typeof text === 'string' ? text : text.en!)}
        onAdd={() => {}}
      />,
    );
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add an item' }));

    const coats = await screen.findByRole('group', { name: 'Coat' });
    expect(
      within(coats)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([expect.stringMatching(/^Oilskin coat 4.*8 cr/), expect.stringMatching(/^Soot coat 6.*12 cr/)]);

    await user.keyboard('ironwork');

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      expect.stringContaining('Iron wedge'),
    ]);
  });

  it('adds an entry from its section in the dialog', async () => {
    renderListed(
      <AddEntryDialog
        pack={cinder}
        pluginId="cinder"
        character={{ systemId: 'cinder', values: {}, choices: {}, entries: [] }}
        stats={{ values: {} }}
        nameOf={(entryId) => entryId}
        kinds={[{ id: 'tool', label: { en: 'Tool' }, from: { types: ['tool'] } }]}
        has={new Set()}
        isProcessing={false}
        refusal={null}
        onSubmit={() => {}}
        onClose={() => {}}
        onReturnFocus={() => {}}
      />,
    );
    const user = userEvent.setup();

    const hand = await screen.findByRole('group', { name: 'Hand tools' });
    expect(within(hand).getAllByRole('radio')).toHaveLength(4);
    expect(within(hand).getByText('Heft: 2')).toBeInTheDocument();
    await expectNoAxeViolations(screen.getByRole('dialog'));

    await user.type(screen.getByRole('searchbox', { name: 'Search entries' }), 'throwing');

    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.queryByRole('group', { name: 'Hand tools' })).not.toBeInTheDocument();
  });
});
