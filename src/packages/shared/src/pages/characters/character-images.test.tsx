import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RelayEnvironmentProvider } from 'react-relay';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { CharacterPeek } from '../../characters/character-peek';
import type { PreparedImage, PrepareImageOptions } from '../../images/prepare-image';
import { PlatformProvider } from '../../platform/platform-context';
import { createRelayEnvironment } from '../../relay/create-relay-environment';
import { SideToolsProvider } from '../../side-tools/side-tools-provider';
import {
  type CharacterFixture,
  characterFixture,
  characterImagesFixture,
  createFixtureApi,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { loadImagesAtOnce } from '../../test/loaded-images';
import { Providers, renderApp } from '../../test/render-app';
import { createTestPlatform } from '../../test/test-platform';

const prepareImage = vi.hoisted(() => vi.fn<(file: File, options?: PrepareImageOptions) => Promise<PreparedImage>>());

vi.mock('../../images/prepare-image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../images/prepare-image')>()),
  prepareImage,
}));

const png = () => new File(['x'], 'aria.png', { type: 'image/png' });

const aria = (images = characterImagesFixture()) =>
  characterFixture({ name: 'Aria Thorn', status: 'ACTIVE', currentCampaign: null, assignments: [], images });

function setUp(path: string, characters: CharacterFixture[]) {
  const mutations = createCharacterMutations([], { systemId: 'dnd-2024', level: 1 } as never, null, characters);
  let uploads = 0;
  const app = renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      characters,
      onMutation: (name, variables) =>
        name === 'useUploadImageMutation'
          ? { uploadImage: { imageId: `upload-${++uploads}`, errors: null } }
          : mutations.onMutation?.(name, variables),
    }),
  });

  return { ...app, user: userEvent.setup(), calls: mutations.calls };
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Actions for Aria Thorn' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Avatar and cover…' }));

  return screen.findByRole('dialog', { name: 'Avatar and cover' });
}

const fileInputs = (dialog: HTMLElement) => [...dialog.querySelectorAll<HTMLInputElement>('input[type="file"]')];

beforeEach(() => {
  loadImagesAtOnce();
  prepareImage.mockReset();
  prepareImage.mockResolvedValue({ contentType: 'image/webp', data: 'eA==' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('avatar and cover of a character', () => {
  it('uploads the chosen section and both ids on save', async () => {
    const { user, calls } = setUp('/characters', [aria()]);
    const dialog = await openDialog(user);
    const [avatarInput, coverInput] = fileInputs(dialog);

    await user.upload(avatarInput!, png());
    const crop = await screen.findByRole('dialog', { name: 'Choose the section' });
    const image = crop.querySelector('img') as HTMLImageElement;
    Object.defineProperty(image, 'naturalWidth', { value: 800 });
    Object.defineProperty(image, 'naturalHeight', { value: 400 });
    fireEvent.load(image);
    expect(image.getAttribute('src')).toBe('data:image/png;base64,eA==');
    fireEvent.change(within(crop).getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } });
    await user.click(within(crop).getByRole('button', { name: 'Use section' }));

    expect(prepareImage).toHaveBeenLastCalledWith(expect.any(File), {
      crop: { x: 0.5, y: 0.5, zoom: 2 },
      maxEdge: 512,
    });
    expect(await within(dialog).findByRole('button', { name: 'Replace avatar' })).toBeInTheDocument();

    await user.upload(fileInputs(dialog)[1] ?? coverInput!, png());
    expect(await within(dialog).findByRole('button', { name: 'Replace cover' })).toBeInTheDocument();
    expect(calls).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls).toEqual([
      {
        name: 'changeCharacterImages',
        input: { id: 'character-1', images: { avatarImageId: 'upload-1', coverImageId: 'upload-2' } },
      },
    ]);
    await waitFor(() => expect(document.querySelector('img[src="/images/upload-1"]')).toBeInTheDocument());
  });

  it('stores nothing on cancel and goes back from the section without an upload', async () => {
    const { user, calls } = setUp('/characters', [aria(characterImagesFixture('avatar-1', 'cover-1'))]);
    const dialog = await openDialog(user);

    await user.upload(fileInputs(dialog)[0]!, png());
    await user.click(await screen.findByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Remove cover' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(prepareImage).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('removes a picture and keeps the other', async () => {
    const { user, calls } = setUp('/characters', [aria(characterImagesFixture('avatar-1', 'cover-1'))]);
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.input).toMatchObject({ images: { avatarImageId: null, coverImageId: 'cover-1' } });
  });

  it('refuses a file of another type and changes nothing', async () => {
    const { user } = setUp('/characters', [aria()]);
    const dialog = await openDialog(user);

    await userEvent
      .setup({ applyAccept: false })
      .upload(fileInputs(dialog)[0]!, new File(['x'], 'aria.gif', { type: 'image/gif' }));

    expect(await screen.findByText('The image could not be uploaded')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Choose the section' })).not.toBeInTheDocument();
    expect(prepareImage).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('button', { name: 'Choose avatar' })).toBeInTheDocument();
  });

  it('shows the avatar on a card and the initials without one', async () => {
    setUp('/characters', [
      aria(characterImagesFixture('avatar-1')),
      characterFixture({ id: 'character-2', name: 'Bo Reed', status: 'ACTIVE' }),
    ]);

    const cards = await screen.findByRole('list', { name: 'Current characters' });
    const [first, second] = within(cards).getAllByRole('listitem');
    await waitFor(() => expect(first!.querySelector('img')).toHaveAttribute('src', '/images/avatar-1'));
    expect(second).toHaveTextContent('BR');
    expect(second!.querySelector('img')).not.toBeInTheDocument();
  });

  it('puts the cover behind the head of the page', async () => {
    const { container } = setUp('/characters/character-1', [aria(characterImagesFixture('avatar-1', 'cover-1'))]);

    const title = await screen.findByRole('heading', { level: 1, name: 'Aria Thorn' });
    await waitFor(() => expect(document.querySelector('img[src="/images/avatar-1"]')).toBeInTheDocument());
    const banner = document.querySelector('img[src="/images/cover-1"]')!.parentElement!;
    expect(banner).toContainElement(title);
    expect(within(banner).getByRole('link', { name: 'My characters' })).toBeInTheDocument();
    expect(banner).not.toContainElement(screen.getByRole('button', { name: 'Actions for Aria Thorn' }));
    const status = screen.getByText('Active');
    expect(banner).not.toContainElement(status);
    expect(status.closest('div')!.parentElement).toContainElement(
      screen.getByRole('button', { name: 'Actions for Aria Thorn' }),
    );
    expect(screen.getByText(/No campaign/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('keeps the head without a cover and shows the initials', async () => {
    setUp('/characters/character-1', [aria()]);

    const title = await screen.findByRole('heading', { level: 1, name: 'Aria Thorn' });
    expect(title.parentElement).toContainElement(screen.getByText('Active'));
    expect(title.parentElement).toContainElement(screen.getByText(/No campaign/));
    expect(within(title.parentElement!).getByRole('link', { name: 'My characters' })).toBeInTheDocument();
    expect(screen.getByText('AT')).toBeInTheDocument();
    expect(document.querySelector('img[src^="/images/"]')).not.toBeInTheDocument();
  });

  it('shows the avatar in the side panel', async () => {
    const environment = createRelayEnvironment(
      createFixtureApi({ characters: [aria(characterImagesFixture('avatar-1'))] }),
    );
    const panel = (
      <PlatformProvider platform={createTestPlatform()}>
        <SideToolsProvider tools={[]}>
          <CharacterPeek id="character-1" campaignId={null} />
        </SideToolsProvider>
      </PlatformProvider>
    );
    render(
      <Providers>
        <TooltipProvider>
          <RelayEnvironmentProvider environment={environment}>
            <RouterProvider router={createMemoryRouter([{ path: '/', element: panel }])} />
          </RelayEnvironmentProvider>
        </TooltipProvider>
      </Providers>,
    );

    await waitFor(() => expect(document.querySelector('img[src="/images/avatar-1"]')).toBeInTheDocument());
  });
});
