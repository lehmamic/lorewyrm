import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type EvalCase = {
  id: number;
  prompt: string;
  // What the person says next, each after the answer to the one before
  replies?: string[];
  expectations: string[];
  open?: string;
  as?: 'player';
  // The skill that has to be used, by default the one of the folder. Null asks for none
  skill?: string | null;
  // The language of a new text, in which the habits of machine text are counted
  newText?: 'de' | 'en';
  // The articles that have to be translated in the end, by the name in the world of the evals
  translated?: { to: 'de' | 'en'; articles: string[] };
  // Only for a rework of a text: what has to stand in the new one word for word
  original?: string;
  keeps?: string[];
};
export type Trigger = { query: string; skill: string | null };
// The remark is what the agent wrote right before the call
export type ToolCall = { name: string; input: unknown; isError: boolean; remark?: string };
export type Turn = { answer: string; calls: ToolCall[] };
export type AgentRun = { turns: Turn[]; skills: string[] };

type Block = {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  input?: unknown;
  tool_use_id?: string;
  is_error?: boolean;
};
type StreamEvent = {
  type: string;
  subtype?: string;
  is_error?: boolean;
  result?: string;
  message?: { content?: Block[] | string };
};

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as unknown;

export function readCases(folder: string, skill: string): { file: string; evals: EvalCase[] }[] {
  return readdirSync(join(folder, skill)).map((file) => {
    const { evals } = readJson(join(folder, skill, file)) as { evals: EvalCase[] };
    return { file: file.replace('.json', ''), evals };
  });
}

export const readTriggers = (folder: string) => readJson(join(folder, 'triggers.json')) as Trigger[];

export const skillsWithEvals = (folder: string) =>
  readdirSync(folder).filter((name) => existsSync(join(folder, name, 'evals.json')));

export const endsTurn = (line: string): boolean =>
  line.startsWith('{') && line.includes('"type":"result"') && (JSON.parse(line) as StreamEvent).type === 'result';

export function parseRun(stream: string): AgentRun {
  const events = stream
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as StreamEvent);
  const ends = events.filter(({ type }) => type === 'result');
  // Only the evals of the triggers stop an agent at its limit of turns, and they need no answer
  const failure = ends.find((end) => end.is_error && end.subtype !== 'error_max_turns');
  if (failure || ends.length === 0) {
    throw new Error(`The agent failed: ${failure?.result ?? 'its stream has no end'}`);
  }
  const blocksOf = (some: StreamEvent[]) =>
    some.flatMap(({ message }) => (Array.isArray(message?.content) ? message.content : []));
  const usesOf = (some: StreamEvent[]) => blocksOf(some).filter(({ type }) => type === 'tool_use');
  const failed = new Set(
    blocksOf(events)
      .filter((block) => block.is_error)
      .map((block) => block.tool_use_id),
  );
  const named = (name: string) => name.replace(/^mcp__lorewyrm(-app)?__/, '');
  const callsOf = (some: StreamEvent[]) => {
    const calls: ToolCall[] = [];
    let remark = '';
    for (const { type, text = '', id, name = '', input } of blocksOf(
      some.filter((event) => event.type === 'assistant'),
    )) {
      if (type === 'text') {
        remark += text;
      } else if (type === 'tool_use' && name !== 'Skill') {
        calls.push({ name: named(name), input, isError: failed.has(id), ...(remark && { remark }) });
        remark = '';
      }
    }
    return calls;
  };
  const turns = ends.map((end, index) => ({
    answer: end.result ?? '',
    calls: callsOf(events.slice(index === 0 ? 0 : events.indexOf(ends[index - 1]!), events.indexOf(end))),
  }));
  return {
    turns,
    skills: usesOf(events)
      .filter(({ name }) => name === 'Skill')
      .map(({ input }) => String((input as { skill?: string }).skill).replace(/^.*:/, '')),
  };
}

export const missingKeeps = ({ keeps = [] }: EvalCase, answer: string): string[] => {
  const plain = (text: string) => text.replaceAll(/[*_]/g, '').replaceAll(/\s+/g, ' ');
  // The table before the new text still quotes the old one
  const newText = plain(answer.split(/^\s*\|.*$/m).at(-1)!);
  return keeps.filter((keep) => !newText.includes(plain(keep)));
};
