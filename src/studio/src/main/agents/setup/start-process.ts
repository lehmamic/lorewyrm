import { spawn } from 'node:child_process';

import type { SetupCommand } from '../agent-setup';
import { toPlatformCommand } from '../platform-command';

export type RunningProcess = { write: (text: string) => void; end: (text: string) => void; kill: () => void };

export type ProcessListener = {
  onOutput: (text: string) => void;
  onErrorOutput?: (text: string) => void;
  onExit: (code: number | null) => void;
};

export type StartProcess = (
  command: SetupCommand,
  options: { env: NodeJS.ProcessEnv; cwd?: string; platform: NodeJS.Platform },
  listener: ProcessListener,
) => RunningProcess;

const forceAfterMs = 3_000;

export function killTree(pid: number | undefined, platform: NodeJS.Platform, signal: NodeJS.Signals = 'SIGTERM') {
  if (pid === undefined) {
    return;
  }
  if (platform === 'win32') {
    spawn('taskkill', ['/pid', String(pid), '/t', '/f'], { windowsHide: true }).on('error', () => undefined);
    return;
  }
  try {
    process.kill(-pid, signal);
  } catch {
    return;
  }
}

export const startProcess: StartProcess = (command, { env, cwd, platform }, { onOutput, onErrorOutput, onExit }) => {
  const { file, args, isVerbatim } = toPlatformCommand(platform, command);
  const child = spawn(file, args, {
    env: { ...env, ...command.env },
    cwd,
    detached: platform !== 'win32',
    windowsHide: true,
    windowsVerbatimArguments: isVerbatim,
  });
  let isOver = false;
  const end = (code: number | null) => {
    if (!isOver) {
      isOver = true;
      onExit(code);
    }
  };
  child.stdout.setEncoding('utf8').on('data', onOutput);
  child.stderr.setEncoding('utf8').on('data', onErrorOutput ?? onOutput);
  child.on('error', () => end(null));
  child.on('close', end);
  child.stdin.on('error', () => undefined);
  return {
    write: (text) => {
      if (!isOver) {
        child.stdin.write(text);
      }
    },
    end: (text) => child.stdin.end(text),
    kill: () => {
      if (isOver) {
        return;
      }
      killTree(child.pid, platform);
      setTimeout(() => {
        if (!isOver) {
          killTree(child.pid, platform, 'SIGKILL');
        }
      }, forceAfterMs).unref();
    },
  };
};
