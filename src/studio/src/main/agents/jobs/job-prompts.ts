import { AgentJobKind, type AgentJobRequest } from '../../../preload/agent-api';
import { describeContext } from '../agent-instructions';
import { uuidOfGlobalId } from '../global-id';

const tasks: Record<AgentJobKind, string> = {
  'session-log': `Draft the log of this session for the players who were there. Read the session, its scenes and the notes first. Tell what happened in the order it happened, in the past tense. Keep secrets of the game master out of it. Scenes that were planned but have no trace in the notes did not happen: list them under "Open" at the end instead of telling them.`,
  summary: `Summarise this entry for someone who has to know it in two minutes at the table. Read it first, and the entries it refers to where they matter. At most 200 words. Lead with what matters now.`,
  'style-check': `Check the style of this article. Read it first. Pick the passages that sound generic, padded or written by a machine. For each one quote the passage, say in one sentence why it does not work and propose a wording in the voice of the rest of the text. Leave good passages alone; when nothing stands out, say so.`,
};

const suitablePages: Record<AgentJobKind, readonly string[]> = {
  'session-log': ['session'],
  summary: ['session', 'article', 'campaign'],
  'style-check': ['article'],
};

export function jobPrompt({ kind, context }: AgentJobRequest): string | null {
  const target = context.kind === 'campaign' ? context.campaignId : context.entityId;
  if (!suitablePages[kind].includes(context.kind) || !uuidOfGlobalId(target)) {
    return null;
  }
  return `${tasks[kind]}\n\n${describeContext(context, null)}`;
}
