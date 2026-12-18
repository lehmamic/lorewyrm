import { mkdir } from 'node:fs/promises';

import { agentEfforts, AgentId, AgentState } from '../../../preload/agent-api';
import type { AgentSetup } from '../agent-setup';
import { detectProgram } from '../detect-program';
import { ownerOnlyFolder } from '../json-file';
import type { Programs } from '../programs';
import { updateStepFor } from '../setup/brew-upgrade';
import { installScript } from '../setup/install-script';

const command = 'codex';
const minimumVersion = '0.179.0';

const models = [
  { id: 'gpt-6-luna', label: 'GPT-6-Luna' },
  { id: 'gpt-5.6-luna', label: 'GPT-5.6-Luna' },
];

export function createCodexSetup(programs: Programs, loginHome: string): AgentSetup {
  const env = { CODEX_HOME: loginHome };

  return {
    id: AgentId.Codex,
    label: 'Codex',
    program: 'Codex',
    command,
    minimumVersion,
    installSource: 'chatgpt.com',
    efforts: agentEfforts,
    models: () => models,
    async detect() {
      await mkdir(loginHome, { recursive: true, mode: ownerOnlyFolder });
      return detectProgram(programs, { command, minimumVersion, env }, async (found) => {
        const status = await programs.run(found.path, ['login', 'status'], env);
        return { state: status.code === 0 ? AgentState.Ready : AgentState.LoggedOut, ...found };
      });
    },
    installStep: () =>
      installScript(
        {
          unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh',
          windows: 'irm https://chatgpt.com/codex/install.ps1 | iex',
        },
        programs.platform,
      ),
    updateStep: (file) => updateStepFor({ file, args: ['update'] }, 'codex update'),
    loginStep: (file) => ({ command: { file, args: ['login'], env }, typed: 'codex login' }),
    isLoginHost: (host) => host === 'auth.openai.com',
    isCodeWanted: () => false,
    isValidCode: () => false,
  };
}
