import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Answer, Api } from '../verify/api.ts';
import { repository } from '../verify/instance.ts';

type FixtureArticle = {
  name: string;
  category: string;
  summary: string;
  content: string;
  parent?: string;
  status?: string;
  npc?: object;
  role?: string;
  aliases?: string[];
  references?: { field: string; target: string }[];
  // The language of the text, German by default, and its text in the other one
  language?: 'de' | 'en';
  translation?: { name: string; summary: string; content: string; aliases?: string[] };
};
type FixtureSession = { title: string; date: string; isPlayed?: boolean; log?: { text: string; secret: string } };
type FixtureCampaign = {
  name: string;
  world: string;
  pitch: string;
  startLevel: number;
  player?: string;
  characters: { name: string; class: string }[];
  articles: FixtureArticle[];
  transitions: { from: string; to: string; condition: string }[];
  sessions: FixtureSession[];
};
type Fixture = {
  worlds: { name: string; description: string; articles: FixtureArticle[] }[];
  campaigns: FixtureCampaign[];
};
type CharacterState = { entries: { id: string }[]; choices: Record<string, unknown>; level: number };
export type Place = { kind: 'campaign' | 'world'; id: string; worldId: string; name: string };

const systemId = 'dnd-2024';
const worldLanguage = 'de';
const otherLanguage = { de: 'en', en: 'de' } as const;
export const worldFile = join(repository, 'src/studio/skills/evals/world.json');
const levelTwentyFile = join(repository, 'src/DmTool.IntegrationTests/RulePlugins/level-20-characters.json');

const idOf = (answer: Answer) => (answer.value as { id: string }).id;
const globalId = (type: string, uuid: string) => Buffer.from(`${type}:${uuid.replaceAll('-', '')}`).toString('base64');

export function idOfName(names: Map<string, string>, wanted: string): string {
  const found = [...names].find(([, name]) => name === wanted);
  if (!found) {
    throw new Error(`The world of the evals has no "${wanted}".`);
  }
  return found[0];
}

// The choices stand in the order of the levels
export function stateAtLevel(state: CharacterState, level: number): CharacterState {
  const keys = Object.keys(state.choices);
  const next = keys.indexOf(`level-up@${level + 1}#hit-points`);
  const kept = keys.slice(0, next === -1 ? keys.length : next);
  return { ...state, level, choices: Object.fromEntries(kept.map((key) => [key, state.choices[key]])) };
}

export async function seedWorld(api: Api): Promise<{ places: Map<string, Place>; names: Map<string, string> }> {
  const fixture = JSON.parse(readFileSync(worldFile, 'utf8')) as Fixture;
  const heroes = JSON.parse(readFileSync(levelTwentyFile, 'utf8')) as CharacterState[];
  const places = new Map<string, Place>();
  const names = new Map<string, string>();
  const call = (tool: string, input: object) => api.mcp('gm').callTool(tool, input);

  async function addArticles(articles: FixtureArticle[], scope: object): Promise<Map<string, string>> {
    const ids = new Map<string, string>();
    for (const article of articles) {
      const { name, category, summary, content, parent, status, npc, role, aliases, translation } = article;
      const language = article.language ?? worldLanguage;
      const parentId = parent ? ids.get(parent) : undefined;
      const articleId = idOf(await call('create_article', { name, category, summary, parentId, language, ...scope }));
      ids.set(name, articleId);
      names.set(articleId, name);
      const references = article.references?.map(({ field, target }) => ({ field, targetId: idOfName(names, target) }));
      const shared = { articleId, category, parentId, references };
      await call('update_article', { ...shared, name, summary, content, npc, role, aliases, language });
      if (translation) {
        await call('update_article', { ...shared, ...translation, language: otherLanguage[language] });
      }
      if (status) {
        await call('set_article_status', { articleId, status });
      }
    }
    return ids;
  }

  async function addCharacter(campaignId: string, name: string, className: string, level: number, isOfPlayer: boolean) {
    const hero = heroes.find(({ entries }) => entries.some(({ id }) => id === `${systemId}:class:${className}`));
    const started = await api.graphql(
      'gm',
      `mutation($campaignId: ID!) { startCampaignCharacter(input: { campaignId: $campaignId }) { character { id } errors { ... on Error { message } } } }`,
      { campaignId: globalId('Campaign', campaignId) },
    );
    const { id } = (started.value as { startCampaignCharacter: { character: { id: string } } }).startCampaignCharacter
      .character;
    await api.graphql(
      'gm',
      `mutation($id: ID!, $state: String!, $name: String!) { saveCharacterDraft(input: { id: $id, stepId: "details", state: $state, name: $name }) { errors { ... on Error { message } } } }`,
      { id, name, state: JSON.stringify(stateAtLevel(hero!, level)) },
    );
    await api.graphql(
      'gm',
      `mutation($id: ID!) { completeCharacterWorkflow(input: { id: $id }) { errors { ... on Error { message } } } }`,
      { id },
    );
    if (isOfPlayer) {
      const viewer = (await api.mcp('player').callTool('get_viewer', {})).value as { id: string };
      await api.graphql(
        'gm',
        `mutation($id: ID!, $ownerId: ID!) { changeCharacterOwner(input: { id: $id, ownerId: $ownerId }) { errors { ... on Error { message } } } }`,
        { id, ownerId: globalId('User', viewer.id) },
      );
    }
  }

  async function invitePlayer(campaignId: string) {
    await call('invite_to_campaign', { campaignId, name: 'Paul' });
    const members = await call('list_campaign_members', { campaignId });
    const token = /"token":\s*"([^"]+)"/.exec(members.text)?.[1];
    await api.graphql(
      'player',
      `mutation($token: String!) { acceptInvitation(input: { token: $token }) { errors { ... on Error { message } } } }`,
      { token },
    );
  }

  for (const { name, description, articles } of fixture.worlds) {
    const id = idOf(await call('create_world', { kind: 'Own', name, description }));
    names.set(id, name);
    places.set(`world:${name}`, { kind: 'world', id, worldId: id, name });
    await addArticles(articles, { worldId: id });
  }
  for (const campaign of fixture.campaigns) {
    const { name, pitch, startLevel, player, characters, articles, transitions, sessions } = campaign;
    const worldId = places.get(`world:${campaign.world}`)!.id;
    const campaignId = idOf(
      await call('create_campaign', { worldId, name, ruleSystemId: systemId, pitch, startLevel }),
    );
    names.set(campaignId, name);
    places.set(`campaign:${name}`, { kind: 'campaign', id: campaignId, worldId, name });
    const ids = await addArticles(articles, { campaignId });
    for (const { from, to, condition } of transitions) {
      const target = { targetId: ids.get(to), condition };
      await call('set_scene_transitions', { articleId: ids.get(from), transitions: [target] });
    }
    if (player) {
      await invitePlayer(campaignId);
    }
    for (const { name: hero, class: className } of characters) {
      await addCharacter(campaignId, hero, className, startLevel, hero === player);
    }
    for (const { title, date, isPlayed, log } of sessions) {
      const sessionId = idOf(await call('create_session', { campaignId, title, date }));
      names.set(sessionId, title);
      if (log) {
        await call('add_session_log', { sessionId, kind: 'GameMaster', ...log });
      }
      if (isPlayed) {
        await api.graphql(
          'gm',
          `mutation($id: ID!) { markSessionPlayed(input: { id: $id }) { errors { ... on Error { message } } } }`,
          { id: globalId('Session', sessionId) },
        );
      }
    }
  }
  return { places, names };
}
