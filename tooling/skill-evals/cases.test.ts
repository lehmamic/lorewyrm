import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { repository } from '../verify/instance.ts';
import { endsTurn, missingKeeps, parseRun, readCases, skillsWithEvals } from './cases.ts';
import { stateAtLevel, worldFile } from './world.ts';

const folder = join(repository, 'src/studio/skills/evals');
const cases = skillsWithEvals(folder).flatMap((skill) => readCases(folder, skill).flatMap(({ evals }) => evals));

describe('the evals', () => {
  it('open only places that their world has', () => {
    const { worlds, campaigns } = JSON.parse(readFileSync(worldFile, 'utf8')) as Record<string, { name: string }[]>;
    const places = [...worlds!.map(({ name }) => `world:${name}`), ...campaigns!.map(({ name }) => `campaign:${name}`)];

    expect(cases.length).toBeGreaterThan(0);
    expect(cases.flatMap(({ open }) => (open ? [open] : [])).filter((open) => !places.includes(open))).toEqual([]);
  });

  it('translate only articles that their world has, out of the other language', () => {
    type Article = { name: string; language?: string };
    const { worlds, campaigns } = JSON.parse(readFileSync(worldFile, 'utf8')) as Record<
      string,
      { articles: Article[] }[]
    >;
    const articles = [...worlds!, ...campaigns!].flatMap((place) => place.articles);
    const translated = cases.flatMap(({ translated: wanted }) => (wanted ? [wanted] : []));

    expect(new Set(translated.map(({ to }) => to))).toEqual(new Set(['de', 'en']));
    for (const { to, articles: wanted } of translated) {
      const sources = wanted.map((name) => articles.find((article) => article.name === name));
      expect(sources.map((source) => source && (source.language ?? 'de') !== to)).toEqual(wanted.map(() => true));
    }
  });

  it('keep only words that their text has', () => {
    const texts = cases.filter(({ original }) => original);

    expect(texts.length).toBeGreaterThanOrEqual(6);
    for (const text of texts) {
      expect(missingKeeps(text, text.original!)).toEqual([]);
      expect(text.prompt).toContain(text.original);
    }
  });
});

describe('parseRun', () => {
  const event = (content: object[]) => JSON.stringify({ type: 'assistant', message: { content } });

  it('reads the calls, the skill and the answer from the stream', () => {
    const stream = [
      event([{ type: 'tool_use', id: '1', name: 'Skill', input: { skill: 'lorewyrm:lektor' } }]),
      JSON.stringify({ type: 'user', message: { content: [{ type: 'text', text: 'The text of the skill' }] } }),
      event([{ type: 'text', text: 'Players see it.' }]),
      event([{ type: 'tool_use', id: '2', name: 'mcp__lorewyrm__get_article', input: { articleId: 'a' } }]),
      event([{ type: 'tool_result', tool_use_id: '2', is_error: true }]),
      JSON.stringify({ type: 'result', result: 'It holds.' }),
      '',
    ].join('\n');

    expect(parseRun(stream)).toEqual({
      skills: ['lektor'],
      turns: [
        {
          answer: 'It holds.',
          calls: [{ name: 'get_article', input: { articleId: 'a' }, isError: true, remark: 'Players see it.' }],
        },
      ],
    });
  });

  it('keeps apart what the agent did after each message', () => {
    const stream = [
      event([{ type: 'tool_use', id: '1', name: 'mcp__lorewyrm__get_character', input: {} }]),
      JSON.stringify({ type: 'result', result: 'Shall I finish?' }),
      event([{ type: 'tool_use', id: '2', name: 'mcp__lorewyrm__complete_character_workflow', input: {} }]),
      JSON.stringify({ type: 'result', result: 'Done.' }),
    ].join('\n');

    expect(parseRun(stream).turns).toEqual([
      { answer: 'Shall I finish?', calls: [{ name: 'get_character', input: {}, isError: false }] },
      { answer: 'Done.', calls: [{ name: 'complete_character_workflow', input: {}, isError: false }] },
    ]);
  });
});

describe('endsTurn', () => {
  it('knows the end of a turn wherever its type stands, and no text that quotes one', () => {
    expect(endsTurn('{"duration_ms":1,"type":"result","result":"Done."}')).toBe(true);
    expect(endsTurn('{"type":"assistant","message":{"type":"result"}}')).toBe(false);
    expect(endsTurn('warning: "type":"result"')).toBe(false);
  });
});

describe('a run without a result', () => {
  const end = (result: object) => JSON.stringify({ type: 'result', is_error: true, ...result });

  it('is no answer, but the limit of turns is no failure', () => {
    expect(() => parseRun(end({ subtype: 'success', result: 'usage limit reached' }))).toThrow('usage limit reached');
    expect(() => parseRun('')).toThrow('no end');
    expect(parseRun(end({ subtype: 'error_max_turns' })).skills).toEqual([]);
  });
});

describe('missingKeeps', () => {
  it('names what the new text lost, whatever its emphasis', () => {
    const test = { id: 1, prompt: '', expectations: [], keeps: ['Edda Kroon', '60 Silber'] };

    expect(missingKeeps(test, 'Bei **Edda\nKroon** fehlt Geld.')).toEqual(['60 Silber']);
  });

  it('does not take the old text in the table for the new one', () => {
    const test = { id: 1, prompt: '', expectations: [], keeps: ['60 Silber'] };

    expect(missingKeeps(test, '| Alt | Neu |\n|---|---|\n| Es fehlen 60 Silber | cut |\n\nEs fehlt Geld.')).toEqual([
      '60 Silber',
    ]);
  });
});

describe('stateAtLevel', () => {
  it('drops the choices of the later levels', () => {
    const choices = { 'create#a': 1, 'level-up@2#hit-points': 2, x: 3, 'level-up@3#hit-points': 4, y: 5 };

    expect(stateAtLevel({ entries: [], level: 20, choices }, 2)).toEqual({
      entries: [],
      level: 2,
      choices: { 'create#a': 1, 'level-up@2#hit-points': 2, x: 3 },
    });
  });
});
