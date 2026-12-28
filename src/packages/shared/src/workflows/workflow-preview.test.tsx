import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, PluginPack, SheetSection } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { AdditionsProvider, type ShownAddition } from '../characters/additions-context';
import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { testBundleWithPackEntries } from '../test/test-plugin-host';
import { WorkflowPreview } from './workflow-preview';

let resizeMain: (width: number) => void;

class ResizeObserverFake {
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    if (target.tagName === 'MAIN') {
      resizeMain = (width) =>
        this.callback([{ target, contentRect: new DOMRect(0, 0, width, 0) } as unknown as ResizeObserverEntry], this);
    }
  }
  unobserve() {}
  disconnect() {}
}

const lantern = testBundleWithPackEntries('lantern-guild').pack;
const craft = (id: string) => `lantern-guild:craft:${id}`;

const character: CharacterDraft = {
  systemId: 'lantern-guild',
  level: 2,
  values: {},
  choices: { 'create#extra': { entries: [craft('maps')] } },
  entries: [{ id: 'lantern-guild:path:warden' }, { id: 'lantern-guild:calling:lampwright' }],
  additions: [{ id: craft('lockwork') }],
};

// herbs stands for an entry the plugin adds itself, which the app cannot trace.
const derived: CharacterSheetData = {
  stats: { values: {}, entries: ['wick-trimming', 'maps', 'lockwork', 'herbs'].map((id) => ({ id: craft(id) })) },
  rolls: [],
  hasFailed: false,
};

type Options = {
  pack?: PluginPack;
  sections?: readonly SheetSection[];
  draft?: CharacterDraft;
  sheet?: CharacterSheetData | null;
  additions?: readonly ShownAddition[];
  locale?: Locale;
};

function renderPreview({
  pack = lantern,
  sections = pack.sheet!.sections.filter(({ area }) => area === 'preview'),
  draft = character,
  sheet = derived,
  additions = [{ entryId: craft('lockwork'), note: null, isFromGameMaster: true }],
  locale,
}: Options = {}) {
  return render(
    <Providers locale={locale}>
      <AdditionsProvider value={additions}>
        <main>
          <WorkflowPreview sections={sections} pack={pack} pluginId="lantern-guild" character={draft} sheet={sheet} />
        </main>
      </AdditionsProvider>
    </Providers>,
  );
}

const rowOf = (name: string) => screen.getByText(name).closest('li')!;

describe('WorkflowPreview', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverFake));
  afterEach(() => vi.unstubAllGlobals());

  it('lists each entry once with every origin it has', async () => {
    const { container } = renderPreview();

    const card = await screen.findByRole('complementary', { name: 'What you already have' });
    expect(within(card).getAllByRole('listitem')).toHaveLength(4);
    expect(rowOf('Wick trimming')).toHaveTextContent(/^Wick trimmingWardenLampwright$/);
    expect(rowOf('Map making')).toHaveTextContent(/^Map makingOwn choice$/);
    expect(rowOf('Lockwork')).toHaveTextContent(/^LockworkFrom the game master$/);
    expect(rowOf('Herb lore')).toHaveTextContent(/^Herb loreRules$/);
    expect(within(card).queryByRole('heading', { name: 'Oaths' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('names the feature of a choice of the workflow', async () => {
    const pack: PluginPack = {
      ...lantern,
      workflows: lantern.workflows!.map((workflow) => ({
        ...workflow,
        steps: workflow.steps.map((step) =>
          workflow.id === 'create' && step.id === 'lantern'
            ? {
                ...step,
                choices: [
                  {
                    id: 'extra',
                    type: 'pick',
                    label: { en: 'Extra' },
                    count: 1,
                    from: { types: ['craft'] },
                    feature: 'lantern-guild:path:tinker',
                  },
                ],
              }
            : step,
        ),
      })),
    };

    renderPreview({ pack });

    await screen.findByText('Map making');
    expect(rowOf('Map making')).toHaveTextContent(/^Map makingTinker$/);
  });

  it('counts only the source whose role the field shows and adds its word and bonus', async () => {
    const path = 'lantern-guild:path:tinker';
    const calling = 'lantern-guild:calling:flamekeeper';
    const tool = 'lantern-guild:tool:pick-set';
    const pack: PluginPack = {
      ...lantern,
      entries: lantern.entries.map((entry) =>
        entry.id === calling ? { ...entry, grants: [{ type: 'entry', entry: tool, as: 'proficiency' }] } : entry,
      ),
    };
    const section: SheetSection = {
      id: 'known',
      label: { en: 'Tools' },
      area: 'preview',
      fields: [
        {
          id: 'tools',
          widget: 'entries',
          bind: 'entries.tool',
          roles: ['proficiency'],
          roleLabels: { proficiency: { en: 'Trained' } },
          table: true,
        },
      ],
    };

    renderPreview({
      pack,
      sections: [section],
      draft: { ...character, entries: [{ id: path }, { id: calling }] },
      sheet: {
        stats: { values: {}, entries: [{ id: tool, roles: ['proficiency'] }] },
        rolls: [
          { id: 'picks', type: 'check', entry: tool, proficiency: 'proficient', modifier: 4, dice: '1d20+4', text: '' },
        ],
        hasFailed: false,
      },
    });

    await screen.findByText('Pick set');
    expect(rowOf('Pick set')).toHaveTextContent('Flamekeeper · Trained');
    expect(rowOf('Pick set')).toHaveTextContent('+4');
    expect(rowOf('Pick set')).not.toHaveTextContent('Tinker');
  });

  it('heads the groups the rule system states, as the sheet does', async () => {
    renderPreview({
      sheet: {
        ...derived,
        stats: {
          values: {},
          groups: [{ id: 'hand', label: { en: 'Handwork' } }],
          entries: [{ id: craft('maps') }, { id: craft('wick-trimming'), group: 'hand' }],
        },
      },
    });

    await screen.findByText('Map making');
    expect(within(screen.getByRole('list', { name: 'Handwork' })).getByText('Wick trimming')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Other' })).getByText('Map making')).toBeInTheDocument();
  });

  it('says what will appear before anything is chosen', async () => {
    renderPreview({ draft: { ...character, entries: [], choices: {}, additions: [] }, sheet: null });

    expect(await screen.findByText('What your character has appears here as you choose.')).toBeInTheDocument();
  });

  it('opens the same list as a dialog when the main area is narrow and gives the focus back', async () => {
    const user = userEvent.setup();
    renderPreview();
    await screen.findByText('Wick trimming');

    act(() => resizeMain(1023));
    expect(screen.queryByText('Wick trimming')).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'What you already have' });
    act(() => trigger.focus());
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: 'What you already have' });
    expect(within(dialog).getByText('Wick trimming')).toBeInTheDocument();
    await expectNoAxeViolations(dialog);
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();

    act(() => resizeMain(1024));
    expect(screen.queryByRole('button', { name: 'What you already have' })).not.toBeInTheDocument();
  });

  it('speaks German', async () => {
    renderPreview({ locale: Locale.German });

    expect(await screen.findByRole('complementary', { name: 'Das hast du schon' })).toBeInTheDocument();
    expect(await screen.findByText('Kartenzeichnen')).toBeInTheDocument();
    expect(rowOf('Kartenzeichnen')).toHaveTextContent('Eigene Wahl');
    expect(rowOf('Kräuterkunde')).toHaveTextContent('Regeln');
  });
});

describe('the preview of a plugin with a table of entries', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverFake));
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the slots and shows the list of the entries', async () => {
    const { pack } = testBundleWithPackEntries('ember-choir');
    const sections = pack.sheet!.sections.filter(({ id }) => id === 'breaths' || id === 'verses');
    render(
      <Providers>
        <main>
          <WorkflowPreview
            sections={sections}
            pack={pack}
            pluginId="ember-choir"
            character={{ entries: [{ id: 'ember-choir:calling:cantor' }], choices: {} } as unknown as CharacterDraft}
            sheet={{
              stats: {
                values: {},
                resources: { 'breaths.first': { max: 2, recharge: 'night' } },
                groups: [{ id: 'verse-1', label: { en: '1st verse' }, resources: ['breaths.first'] }],
                entries: [{ id: 'ember-choir:verse:quiet-watch', group: 'verse-1' }],
              },
              rolls: [],
              hasFailed: false,
            }}
          />
        </main>
      </Providers>,
    );

    const preview = within(await screen.findByRole('main'));
    expect(await preview.findByText('Quiet watch')).toBeInTheDocument();
    expect(preview.getByRole('group', { name: /2 of 2 left/ })).toBeInTheDocument();
    expect(preview.queryByRole('table')).not.toBeInTheDocument();
  });
});
