import type { SetupStep } from '../agent-setup';

export type InstallScripts = { unix: string; windows: string };

export function installScript(scripts: InstallScripts, platform: NodeJS.Platform): SetupStep {
  return platform === 'win32'
    ? {
        command: {
          file: 'powershell.exe',
          args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', scripts.windows],
        },
        typed: scripts.windows,
      }
    : { command: { file: '/bin/bash', args: ['-c', `set -o pipefail; ${scripts.unix}`] }, typed: scripts.unix };
}
