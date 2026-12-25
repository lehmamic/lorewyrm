import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RelayEnvironmentProvider } from 'react-relay';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DialogDescription, DialogTitle, TooltipProvider } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { CharacterPeek } from '../../characters/character-peek';
import type { ImageGeneratorProps } from '../../images/image-generator-context';
import type { PreparedImage, PrepareImageOptions } from '../../images/prepare-image';
import { PlatformProvider } from '../../platform/platform-context';
import { createRelayEnvironment } from '../../relay/create-relay-environment';
import { SideToolsProvider } from '../../side-tools/side-tools-provider';
import {
  type ArticleFixture,
  articleFixture,
  type CharacterFixture,
  characterFixture,
  characterImagesFixture,
  createFixtureApi,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { loadImagesAtOnce } from '../../test/loaded-images';
import { Providers, renderApp } from '../../test/render-app';
import { createTestPlatform } from '../../test/test-platform';
import { rulePluginFixture } from '../../test/test-plugin-host';

const prepareImage = vi.hoisted(() => vi.fn<(file: File, options?: PrepareImageOptions) => Promise<PreparedImage>>());

vi.mock('../../images/prepare-image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../images/prepare-image')>()),
  prepareImage,
}));

const png = () => new File(['x'], 'aria.png', { type: 'image/png' });

const aria = (images = characterImagesFixture()) =>
  characterFixture({ name: 'Aria Thorn', status: 'ACTIVE', currentCampaign: null, assignments: [], images });

const generatedPicture = (name: string) => ({ file: png(), url: `data:image/png;base64,${name}` });

function StubGenerator({ shape, initialPrompt, initialPicture, onAccept, onClose }: ImageGeneratorProps) {
  return (
    <>
      <DialogTitle>{`Stub for ${shape}`}</DialogTitle>
      <DialogDescription>{initialPrompt}</DialogDescription>
      {initialPicture && <img src={initialPicture.url} alt="Kept picture" />}
      <button type="button" onClick={() => onAccept(initialPicture ?? generatedPicture(shape), 'A changed prompt')}>
        Take it
      </button>
      <button type="button" onClick={onClose}>
        Drop it
      </button>
    </>
  );
}

type SetUpOptions = { articles?: ArticleFixture[]; imageGenerator?: typeof StubGenerator };

function setUp(path: string, characters: CharacterFixture[], { articles, imageGenerator }: SetUpOptions = {}) {
  const mutations = createCharacterMutations([], { systemId: 'dnd-2024', level: 1 } as never, null, characters);
  let uploads = 0;
  const app = renderApp({
    path,
    imageGenerator,
    fetchGraphQL: createFixtureApi({
      characters,
      articles,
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

async function clickBesideDialog() {
  fireEvent.pointerDown(document.body);
  fireEvent.click(document.body);
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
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

const label = (en: string) => ({ en });

const emberfall = rulePluginFixture({
  manifest: { id: 'emberfall', version: '1.0.0' },
  script: '',
  pack: {
    entries: [{ id: 'emberfall:kin:moss', type: 'kin', name: label('Mossfolk') }],
    workflows: [
      {
        id: 'create',
        kind: 'create',
        label: label('Create'),
        steps: [
          { id: 'kin', kind: 'select-entry', label: label('Kin'), entries: { types: ['kin'] } },
          { id: 'tale', kind: 'text', label: label('Tale'), fields: [{ id: 'story', label: label('Story') }] },
        ],
      },
    ],
  },
} as never);

const emberfallState = JSON.stringify({
  systemId: 'emberfall',
  level: 2,
  values: {},
  choices: {},
  entries: [{ id: 'emberfall:kin:moss' }],
  data: { details: { story: 'Grew up under the old bridge.' } },
});

describe('generating a picture of a character', () => {
  const generator = { imageGenerator: StubGenerator };
  const withPlugin = (overrides: Partial<Record<string, unknown>> = {}) =>
    characterFixture({
      name: 'Aria Thorn',
      status: 'ACTIVE',
      currentCampaign: null,
      assignments: [],
      draft: null,
      state: emberfallState,
      play: JSON.stringify({ notes: 'Owes the guild money.' }),
      rulePlugin: emberfall,
      ...overrides,
    });

  it('has no button without a generator', async () => {
    const { user } = setUp('/characters', [aria()]);
    const dialog = await openDialog(user);

    expect(within(dialog).queryByRole('button', { name: /Generate/ })).not.toBeInTheDocument();
  });

  it('fills the prompt from the character and leaves out the notes of play', async () => {
    const { user } = setUp('/characters', [withPlugin()], generator);
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Generate avatar' }));

    expect(await screen.findByRole('dialog', { name: 'Stub for square' })).toHaveAccessibleDescription(
      'A portrait of this character from a tabletop role-playing game.\nName: Aria Thorn\nKin: Mossfolk\nLevel: 2\nStory: Grew up under the old bridge.',
    );
  });

  it.each([
    ['DRAFT', ''],
    ['PUBLISHED', '\nName: Vex\nAppearance: A grey cloak.\nBackground: Sells maps.'],
  ])('takes only public texts for the character of an NPC with an article in %s', async (status, expected) => {
    const npc = { appearance: 'A grey cloak.', background: 'Sells maps.', secret: 'Spies for the duke.' };
    const article = articleFixture({ id: 'vex', name: 'Vex', category: 'PERSON', status, npc });
    const { user } = setUp('/characters/character-1', [withPlugin({ name: 'Vex the traitor', npcArticleId: 'vex' })], {
      ...generator,
      articles: [article],
    });
    await user.click(await screen.findByRole('button', { name: 'Actions for Vex the traitor' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Avatar and cover…' }));

    await user.click(await screen.findByRole('button', { name: 'Generate cover' }));

    const shown = await screen.findByRole('dialog', { name: 'Stub for wide' });
    expect(shown).toHaveAccessibleDescription(
      `A wide cover picture of this character from a tabletop role-playing game.${expected}`,
    );
  });

  it('takes an accepted avatar to the section and uploads it from there', async () => {
    const { user, calls } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate avatar' }));

    await user.click(await screen.findByRole('button', { name: 'Take it' }));
    await user.click(await screen.findByRole('button', { name: 'Use section' }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(calls).toEqual([
        {
          name: 'changeCharacterImages',
          input: { id: 'character-1', images: { avatarImageId: 'upload-1', coverImageId: null } },
        },
      ]),
    );
  });

  it('uploads an accepted cover at once and changes the character only on save', async () => {
    const { user, calls } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate cover' }));
    expect(prepareImage).not.toHaveBeenCalled();

    await user.click(await screen.findByRole('button', { name: 'Take it' }));

    expect(await screen.findByRole('button', { name: 'Replace cover' })).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  const keptPicture = () => screen.findByRole('img', { name: 'Kept picture' });

  it('opens the generator with the picture and the prompt again when the upload of a cover fails', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate cover' }));
    prepareImage.mockRejectedValueOnce(new Error('offline'));

    await user.click(await screen.findByRole('button', { name: 'Take it' }));

    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,wide');
    expect(screen.getByRole('dialog', { name: 'Stub for wide' })).toHaveAccessibleDescription('A changed prompt');
    await user.click(screen.getByRole('button', { name: 'Take it' }));
    expect(await screen.findByRole('button', { name: 'Replace cover' })).toBeInTheDocument();
  });

  it('opens the generator again when the upload of the section fails, and returns to the button', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate avatar' }));
    await user.click(await screen.findByRole('button', { name: 'Take it' }));
    prepareImage.mockRejectedValueOnce(new Error('offline'));

    await user.click(await screen.findByRole('button', { name: 'Use section' }));

    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,square');
    await user.click(screen.getByRole('button', { name: 'Drop it' }));
    expect(screen.getByRole('button', { name: 'Generate avatar' })).toHaveFocus();
  });

  it('goes back from the section of a generated avatar to its preview', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate avatar' }));
    await user.click(await screen.findByRole('button', { name: 'Take it' }));

    await user.click(await screen.findByRole('button', { name: 'Back' }));

    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,square');
    expect(screen.getByRole('dialog', { name: 'Stub for square' })).toHaveAccessibleDescription('A changed prompt');
    expect(prepareImage).not.toHaveBeenCalled();
  });

  it('brings a failed cover back only after the open generator of the avatar is done', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate cover' }));
    let failUpload!: (reason: Error) => void;
    prepareImage.mockReturnValueOnce(new Promise((_, reject) => (failUpload = reject)));
    await user.click(await screen.findByRole('button', { name: 'Take it' }));
    await user.click(await screen.findByRole('button', { name: 'Generate avatar' }));
    await screen.findByRole('dialog', { name: 'Stub for square' });

    failUpload(new Error('offline'));

    expect(await screen.findByText('The image could not be uploaded')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Stub for square' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Drop it' }));
    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,wide');
  });

  async function acceptCoverWithOpenUpload(user: ReturnType<typeof userEvent.setup>) {
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate cover' }));
    let failUpload!: (reason: Error) => void;
    prepareImage.mockReturnValueOnce(new Promise((_, reject) => (failUpload = reject)));
    await user.click(await screen.findByRole('button', { name: 'Take it' }));
    await user.click(await screen.findByRole('button', { name: 'Generate avatar' }));
    await screen.findByRole('dialog', { name: 'Stub for square' });
    return async () => {
      failUpload(new Error('offline'));
      await screen.findByText('The image could not be uploaded');
    };
  }

  it('keeps an open section when the upload of a cover fails, and brings the cover back after it', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const failCover = await acceptCoverWithOpenUpload(user);
    await user.click(screen.getByRole('button', { name: 'Take it' }));
    await screen.findByRole('dialog', { name: 'Choose the section' });

    await failCover();

    expect(screen.getByRole('dialog', { name: 'Choose the section' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use section' }));
    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,wide');
  });

  it('opens the section of an accepted avatar before a failed cover that waits', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const failCover = await acceptCoverWithOpenUpload(user);
    await failCover();

    await user.click(screen.getByRole('button', { name: 'Take it' }));

    expect(await screen.findByRole('dialog', { name: 'Choose the section' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,square');
    await user.click(screen.getByRole('button', { name: 'Drop it' }));
    expect(await keptPicture()).toHaveAttribute('src', 'data:image/png;base64,wide');
  });

  it('stays open on a click beside the section of a generated avatar', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Generate avatar' }));
    await user.click(await screen.findByRole('button', { name: 'Take it' }));
    await screen.findByRole('dialog', { name: 'Choose the section' });

    await clickBesideDialog();

    expect(screen.getByRole('dialog', { name: 'Choose the section' })).toBeInTheDocument();
  });

  it('closes on a click beside the section of a chosen file', async () => {
    const { user } = setUp('/characters', [aria()], generator);
    const dialog = await openDialog(user);
    await user.upload(fileInputs(dialog)[0]!, png());
    await screen.findByRole('dialog', { name: 'Choose the section' });

    await clickBesideDialog();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the draft on discard, stays open on a click beside it and returns to the button', async () => {
    const { user, calls } = setUp('/characters', [aria(characterImagesFixture('avatar-1', 'cover-1'))], generator);
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Remove avatar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Generate cover' }));
    await screen.findByRole('button', { name: 'Drop it' });

    await clickBesideDialog();
    await user.click(screen.getByRole('button', { name: 'Drop it' }));

    expect(screen.getByRole('button', { name: 'Choose avatar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate cover' })).toHaveFocus();
    expect(prepareImage).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });
});
