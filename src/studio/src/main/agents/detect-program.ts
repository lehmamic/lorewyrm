import { AgentState } from '../../preload/agent-api';
import type { AgentDetection } from './agent-setup';
import { isOlderThan, versionIn } from './agent-version';
import type { Programs } from './programs';
import { stripAnsi } from './strip-ansi';

const maximumProblemLength = 200;

export type FoundProgram = { path: string; version?: string };

export async function detectProgram(
  programs: Programs,
  { command, minimumVersion, env }: { command: string; minimumVersion: string; env?: Record<string, string> },
  checkLogin: (found: FoundProgram) => Promise<AgentDetection>,
): Promise<AgentDetection> {
  const path = programs.which(command);
  if (!path) {
    return { state: AgentState.Missing };
  }
  const answer = await programs.run(path, ['--version'], env);
  if (answer.code !== 0) {
    const problem = stripAnsi(answer.error || answer.out).trim();
    return {
      state: AgentState.Missing,
      path,
      problem: problem.slice(0, maximumProblemLength) || `${command} --version: ${answer.code}`,
    };
  }
  const version = versionIn(answer.out);
  const found = { path, ...(version ? { version } : {}) };
  return isOlderThan(version, minimumVersion) ? { state: AgentState.TooOld, ...found } : checkLogin(found);
}
