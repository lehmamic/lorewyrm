import { agentEfforts, AgentId, AgentState } from '../../../preload/agent-api';
import type { AgentDetection, AgentSetup } from '../agent-setup';
import { detectProgram, type FoundProgram } from '../detect-program';
import { firstObjectIn } from '../json-fields';
import type { Programs } from '../programs';
import { updateStepFor } from '../setup/brew-upgrade';
import { installScript } from '../setup/install-script';

const command = 'claude';
const maximumAccountLength = 80;

export const minimumClaudeVersion = '2.1.248';

const models = [
  { id: 'sonnet', label: 'Sonnet' },
  { id: 'opus', label: 'Opus' },
  { id: 'haiku', label: 'Haiku' },
];

export function createClaudeSetup(programs: Programs): AgentSetup {
  async function checkLogin(found: FoundProgram): Promise<AgentDetection> {
    const status = await programs.run(found.path, ['auth', 'status', '--json']);
    const answer = firstObjectIn(status.out);
    if (typeof answer?.loggedIn !== 'boolean') {
      return { state: AgentState.Ready, isLoginUnknown: true, ...found };
    }
    if (!answer.loggedIn) {
      return { state: AgentState.LoggedOut, ...found };
    }
    const account = typeof answer.email === 'string' ? answer.email.slice(0, maximumAccountLength) : undefined;
    return { state: AgentState.Ready, ...found, ...(account ? { account } : {}) };
  }

  return {
    id: AgentId.Claude,
    label: 'Claude',
    program: 'Claude Code',
    command,
    minimumVersion: minimumClaudeVersion,
    installSource: 'claude.ai',
    efforts: agentEfforts,
    models: () => models,
    detect: () => detectProgram(programs, { command, minimumVersion: minimumClaudeVersion }, checkLogin),
    installStep: () =>
      installScript(
        {
          unix: 'curl -fsSL https://claude.ai/install.sh | bash',
          windows: 'irm https://claude.ai/install.ps1 | iex',
        },
        programs.platform,
      ),
    updateStep: (file) => updateStepFor({ file, args: ['update'] }, 'claude update'),
    loginStep: (file) => ({ command: { file, args: ['auth', 'login'] }, typed: 'claude auth login' }),
    isLoginHost: (host) => host === 'claude.ai' || host === 'claude.com' || host.endsWith('.anthropic.com'),
    isCodeWanted: (output) => /paste code/i.test(output),
    isValidCode: (code) => /^[\w\-#.~]{4,500}$/.test(code),
  };
}
