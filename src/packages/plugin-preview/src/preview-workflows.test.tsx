import '@lorewyrm/design-system/tokens.css';

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';
import type { ThemeMode } from '@lorewyrm/plugin-api/theme';
import { PluginError, PluginErrorKind } from '@lorewyrm/shared/rule-engine';

import type { PreviewCharacter, PreviewDraftFile, PreviewWindow } from './protocol';
import {
  buildOf,
  character,
  fixturePackage,
  nodePluginHost,
  previewReport,
  renderPreview,
} from './test/preview-harness';

type User = ReturnType<typeof userEvent.setup>;

const warden = 'lantern-guild:path:warden';

const creation = '?language=en&character=_new&workflow=create';

const actions = () => (window as PreviewWindow & Window).lorewyrmPreviewActions!;

const atStep = (step: string) =>
  waitFor(() => expect(previewReport()).toMatchObject({ kind: 'ready', workflow: { step } }));

const onSheet = () => waitFor(() => expect(previewReport()).toMatchObject({ kind: 'ready', workflow: null }));

const failsWith = (message: string) =>
  waitFor(() =>
    expect(previewReport()).toEqual({ kind: 'failed', message: expect.stringContaining(message) as unknown }),
  );

const button = (name: string | RegExp) => screen.getByRole('button', { name });

const next = (user: User) => user.click(button('Next'));

const group = (name: string) => within(screen.getByRole('group', { name }));

const inAddress = (name: string) => new URLSearchParams(window.location.search).get(name);

const wardenCharacter: CharacterDraft = {
  systemId: 'lantern-guild',
  level: 1,
  values: { nerve: 1, wit: 1, voice: 1, grit: 0, luck: 0, charm: 0, lamp: 2, rope: 0, song: 0 },
  choices: { [`${warden}#lantern-colour`]: { options: ['amber'] } },
  entries: [{ id: warden }],
};

function guild(characters: PreviewCharacter[] = [character('first', wardenCharacter)]) {
  return fixturePackage('lantern-guild', { characters });
}

function guildWithChangingTalents() {
  const talented = {
    ...wardenCharacter,
    choices: { ...wardenCharacter.choices, [`${warden}#talents`]: { options: ['climbing'] } },
  };
  const loaded = guild([character('first', talented)]);
  const { pack } = loaded.bundle;
  const rests = [{ id: 'dawn', label: { en: 'Dawn' }, recharge: [] }];
  const changeAt = ['dawn'];
  const entries = pack.entries.map((entry) =>
    entry.id === warden
      ? { ...entry, choices: entry.choices!.map((one) => (one.id === 'talents' ? { ...one, changeAt } : one)) }
      : entry,
  );
  const changed = { ...pack, entries, sheet: { ...pack.sheet!, rests } };
  return { ...loaded, bundle: { ...loaded.bundle, pack: changed } };
}

async function assign(user: User, within_: string, target: string, value: string) {
  await user.click(group(within_).getByRole('combobox', { name: target }));
  await user.click(await screen.findByRole('option', { name: value }));
}

async function choosePath(user: User) {
  await user.click(await screen.findByRole('radio', { name: 'Warden' }));
  await user.click(await screen.findByRole('button', { name: 'Choose' }));
}

describe('a workflow in the preview', () => {
  it('still runs: creates a character of the lantern guild from empty to the sheet, and stores nothing', async () => {
    const stored = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(guild([])), search: creation });
    await atStep('path');
    expect(previewReport()).toMatchObject({
      workflow: {
        id: 'create',
        steps: [
          { label: 'Name' },
          { label: 'Path' },
          { label: 'Lantern' },
          { label: 'Training' },
          { label: 'Gear' },
          { label: 'Review' },
        ],
      },
      controls: { next: 'Next', back: 'Back', finish: 'Finish', choose: 'Choose', cancel: 'Cancel' },
    });
    await user.click(button('Not available (1)'));
    expect(screen.getByRole('radio', { name: 'Seer' })).toHaveAttribute('aria-disabled', 'true');
    await choosePath(user);
    await next(user);
    await atStep('lantern');

    await user.click(screen.getAllByRole('button', { name: 'Not available (1)' })[0]!);
    expect(screen.getByRole('radio', { name: 'Violet' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('radio', { name: 'Green' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Burn the green flame?');
    await user.click(button('Cancel'));
    expect(screen.getByRole('radio', { name: 'Green' })).not.toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Amber' }));
    await user.click(screen.getByRole('checkbox', { name: /^Climbing/ }));
    await user.click(screen.getByRole('checkbox', { name: /^Glassblowing/ }));
    await user.click(screen.getByRole('checkbox', { name: /^Map making/ }));
    await next(user);
    await atStep('training');

    await assign(user, 'Gifts', 'Wit', '+2');
    await assign(user, 'Gifts', 'Nerve', '+1');
    await user.click(await screen.findByRole('button', { name: 'Choose' }));
    act(() => actions().queueDice([15, 9, 12, 2]));
    await user.click(button('Roll 3d6'));
    expect(screen.getByText('Rolled: 15, 9, 12')).toBeInTheDocument();
    await assign(user, 'Fate', 'Grit', '15');
    await assign(user, 'Fate', 'Luck', '12');
    await user.click(button('Roll 1d6'));
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Owl' })).toBeChecked());
    await user.click(button('Increase Lamp'));
    await user.click(button('Increase Lamp'));
    await next(user);
    await atStep('gear');

    await user.click(screen.getByRole('checkbox', { name: /^Hand lantern/ }));
    await next(user);
    await atStep('review');
    await user.click(within(screen.getByRole('list', { name: 'Steps' })).getByRole('button', { name: /Name/ }));
    await atStep('app.name');
    await user.type(screen.getByRole('textbox'), 'Wren');
    await user.click(within(screen.getByRole('list', { name: 'Steps' })).getByRole('button', { name: /Review/ }));
    await atStep('review');
    await user.click(button('Finish'));
    await onSheet();

    expect(screen.getByText('Wren')).toBeInTheDocument();
    expect(button('Level up')).toBeEnabled();
    expect(inAddress('workflow')).toBeNull();
    expect(actions().output()).toMatchObject({
      systemId: 'lantern-guild',
      values: { grit: 15, luck: 12, charm: 0, lamp: 2 },
      choices: {
        [`${warden}#lantern-colour`]: { options: ['amber'] },
        [`${warden}#gifts`]: { assign: { wit: 2, nerve: 1 } },
        [`${warden}#omen`]: { options: ['owl'] },
      },
      entries: [{ id: warden }, { id: 'lantern-guild:gear:hand-lantern' }],
    });
    expect(actions().output()).not.toHaveProperty('character');
    expect(stored).not.toHaveBeenCalled();
  }, 30_000);

  it('levels a character up from the button of the sheet', async () => {
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(guild()) });
    await onSheet();

    await user.click(button('Level up'));
    await atStep('calling');
    expect(inAddress('workflow')).toBe('level-up');
    expect(inAddress('step')).toBe('calling');
    await user.click(screen.getByRole('radio', { name: 'Flamekeeper' }));
    await next(user);
    await atStep('promotion');
    await user.click(screen.getByRole('checkbox', { name: /Long watch/ }));
    await next(user);
    await atStep('review');
    await user.click(button('Finish'));
    await onSheet();

    expect(actions().output()).toMatchObject({
      level: 2,
      choices: { [`${warden}#lantern-colour`]: { options: ['amber'] } },
      entries: [{ id: warden }, { id: 'lantern-guild:calling:flamekeeper' }],
    });
    expect(screen.queryByRole('button', { name: 'Level up' })).not.toBeInTheDocument();
  });

  it('keeps the open draft over a new build and a change of the language', async () => {
    const user = userEvent.setup();
    const loaded = guild();
    const { send } = await renderPreview({ state: buildOf(loaded), search: creation });
    await choosePath(user);
    await next(user);
    await atStep('lantern');
    await user.click(screen.getByRole('radio', { name: 'Blue' }));

    await send(buildOf({ ...loaded, revision: 2 }));
    await atStep('lantern');
    expect(await screen.findByRole('radio', { name: 'Blue' })).toBeChecked();

    act(() => actions().show({ language: 'de' }));
    expect(previewReport()).toEqual({ kind: 'loading' });

    expect(await screen.findByRole('radio', { name: 'Blau' })).toBeChecked();
    await waitFor(() =>
      expect(previewReport()).toMatchObject({ kind: 'ready', controls: { next: 'Weiter', cancel: 'Abbrechen' } }),
    );
  });

  it('hides the bar for a picture and reports ready again', async () => {
    await renderPreview({ state: buildOf(guild()) });
    await onSheet();

    act(() => actions().show({ picture: true }));
    await onSheet();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();

    act(() => actions().show({ picture: false }));
    await onSheet();
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('resumes a draft file at its step, and writes it again', async () => {
    const draft: PreviewDraftFile = {
      workflow: 'level-up',
      step: 'promotion',
      name: 'Wren',
      character: {
        ...wardenCharacter,
        level: 2,
        entries: [{ id: warden }, { id: 'lantern-guild:calling:lampwright' }],
      },
      finished: wardenCharacter,
    };
    const { character: open, ...rest } = draft;
    await renderPreview({ state: buildOf(guild([{ ...character('draft', open), open: rest }])) });

    await atStep('promotion');

    expect(screen.getByRole('checkbox', { name: /Long watch/ })).toBeInTheDocument();
    expect(actions().output()).toEqual(draft);
  });

  it('opens the step that the address asks for', async () => {
    await renderPreview({ state: buildOf(guild()), search: '?language=en&workflow=level-up&step=promotion' });

    await atStep('promotion');
  });

  it('opens the name step of a creation that the address asks for, with a head and nothing to close', async () => {
    await renderPreview({ state: buildOf(guild([])), search: `${creation}&step=app.name` });

    await atStep('app.name');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Unnamed character');
    expect(screen.getByRole('textbox', { name: 'What is your character called?' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save and close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose avatar and cover' })).not.toBeInTheDocument();
  });

  it('changes a choice through the pencil of the sheet', async () => {
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(guildWithChangingTalents()) });
    await onSheet();

    await user.click(await screen.findByRole('button', { name: /Change Talents/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Change Talents' }));
    await user.click(await dialog.findByRole('checkbox', { name: /^Whistling/ }));
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Change Talents' })).not.toBeInTheDocument());
    await onSheet();

    expect(actions().output()).toMatchObject({
      choices: { [`${warden}#talents`]: { options: ['climbing', 'whistling'] } },
    });
  });

  it('closes a workflow and starts an empty character from the bar', async () => {
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(guild()), search: '?language=en&workflow=level-up' });
    await atStep('calling');

    await user.click(button('Close the workflow'));
    await onSheet();
    expect(actions().output()).toEqual(wardenCharacter);

    await user.click(button('Create a new character'));
    await atStep('path');
    expect(inAddress('character')).toBe('_new');
    await choosePath(user);
    await user.click(button('Create a new character'));
    await atStep('path');
    expect(screen.getByRole('radio', { name: 'Warden' })).not.toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Character' })).toHaveTextContent('New character');
  });

  it('goes back to a finished character when a creation is closed', async () => {
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(guild()), search: creation });
    await atStep('path');

    await user.click(button('Close the workflow'));

    await onSheet();
    expect(actions().output()).toEqual(wardenCharacter);
  });

  it('shows the sheet of another character that is picked during a workflow', async () => {
    const user = userEvent.setup();
    await renderPreview({ state: buildOf(guild()), search: creation });
    await atStep('path');

    await user.click(screen.getByRole('combobox', { name: 'Character' }));
    await user.click(await screen.findByRole('option', { name: /first/i }));

    await onSheet();
    expect(actions().output()).toEqual(wardenCharacter);
  });

  it('saves what it shows as a file', async () => {
    const user = userEvent.setup();
    let written: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((content) => {
      written = content as Blob;
      return 'blob:preview';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await renderPreview({ state: buildOf(guild()) });
    await onSheet();

    await user.click(button('Save as a file'));

    expect(JSON.parse(await written!.text())).toEqual(wardenCharacter);
  });

  describe('fails loudly in the report', () => {
    it.each([
      ['an unknown workflow', '&workflow=retire', 'There is no workflow retire.'],
      ['an unknown step', '&workflow=level-up&step=oath', 'The workflow level-up has no step oath'],
      ['a step without a workflow', '&step=calling', 'The step calling needs a workflow.'],
    ])('for %s', async (_, asked, message) => {
      await renderPreview({ state: buildOf(guild()), search: `?language=en${asked}` });

      await failsWith(message);
      expect(screen.getByText('This cannot be shown')).toBeInTheDocument();
    });

    it('for a workflow that the character cannot start', async () => {
      const old = character('first', { ...wardenCharacter, level: 2 });
      await renderPreview({ state: buildOf(guild([old])), search: '?language=en&workflow=level-up' });

      await failsWith('The workflow level-up is not available to this character.');
    });

    it('for a step that hides because it offers nothing', async () => {
      const loaded = guild();
      const { pack } = loaded.bundle;
      const workflows = pack.workflows!.map((workflow) => ({
        ...workflow,
        steps: workflow.steps.map((step) => (step.id === 'lantern' ? { ...step, hideEmpty: true } : step)),
      }));
      await renderPreview({
        state: buildOf({ ...loaded, bundle: { ...loaded.bundle, pack: { ...pack, workflows } } }),
        search: `${creation}&step=lantern`,
      });

      await failsWith('hides the step lantern');
    });

    it('for an error of the plugin', async () => {
      await renderPreview({
        state: buildOf(guild()),
        search: creation,
        host: { options: () => Promise.reject(new Error('no offer today')) },
      });

      await failsWith('The plugin failed in options: no offer today');
    });

    it('for an error in a later step only once that step is open', async () => {
      const user = userEvent.setup();
      const { options } = nodePluginHost();
      const { problems } = await renderPreview({
        state: buildOf(guild()),
        search: creation,
        host: {
          options: (pluginId, request, given) =>
            request.step === 'lantern'
              ? Promise.reject(new Error('the lamp went out'))
              : options(pluginId, request, given),
        },
      });
      await atStep('path');
      await choosePath(user);
      await atStep('path');
      expect(problems).toEqual([]);

      await next(user);

      await failsWith('The plugin failed in options: the lamp went out');
    });

    it('for queued dice that the expression cannot give, and chooses nothing', async () => {
      const user = userEvent.setup();
      await renderPreview({ state: buildOf(guild()), search: creation });
      await choosePath(user);
      await next(user);
      await next(user);
      await atStep('training');

      act(() => actions().queueDice([19]));
      await user.click(button('Roll 3d6'));

      await failsWith('The dice 3d6 cannot give 19.');
      expect(screen.queryByText(/^Rolled/)).not.toBeInTheDocument();
    });
  });

  describe('with a rule system that calculates no character without a path', () => {
    const refusing = (kind: PluginErrorKind) => {
      const working = nodePluginHost();
      return {
        deriveStats: (...[pluginId, made, options]: Parameters<typeof working.deriveStats>) =>
          made.entries.length > 0
            ? working.deriveStats(pluginId, made, options)
            : Promise.reject(new PluginError(kind, pluginId, 'deriveStats', 'no path yet')),
      };
    };

    it('starts a creation all the same', async () => {
      await renderPreview({
        state: buildOf(guild()),
        search: creation,
        host: refusing(PluginErrorKind.ScriptError),
      });

      await atStep('path');
      expect(screen.queryByText(/no path yet/)).not.toBeInTheDocument();
    });

    it('still reports a time limit', async () => {
      await renderPreview({ state: buildOf(guild()), search: creation, host: refusing(PluginErrorKind.Timeout) });

      await failsWith('no path yet');
    });

    it('still reports it for a finished character', async () => {
      const empty = character('first', { ...wardenCharacter, entries: [], choices: {} });
      await renderPreview({ state: buildOf(guild([empty])), host: refusing(PluginErrorKind.ScriptError) });

      await failsWith('no path yet');
    });
  });

  it('is not ready while the options of a step are loading', async () => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    const working = nodePluginHost();
    await renderPreview({
      state: buildOf(guild()),
      search: creation,
      host: {
        options: async (pluginId, request, options) => {
          await held;
          return working.options(pluginId, request, options);
        },
      },
    });
    await screen.findByRole('status', { name: 'Loading the step' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(previewReport()).toEqual({ kind: 'loading' });

    answer();

    await atStep('path');
  });
});

describe('the theme of the rule system', () => {
  const theme = fixturePackage('mausritter').bundle.pack.theme!;
  const colorsOf = (mode: ThemeMode) => ({
    accent: theme.tokens!.accent![mode],
    surface: theme.tokens!.surface![mode],
    border: theme.tokens!.border![mode],
    header: theme.tokens!.header![mode],
  });

  const shownColors = (element: Element) => {
    const scope = element.closest('[data-theme-scope], [data-app-theme]');
    if (!scope) {
      return null;
    }
    const style = getComputedStyle(scope);
    const read = (name: string) => style.getPropertyValue(name).trim();
    return {
      accent: read('--accent'),
      surface: read('--surface'),
      border: read('--border'),
      header: read('--header-bg'),
    };
  };

  async function openPreview(mode: ThemeMode, search?: string) {
    const user = userEvent.setup();
    const loaded = guildWithChangingTalents();
    const pack = { ...loaded.bundle.pack, theme };
    await renderPreview({ state: buildOf({ ...loaded, bundle: { ...loaded.bundle, pack } }), search });
    if (mode === 'light') {
      await user.click(await screen.findByRole('button', { name: 'Light mode' }));
    }
    return user;
  }

  const expectTheme = (heading: HTMLElement, content: HTMLElement, mode: ThemeMode) => {
    expect(getComputedStyle(heading).fontFamily).toContain('Source Serif');
    expect(shownColors(content)).toEqual(colorsOf(mode));
  };

  describe.each<ThemeMode>(['dark', 'light'])('in %s mode', (mode) => {
    it('colors the creation of a character, with its head', async () => {
      await openPreview(mode, creation);
      await atStep('path');

      const heading = screen.getByRole('heading', { level: 2, name: 'Path' });
      expectTheme(heading, screen.getByRole('radio', { name: 'Warden' }), mode);
      const name = screen.getByRole('heading', { level: 1 });
      expectTheme(name, name, mode);
    });

    it('colors the level up', async () => {
      const user = await openPreview(mode);
      await onSheet();
      await user.click(button('Level up'));
      await atStep('calling');

      const heading = screen.getByRole('heading', { level: 2, name: 'Calling' });
      expectTheme(heading, screen.getByRole('radio', { name: 'Flamekeeper' }), mode);
    });

    it('colors the change of a choice', async () => {
      const user = await openPreview(mode);
      await onSheet();
      await user.click(await screen.findByRole('button', { name: /Change Talents/ }));
      const dialog = within(await screen.findByRole('dialog', { name: 'Change Talents' }));

      expect(shownColors(await dialog.findByRole('checkbox', { name: /^Whistling/ }))).toEqual(colorsOf(mode));
    });
  });
});
