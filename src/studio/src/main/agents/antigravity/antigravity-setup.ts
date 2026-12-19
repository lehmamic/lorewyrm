import { AgentId, type AgentQuota, AgentState } from '../../../preload/agent-api';
import type { AgentSetup } from '../agent-setup';
import { detectProgram } from '../detect-program';
import { firstObjectIn, listOf, objectOf, textOf } from '../json-fields';
import type { Programs } from '../programs';
import { updateStepFor } from '../setup/brew-upgrade';
import { installScript } from '../setup/install-script';
import { antigravityEnvironment, prepareLoginHome } from './antigravity-login';

const command = 'agy';
const minimumVersion = '1.6.0';
const callbackAddress = /^https:\/\/antigravity\.google\/oauth-callback\?[\w\-./~%=&:+]{4,1900}$/;

const models = [
  { id: 'gemini-4-hydrogen-low', label: 'Gemini 4 Hydrogen (Low)' },
  { id: 'gemini-4-hydrogen-medium', label: 'Gemini 4 Hydrogen (Medium)' },
  { id: 'gemini-4-hydrogen-high', label: 'Gemini 4 Hydrogen (High)' },
];

export const readAccount = (output: string): string | undefined =>
  /signed in as (\S+@\S+)/i.exec(output)?.[1]?.replace(/\.$/, '').slice(0, 80);

export function readQuotas(output: string): AgentQuota[] {
  const data = objectOf(objectOf(firstObjectIn(output)?.command).data);
  return listOf(data.groups).flatMap((group) =>
    listOf(group.buckets).flatMap((bucket) => {
      const remaining = bucket.remaining_fraction;
      return typeof remaining === 'number' && Number.isFinite(remaining)
        ? [{ name: textOf(group.name) || textOf(bucket.name), remaining: Math.min(1, Math.max(0, remaining)) }]
        : [];
    }),
  );
}

export function createAntigravitySetup(programs: Programs, loginHome: string): AgentSetup {
  const env = antigravityEnvironment(loginHome);

  return {
    id: AgentId.Antigravity,
    label: 'Gemini',
    program: 'Antigravity',
    command,
    minimumVersion,
    installSource: 'antigravity.google',
    efforts: [],
    models: () => models,
    async detect() {
      await prepareLoginHome(loginHome);
      return detectProgram(programs, { command, minimumVersion, env }, async (found) => {
        const status = await programs.run(found.path, ['login', '--status'], env);
        if (status.code !== 0) {
          return { state: AgentState.LoggedOut, ...found };
        }
        const account = readAccount(status.out);
        return { state: AgentState.Ready, ...found, ...(account ? { account } : {}) };
      });
    },
    installStep: () =>
      installScript(
        {
          unix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
          windows: 'irm https://antigravity.google/cli/install.ps1 | iex',
        },
        programs.platform,
      ),
    updateStep: (file) => updateStepFor({ file, args: ['update'] }, 'agy update'),
    loginStep: (file) => ({ command: { file, args: ['login'], env }, typed: 'agy login' }),
    isLoginHost: (host) => host === 'accounts.google.com',
    isCodeWanted: (output) => /paste the authorization code/i.test(output),
    isValidCode: (code) => /^[\w\-./~%]{4,2000}$/.test(code) || callbackAddress.test(code),
    usage: async (path) => readQuotas((await programs.run(path, ['usage', '--json'], env)).out),
  };
}
