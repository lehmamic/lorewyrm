import { type ArticleFixture, type FixtureApiOptions, noVitalsFixture } from './api-fixtures';
import { entryFixture } from './compendium-fixtures';
import { testEntries } from './test-plugin-host';

export const wardenId = 'mausritter:creature:moss-warden';

export function wardenEntryFixture(overrides: Partial<Record<string, unknown>> = {}) {
  const warden = testEntries('mausritter').find(({ id }) => id === wardenId)!;
  return entryFixture({
    id: wardenId,
    systemId: 'mausritter',
    type: 'creature',
    name: 'Moss Warden',
    description: 'A patient guard of the old roots.',
    data: JSON.stringify((warden as { data?: unknown }).data),
    facets: [],
    ...overrides,
  });
}

export function statblockFixtureOfEntry(entryId: string, choices: Record<string, string[]> = {}) {
  return {
    __typename: 'NpcStatblock',
    entryId,
    statblockId: null,
    characterId: null,
    character: null,
    statblock: null,
    choices: Object.entries(choices).map(([choice, options]) => ({
      __typename: 'NpcStatblockChoice',
      choice,
      options,
    })),
  };
}

type Npc = { statblock: ReturnType<typeof statblockFixtureOfEntry> | null; vitals: Record<string, unknown> | null };

// What the server does with the stat block and the vitals of an NPC
export function createNpcStatblockMutations(articles: ArticleFixture[]) {
  const calls: { name: string; input: Record<string, unknown> }[] = [];

  const onMutation: NonNullable<FixtureApiOptions['onMutation']> = (name, variables) => {
    const isVitals = name === 'useNpcVitalsMutation';
    const input = (isVitals ? variables.input : variables) as Record<string, unknown>;
    const field = isVitals ? 'changeNpcVitals' : 'setNpcStatblock';
    calls.push({ name: field, input });
    const article = articles.find(({ id }) => id === input.id)!;
    const npc = article.npc as unknown as Npc;

    if (isVitals) {
      const { id: _, conditions, ...vitals } = input;
      const listed = (conditions as object[]).map((condition) => ({ __typename: 'FighterCondition', ...condition }));
      article.npc = { ...npc, vitals: noVitalsFixture({ ...vitals, conditions: listed }) };
    } else {
      const statblock = input.statblock as {
        entryId: string | null;
        choices?: { choice: string; options: string[] }[];
      } | null;
      const before = npc.statblock;
      const isSame = statblock?.entryId !== undefined && statblock?.entryId === before?.entryId;
      const choices = statblock?.choices
        ? Object.fromEntries(statblock.choices.map(({ choice, options }) => [choice, options]))
        : isSame
          ? Object.fromEntries(before.choices.map(({ choice, options }) => [choice, options]))
          : {};
      article.npc = {
        ...npc,
        statblock: statblock?.entryId ? statblockFixtureOfEntry(statblock.entryId, choices) : null,
        vitals: isSame || !npc.vitals ? npc.vitals : { ...npc.vitals, maximumHitPoints: null },
      };
    }
    return { [field]: { article, errors: null } };
  };

  return { onMutation, calls };
}
