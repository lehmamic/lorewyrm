import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { PreparedImage } from '../images/prepare-image';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import type { RuleSystemOption } from '../rule-systems/rule-system-option';
import { createFixtureApi, ruleSystemsFixture } from '../test/api-fixtures';
import { Providers } from '../test/render-app';
import { emptyWorldDraft, isWorldDraftValid, toWorldDraftInput, type WorldDraft } from './world-draft';
import { WorldForm } from './world-form';

const prepareImage = vi.hoisted(() => vi.fn<(file: File) => Promise<PreparedImage>>());

vi.mock('../images/prepare-image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../images/prepare-image')>()),
  prepareImage,
}));

let latest: WorldDraft = emptyWorldDraft('dnd-2024');

function Harness({ ruleSystems }: { ruleSystems: ReadonlyArray<RuleSystemOption> }) {
  const [value, setValue] = useState(() => emptyWorldDraft('dnd-2024'));
  latest = value;

  return <WorldForm value={value} onChange={setValue} ruleSystems={ruleSystems} />;
}

function renderForm(api = createFixtureApi(), ruleSystems: ReadonlyArray<RuleSystemOption> = ruleSystemsFixture) {
  return render(
    <Providers>
      <RelayEnvironmentProvider environment={createRelayEnvironment(api)}>
        <Harness ruleSystems={ruleSystems} />
      </RelayEnvironmentProvider>
    </Providers>,
  );
}

describe('WorldForm', () => {
  it('asks for a name for an own world', async () => {
    const user = userEvent.setup();
    renderForm();

    expect(isWorldDraftValid(latest)).toBe(false);

    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Aerthos');

    expect(isWorldDraftValid(latest)).toBe(true);
    expect(toWorldDraftInput(latest)).toMatchObject({ kind: 'OWN', name: 'Aerthos', ruleSystemId: null });
  });

  it('lists only the settings of the rule system and marks planned systems', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(await screen.findByRole('radio', { name: /Official setting/ }));
    await user.click(screen.getByRole('combobox', { name: /Rule system/ }));

    expect(screen.getByRole('option', { name: 'Mausritter (planned)' })).toHaveAttribute('aria-disabled', 'true');

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /Setting/ }));

    expect(await screen.findByRole('option', { name: 'Eberron' })).toBeInTheDocument();

    await user.click(screen.getByRole('option', { name: 'Eberron' }));

    expect(toWorldDraftInput(latest)).toMatchObject({
      kind: 'OFFICIAL_SETTING',
      name: null,
      ruleSystemId: 'dnd-2024',
      settingName: 'Eberron',
    });
  });

  it('asks for the name of the setting when the rule system lists none', async () => {
    const user = userEvent.setup();
    const { container } = renderForm(createFixtureApi(), [
      ...ruleSystemsFixture,
      { id: 'chess', name: 'Chess', status: 'ACTIVE', officialSettings: [] },
    ]);

    await user.click(await screen.findByRole('radio', { name: /Official setting/ }));
    await user.click(screen.getByRole('combobox', { name: /Rule system/ }));
    await user.click(screen.getByRole('option', { name: 'Chess' }));

    expect(isWorldDraftValid(latest)).toBe(false);

    await user.type(screen.getByRole('textbox', { name: /Setting/ }), 'The Board');

    expect(isWorldDraftValid(latest)).toBe(true);
    expect(toWorldDraftInput(latest)).toMatchObject({ ruleSystemId: 'chess', settingName: 'The Board' });
    await expectNoAxeViolations(container);
  });

  it('keeps edits made while the cover image uploads', async () => {
    const user = userEvent.setup();
    let finishPreparing: (image: PreparedImage) => void = () => undefined;
    prepareImage.mockReturnValue(new Promise((resolve) => (finishPreparing = resolve)));
    const api = createFixtureApi({
      onMutation: (name) =>
        name === 'useUploadImageMutation' ? { uploadImage: { imageId: 'img-1', errors: [] } } : {},
    });
    const { container } = renderForm(api);

    await screen.findByRole('textbox', { name: /Name/ });
    await user.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File(['x'], 'cover.png', { type: 'image/png' }),
    );
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Aerthos');
    finishPreparing({ contentType: 'image/png', data: 'eA==' });

    await waitFor(() => expect(latest.appearance.coverImageId).toBe('img-1'));
    expect(latest.name).toBe('Aerthos');
  });

  it('has no axe violations', async () => {
    const { container } = renderForm();

    await screen.findAllByRole('radiogroup');
    await expectNoAxeViolations(container);
  });
});
