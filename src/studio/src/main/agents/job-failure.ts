import { AgentFailure } from '../../preload/agent-api';
import type { JobReply } from './agent-adapter';

export type FailurePatterns = { login: RegExp; usedUp: RegExp };

export function failedReply(message: string, { login, usedUp }: FailurePatterns): JobReply {
  if (login.test(message)) {
    return { text: null, failure: AgentFailure.LoggedOut };
  }
  return { text: null, failure: usedUp.test(message) ? AgentFailure.UsedUp : AgentFailure.Failed };
}
