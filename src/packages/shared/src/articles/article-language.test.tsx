import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations, typeInMarkdownEditor } from '@lorewyrm/design-system/testing';

import type { AppCommands } from '../app-commands';
import { useAppCommands } from '../app-commands/app-commands-context';
import { Locale } from '../i18n/locale';
import {
  type ArticleFixture,
  articleFixture,
  campaignFixture,
  createFixtureApi,
  noVitalsFixture,
} from '../test/api-fixtures';
import { renderApp } from '../test/render-app';

const path = '/campaigns/campaign-1/articles/toll';

const text = (language: string, name: string, overrides: Record<string, unknown> = {}) => ({
  __typename: 'ArticleText',
  language,
  name,
  aliases: [] as string[],
  summary: null,
  role: null,
  content: null,
  npc: null,
  ...overrides,
});

const german = text('de', 'Zollhaus', { content: 'Ein altes Haus.' });
const english = text('en', 'Toll House', { content: 'An old house.' });

const tollHouse = (overrides: Partial<ArticleFixture> = {}) =>
  articleFixture({
    id: 'toll',
    name: 'Zollhaus',
    category: 'BUILDING',
    isCampaignArticle: true,
    content: 'Ein altes Haus.',
    language: 'de',
    languages: ['de'],
    texts: [german],
    ...overrides,
  });

type SetUp = { article?: ArticleFixture; articles?: ArticleFixture[]; at?: string; locale?: Locale };

function setUp({ article = tollHouse(), articles = [article], at = path, locale = Locale.English }: SetUp = {}) {
  const calls: { name: string; variables: Record<string, unknown> }[] = [];
  let appCommands!: AppCommands;

  function Probe() {
    const commands = useAppCommands();
    useEffect(() => {
      appCommands = commands;
    }, [commands]);
    return null;
  }

  const app = renderApp({
    path: at,
    locale,
    shellExtension: <Probe />,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture()],
      articles,
      onMutation: (name, variables) => {
        calls.push({ name, variables });
        if (name === 'useCreateArticleMutation') {
          return { createArticle: { article: articleFixture({ id: 'new' }), errors: null } };
        }
        return { updateArticle: { article: articles[0], errors: null } };
      },
    }),
  });

  return { ...app, user: userEvent.setup(), calls, commands: () => appCommands };
}

const form = () => screen.findByRole('form', { name: /article/i });
const nameField = () => screen.getByRole('textbox', { name: /^Name/ });
const option = (name: string) => screen.getByRole('radio', { name });

async function openEditor(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Edit' }));
  return form();
}

describe('the language switch of the article editor', () => {
  it('preselects the language of the user, also when it has no text, and says what is missing', async () => {
    const { user } = setUp();
    const editor = await openEditor(user);

    expect(option('English, missing')).toBeChecked();
    expect(option('Deutsch')).not.toBeChecked();
    expect(nameField()).toHaveValue('');
    expect(
      within(editor).getByText('There is no English text yet. What you enter is added, the German text stays.'),
    ).toBeInTheDocument();
  });

  it('keeps the input of each language while switching and marks a language once it has one', async () => {
    const { user, container } = setUp();
    await openEditor(user);
    await user.type(nameField(), 'Toll House');

    expect(option('English')).toBeChecked();
    await user.click(option('Deutsch'));
    expect(nameField()).toHaveValue('Zollhaus');
    await user.click(option('English'));
    expect(nameField()).toHaveValue('Toll House');
    await expectNoAxeViolations(container);
  });

  it('saves a new translation beside the German text', async () => {
    const { user, calls } = setUp();
    await openEditor(user);
    await user.type(nameField(), 'Toll House');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({ language: 'en', name: 'Toll House', otherTexts: null });
  });

  it('assigns the text to the other language', async () => {
    const { user, calls } = setUp({ locale: Locale.German });
    await user.click(await screen.findByRole('button', { name: 'Bearbeiten' }));
    await screen.findByRole('form', { name: 'Artikel bearbeiten' });
    await user.click(screen.getByRole('button', { name: 'Aktionen zur Sprache' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Dieser Text ist auf Englisch' }));

    expect(option('English')).toBeChecked();
    expect(option('Deutsch, fehlt')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('Zollhaus');
    await user.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({ language: 'en', name: 'Zollhaus', otherTexts: [] });
  });

  it('removes a language only while another one stays, with an undo', async () => {
    const { user, calls } = setUp({ article: tollHouse({ languages: ['de', 'en'], texts: [german, english] }) });
    await openEditor(user);
    const remove = async () => {
      await user.click(screen.getByRole('button', { name: 'Language actions' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Remove the English text' }));
    };

    await remove();
    expect(screen.getByText('The English text is removed when you save.')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(nameField()).toHaveValue('Toll House');
    await remove();
    expect(screen.queryByRole('button', { name: 'Language actions' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({ language: 'de', otherTexts: [] });
  });

  it('offers no undo once something else is written in the removed language', async () => {
    const { user } = setUp({ article: tollHouse({ languages: ['de', 'en'], texts: [german, english] }) });
    await openEditor(user);
    const act = async (name: string) => {
      await user.click(screen.getByRole('button', { name: 'Language actions' }));
      await user.click(await screen.findByRole('menuitem', { name }));
    };

    await act('Remove the English text');
    await user.type(nameField(), 'Customs');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());

    await act('Remove the English text');
    await user.click(option('Deutsch'));
    await act('This text is English');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
    expect(nameField()).toHaveValue('Zollhaus');
  });

  it('offers no undo after the form was saved', async () => {
    const { user, calls } = setUp({ article: tollHouse({ languages: ['de', 'en'], texts: [german, english] }) });
    await openEditor(user);
    await user.click(screen.getByRole('button', { name: 'Language actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Remove the English text' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
  });

  it('switches to the language without a name, focuses it and says so', async () => {
    const { user, calls } = setUp();
    await openEditor(user);
    await user.type(screen.getByRole('textbox', { name: /^Short description/ }), 'A toll.');
    await user.click(option('Deutsch'));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(option('English')).toBeChecked();
    expect(nameField()).toHaveFocus();
    expect(nameField()).toHaveAccessibleDescription(/Enter a name\./);
    expect(calls).toEqual([]);
  });

  it('creates an article in two languages', async () => {
    const { user, calls } = setUp({ articles: [], at: '/campaigns/campaign-1/articles/new' });
    await form();
    expect(option('English, missing')).toBeChecked();
    await user.type(nameField(), 'Toll House');
    await user.click(option('Deutsch, missing'));
    await user.type(nameField(), 'Zollhaus');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({
      language: 'de',
      name: 'Zollhaus',
      otherTexts: [{ language: 'en', name: 'Toll House' }],
    });
  });

  it('asks for a name when nothing is written at all', async () => {
    const { user, calls } = setUp({ articles: [], at: '/campaigns/campaign-1/articles/new' });
    await form();
    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(nameField()).toHaveAccessibleDescription(/Enter a name\./);
    expect(calls).toEqual([]);
  });

  it('holds the role, NPC texts and secrets of each language', async () => {
    const npc = {
      __typename: 'NpcDetails',
      appearance: null,
      background: null,
      motivation: null,
      relationships: null,
      rumours: null,
      secret: 'Er lügt.',
      statblock: null,
      vitals: noVitalsFixture(),
      loot: [],
    };
    const person = tollHouse({
      category: 'PERSON',
      name: 'Mira',
      role: 'Zöllnerin',
      npc,
      texts: [
        text('de', 'Mira', {
          role: 'Zöllnerin',
          npc: { ...npc, __typename: 'ArticleNpcTexts' },
        }),
      ],
    });
    const { user, calls } = setUp({ article: person, at: '/campaigns/campaign-1/npcs/toll' });
    await openEditor(user);
    const role = () => screen.getByRole('textbox', { name: 'Role' });
    const secret = () => screen.getByRole('textbox', { name: 'Secret' });

    expect(role()).toHaveValue('');
    expect(secret()).toHaveTextContent('');
    await user.type(nameField(), 'Mira');
    await user.type(role(), 'Toll keeper');
    typeInMarkdownEditor(secret(), 'She lies.');
    await user.click(option('Deutsch'));
    expect(role()).toHaveValue('Zöllnerin');
    expect(secret()).toHaveTextContent('Er lügt.');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({ language: 'en', role: 'Toll keeper', npc: { secret: 'She lies.' } });
  });

  it('puts the draft of the agent into the language it names', async () => {
    const { commands } = setUp({ locale: Locale.German });
    await screen.findByRole('button', { name: 'Bearbeiten' });

    await act(() => commands().execute('article.edit', { language: 'en', name: 'Toll House' }));

    expect(await screen.findByRole('radio', { name: 'English' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: /^Name/ })).toHaveValue('Toll House');
  });
});

describe('the language hint of the reading view', () => {
  it('says which language is shown instead of that of the user and marks the texts with it', async () => {
    setUp({ article: tollHouse({ summary: 'Ein Zoll.' }) });

    expect(await screen.findByRole('note')).toHaveTextContent('Not available in English. Shown in German.');
    expect(screen.getByRole('heading', { level: 2, name: 'Zollhaus' })).toHaveAttribute('lang', 'de');
    expect(screen.getByText('Ein Zoll.', { selector: 'p' })).toHaveAttribute('lang', 'de');
  });

  it('shows a code it does not know', async () => {
    setUp({ article: tollHouse({ language: 'qaa', languages: ['qaa'], texts: [] }) });

    expect(await screen.findByRole('note')).toHaveTextContent(/Shown in qaa\./);
  });

  it('is not there when the text is in the language of the user', async () => {
    setUp({ article: tollHouse({ name: 'Toll House', language: 'en', languages: ['de', 'en'] }) });

    expect(await screen.findByRole('heading', { level: 2, name: 'Toll House' })).not.toHaveAttribute('lang');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });
});

describe('a change of the language of the app', () => {
  it('loads the texts again, and an open editor keeps its input', async () => {
    const articles = [
      tollHouse({ name: 'Toll House', language: 'en', languages: ['de', 'en'], texts: [german, english] }),
    ];
    renderApp({
      path,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        articles,
        onMutation: (_, variables) => {
          const { locale } = variables.input as { locale: string };
          articles[0] = { ...articles[0]!, name: locale === 'de' ? 'Zollhaus' : 'Toll House', language: locale };
          return { updateMyPreferences: { preferences: null, errors: null } };
        },
      }),
    });
    const user = userEvent.setup();
    await openEditor(user);
    await user.type(nameField(), ' draft');
    const name = nameField();

    await user.keyboard('{Control>}p{/Control}>deutsch');
    await user.click(await screen.findByRole('option', { name: /Language: Deutsch/ }));

    expect(await screen.findByRole('treeitem', { name: 'Zollhaus' })).toBeInTheDocument();
    expect(name).toHaveValue('Toll House draft');
  });
});

describe('search in the other language', () => {
  const found = () => tollHouse({ name: 'Zollhaus', searchTexts: ['Toll House'] });

  it('finds an article in the command bar and shows the name of the user', async () => {
    const { user } = setUp({ article: found() });
    await screen.findByRole('treeitem', { name: 'Zollhaus' });

    await user.keyboard('{Control>}p{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('toll house');

    expect(await within(bar).findByRole('option', { name: /Zollhaus/ })).toBeInTheDocument();
  });

  it('finds an NPC in the list', async () => {
    const { user } = setUp({
      article: tollHouse({ category: 'PERSON', name: 'Die Zöllnerin', searchTexts: ['The toll keeper'] }),
      at: '/campaigns/campaign-1/npcs',
    });

    await user.type(await screen.findByRole('searchbox', { name: 'Search NPCs' }), 'keeper');

    expect(screen.getByRole('link', { name: /Die Zöllnerin/ })).toBeInTheDocument();
  });

  it('finds an article in the picker of a reference', async () => {
    const { user } = setUp({ article: tollHouse(), articles: [tollHouse(), tavern] });
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Belongs to' }));
    await user.keyboard('anchor');

    expect(await screen.findByRole('option', { name: /Zum Anker/ })).toBeInTheDocument();
  });
});

const tavern = articleFixture({
  id: 'tavern',
  name: 'Zum Anker',
  searchTexts: ['The Anchor'],
  category: 'BUILDING',
  isCampaignArticle: true,
});
