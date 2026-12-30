import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, ChoiceState, Entry, PluginPack, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import type { OfferedChoice } from '../../features/offered-choices';
import { traceEntries } from '../../rule-engine/character-entries';
import { packFind } from '../../rule-engine/pack-find';
import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { createRuleEntries } from '../../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../../rule-engine/rule-entries/rule-entries-context';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { StepInputsProvider } from '../step-inputs';
import { useFallenChoices } from '../use-fallen-choices';
import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflow-draft';
import { ChoicesStep } from './choices-step';

const entry = (id: string, name: string, more: Partial<Entry> = {}): Entry => ({
  id,
  type: id.split(':')[1]!,
  name: { en: name },
  ...more,
});

const tunes = (id: string, count: number, more: object = {}) => ({
  id,
  type: 'pick' as const,
  count,
  label: { en: 'Tunes' },
  from: { types: ['song'] },
  grantAs: 'known',
  ...more,
});
const joined = { list: 'keeper-tunes' };

const keeper = 'demo:class:keeper';
const calling = 'demo:feature:calling';
const voice = 'demo:feature:voice';
const whisper = 'demo:feature:whisper';
const gift = 'demo:feat:gift';

const pack: PluginPack = {
  entries: [
    entry(keeper, 'Keeper', {
      grants: [
        { type: 'entry', entry: calling },
        { type: 'entry', entry: whisper },
        { type: 'entry', entry: 'demo:song:hum', as: 'known' },
      ],
      choices: [tunes('tunes', 2, { ...joined, feature: voice })],
      progression: {
        track: 'level',
        steps: [
          { at: 2, choices: [tunes('later', 1, { list: 'studies', feature: voice })] },
          { at: 3, choices: [tunes('latest', 1, { list: 'studies', feature: voice })] },
        ],
      },
    }),
    entry(calling, 'Calling', {
      choices: [
        {
          id: 'craft',
          type: 'pick',
          count: 1,
          label: { en: 'Craft' },
          options: [
            {
              id: 'chorister',
              label: { en: 'Chorister' },
              grants: [{ type: 'choice', choice: tunes('extra', 1, joined) }],
            },
            { id: 'porter', label: { en: 'Porter' }, grants: [] },
          ],
        },
      ],
    }),
    entry(voice, 'Voice', { description: { en: 'You sing for the guild.' } }),
    entry(whisper, 'Whisper', { grants: [{ type: 'entry', entry: 'demo:song:hum', as: 'known' }] }),
    entry(gift, 'Gift', { choices: [tunes('gift', 1)] }),
    entry('demo:origin:plain', 'Plain', { choices: [tunes('origin', 1)] }),
    ...['Alder', 'Birch', 'Cedar', 'Hum'].map((name) => entry(`demo:song:${name.toLowerCase()}`, name)),
  ],
};
const find = packFind((id: string) => pack.entries.find((candidate) => candidate.id === id) ?? null, {});
const song = (...names: string[]) => ({ entries: names.map((name) => `demo:song:${name}`) });

const songs: WorkflowStep = { id: 'songs', kind: 'choices', label: { en: 'Songs' } };
const later: WorkflowStep = { id: 'later', kind: 'choices', label: { en: 'Later' } };
const workflow: Workflow = { id: 'create', kind: 'create', label: { en: 'Create' }, steps: [songs] };

const askedOf = (character: CharacterDraft) => traceEntries(character, find).flatMap(({ choices }) => choices);

type Setup = {
  entries?: string[];
  choices?: CharacterDraft['choices'];
  level?: number;
  only?: (key: string) => boolean;
  states?: (character: CharacterDraft) => Record<string, ChoiceState>;
  gains?: string[];
  elsewhere?: OfferedChoice[];
  kept?: CharacterDraft['choices'];
  locked?: string;
};

function setUp({
  entries = [keeper, gift],
  choices = { [`${calling}#craft`]: { options: ['chorister'] } },
  level = 1,
  only = () => true,
  states,
  gains,
  elsewhere = [],
  kept,
  locked,
}: Setup = {}) {
  const openStep = vi.fn();
  const saved: { character?: CharacterDraft } = {};
  const ruleEntries = createRuleEntries(
    pack,
    {
      byFilter: () => Promise.resolve([]),
      byIds: () => Promise.resolve([]),
    },
    new Map(),
    'demo@1.0.0',
  );
  if (locked) {
    const found = ruleEntries.find;
    ruleEntries.find = (id) => (id === locked ? { ...found(id)!, isOpen: false } : found(id));
  }
  function Harness() {
    const [state, dispatch] = useReducer(
      (current: WorkflowDraftState, action: WorkflowDraftAction) => reduceWithEntries(current, action, find),
      {
        stepId: songs.id,
        name: 'Ada',
        character: { systemId: 'demo', level, values: {}, choices, entries: entries.map((id) => ({ id })) },
        startValues: {},
      },
    );
    saved.character = state.character;
    const asked = askedOf(state.character).filter(({ key }) => only(key));
    const offered = [...asked.map((open) => ({ ...open, step: songs })), ...elsewhere];
    const fallen = useFallenChoices(offered, state.character.choices, true, state.fallen, find);
    const openIssues = asked.flatMap(({ key, choice }) => {
      const { entries: picked = [], options = [] } = state.character.choices[key] ?? {};
      return choice.type === 'pick' && picked.length + options.length < (choice.count as number)
        ? [{ code: 'missing', choice: key, message: 'Choose.' }]
        : [];
    });
    return (
      <ChoicesStep
        workflow={workflow}
        steps={[songs, later]}
        step={songs}
        label="Songs"
        state={state}
        options={{ choices: asked, states: states?.(state.character), gains }}
        areOptionsCurrent
        issues={[]}
        openIssues={openIssues}
        optionsByStep={null}
        offered={offered}
        pack={pack}
        pluginId="demo@1.0.0"
        sheet={null}
        finished={null}
        openStep={openStep}
        dispatch={dispatch}
        fallenNames={fallen.map(({ text }) => text)}
      />
    );
  }
  const { container } = render(
    <Providers>
      <PluginHostProvider createPluginHost={() => createTestPluginHost({})}>
        <RuleEntriesContext value={ruleEntries}>
          <StepInputsProvider value={kept ? { kept: { entries: [], choices: kept } } : {}}>
            <Harness />
          </StepInputsProvider>
        </RuleEntriesContext>
      </PluginHostProvider>
    </Providers>,
  );
  const user = userEvent.setup();
  const row = (name: RegExp) => screen.findByRole('button', { name });
  const field = () => within(screen.getAllByRole('group', { name: 'Tunes' })[0]!);
  return { user, container, openStep, row, field, picks: () => saved.character!.choices };
}

const tunesKey = `${keeper}#tunes`;
const extraKey = `${calling}#extra`;
const giftKey = `${gift}#gift`;

describe('a joined list in the block of its source', () => {
  it('explains its sum and stores every pick with its own choice', async () => {
    const { user, container, row, field, picks } = setUp();

    expect(await row(/^Voice ?1 open$/)).toHaveAttribute('aria-expanded', 'true');
    expect(field().getByText(/^Choose 3:/)).toHaveTextContent('Choose 3: 2 from Keeper, 1 from Calling: Chorister');
    await expectNoAxeViolations(container);

    field().getByRole('checkbox', { name: 'Alder' }).focus();
    await user.keyboard(' ');
    await user.click(field().getByRole('checkbox', { name: 'Birch' }));
    await user.click(field().getByRole('checkbox', { name: 'Cedar' }));

    expect(picks()[tunesKey]).toEqual(song('alder', 'birch'));
    expect(picks()[extraKey]).toEqual(song('cedar'));
  });

  it('keeps one source as it is named on a field', async () => {
    setUp({ choices: {} });

    await screen.findByRole('group', { name: 'Tunes' });
    expect(screen.queryByText(/^Choose 3:/)).not.toBeInTheDocument();
  });

  it('loses only the picks of a source that goes, and names them until they are chosen again', async () => {
    const { user, row, field, picks } = setUp({
      choices: {
        [`${calling}#craft`]: { options: ['chorister'] },
        [tunesKey]: song('alder', 'birch'),
        [extraKey]: song('cedar'),
      },
    });

    await user.click(await row(/^Calling/));
    await user.click(screen.getByRole('radio', { name: 'Porter' }));

    expect(picks()[tunesKey]).toEqual(song('alder', 'birch'));
    expect(picks()[extraKey]).toBeUndefined();
    const notice = screen.getByText('No longer yours: Cedar (Calling: Chorister)');
    expect(screen.getByRole('status')).toContainElement(notice);

    await user.click(screen.getByRole('radio', { name: 'Chorister' }));
    expect(await row(/^Voice ?1 open$/)).toHaveAttribute('aria-expanded', 'true');
    await user.click(field().getByRole('checkbox', { name: 'Cedar' }));
    expect(screen.queryByText(/^No longer yours/)).not.toBeInTheDocument();
  });

  it('puts a swapped pick back where it was before', async () => {
    const studies = { [`${keeper}#later`]: song('alder'), [`${keeper}#latest`]: song('birch') };
    const { user, row, field, picks } = setUp({
      entries: [keeper],
      level: 3,
      choices: studies,
      kept: studies,
      only: (key) => key.startsWith(`${keeper}#late`),
    });

    await user.click(await row(/^Voice/));
    await user.click(field().getByRole('checkbox', { name: 'Alder' }));
    await user.click(field().getByRole('checkbox', { name: 'Birch' }));
    await user.click(field().getByRole('checkbox', { name: 'Birch' }));

    expect(picks()[`${keeper}#latest`]).toEqual(song('birch'));
    expect(picks()[`${keeper}#later`]).toBeUndefined();
  });

  it('leaves a pick of another block open and names where it is from, until a limit locks it', async () => {
    const owned = [{ id: 'demo:song:alder', label: 'Alder', origin: 'Keeper', repeatable: true }];
    const { row, field } = setUp({
      choices: {
        [`${calling}#craft`]: { options: ['chorister'] },
        [tunesKey]: song('alder', 'birch'),
        [extraKey]: song('cedar'),
      },
      states: () => ({
        [giftKey]: { owned, limits: [{ options: ['demo:song:birch'], max: 0, reason: 'Sung already.' }] },
      }),
    });

    expect(await row(/^Gift ?1 open$/)).toHaveAttribute('aria-expanded', 'true');

    const alder = await field().findByRole('radio', { name: 'Alder' });
    expect(alder).toHaveAccessibleDescription(/Keeper/);
    expect(alder).not.toHaveAttribute('aria-disabled', 'true');
    expect(field().queryByRole('radio', { name: 'Birch' })).not.toBeInTheDocument();
  });
});

describe('the blocks of a step', () => {
  it('opens one block after the other and says what a closed one misses', async () => {
    const { user, row, field } = setUp();

    const voiceRow = await row(/^Voice ?1 open$/);
    const giftRow = await row(/^Gift ?1 open$/);
    expect(voiceRow).toHaveAttribute('aria-expanded', 'true');
    expect(giftRow).toHaveAttribute('aria-expanded', 'false');
    expect(giftRow).toHaveAccessibleDescription('Still to choose: Tunes');

    await user.click(field().getByRole('checkbox', { name: 'Alder' }));
    await user.click(field().getByRole('checkbox', { name: 'Birch' }));
    await user.click(field().getByRole('checkbox', { name: 'Cedar' }));

    expect(voiceRow).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(giftRow).toHaveAttribute('aria-expanded', 'true'));
  });

  it('gives a choice of an old plugin a block of its own once there are several sources', async () => {
    const { row } = setUp({ entries: ['demo:origin:plain', gift], choices: {} });

    expect(await row(/^Plain/)).toHaveAttribute('aria-expanded', 'true');
    expect(await row(/^Gift/)).toHaveAttribute('aria-expanded', 'false');
  });

  it('leaves the choice of one source without a block', async () => {
    setUp({ entries: [gift], choices: {} });

    await screen.findByRole('group', { name: 'Tunes' });
    expect(screen.queryByRole('group', { name: 'Features and choices' })).not.toBeInTheDocument();
  });

  it('lists what comes with it below, once and with its origin', async () => {
    const { row } = setUp();
    await row(/^Voice/);

    const list = screen.getByRole('list', { name: 'You also get' });
    expect(list).toHaveTextContent(/Hum.*Origin: Keeper/);
    expect(screen.queryByRole('list', { name: 'Already yours' })).not.toBeInTheDocument();
  });

  it('does not repeat below what the plugin lists under an id of its own', async () => {
    const owned = [{ id: 'owned:hum', label: 'Hum', origin: 'Class Keeper' }];
    const { row } = setUp({ states: () => ({ [`${keeper}#tunes`]: { owned } }) });
    await row(/^Voice/);

    expect(screen.getByRole('list', { name: 'You also get' })).toHaveTextContent('Hum');
    expect(screen.queryByRole('list', { name: 'Already yours' })).not.toBeInTheDocument();
  });

  it('shows no rule of a feature from a locked book', async () => {
    const { row } = setUp({ locked: voice });

    await row(/^Voice/);
    expect(screen.queryByText('You sing for the guild.')).not.toBeInTheDocument();
  });

  it('leads from a gain to the step that lists what it gives', async () => {
    const asked = { key: `${keeper}#tunes`, step: later, choice: tunes('tunes', 2, { ...joined, feature: voice }) };
    const { user, openStep, row } = setUp({
      entries: [keeper],
      gains: [whisper],
      only: (key) => key.endsWith('#craft'),
      elsewhere: [asked],
    });

    await user.click(await row(/^Whisper/));
    await user.click(screen.getByRole('button', { name: 'Step “Later”: Hum' }));

    expect(openStep).toHaveBeenCalledWith('later');
  });
});
